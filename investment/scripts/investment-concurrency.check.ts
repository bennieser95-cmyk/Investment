import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import type { Asset, QuoteView } from "../lib/investments";
import { getOrCreatePortfolio } from "../lib/portfolio";
import { lockPortfolio, readLockedPortfolio } from "../lib/portfolio-service";
import { getPrisma } from "../lib/prisma";
import { dateString, parseDate } from "../lib/savings-dates";
import { executeSavingsPlanTransaction } from "../lib/savings-service";

if (process.env.INVESTMENT_CONCURRENCY_TEST !== "development") {
  throw new Error("Set INVESTMENT_CONCURRENCY_TEST=development only after confirming the development database.");
}

const prisma = getPrisma();

after(async () => {
  await prisma.$disconnect();
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(finish => { resolve = finish; });
  return { promise, resolve };
}

async function waitUntilBlocked(blocker: number, waiting: number) {
  const deadline = Date.now() + 10_000;
  do {
    const [status] = await prisma.$queryRaw<Array<{ blocked: boolean }>>`
      SELECT ${blocker}::integer = ANY(pg_blocking_pids(${waiting}::integer)) AS blocked
    `;
    if (status.blocked) return;
    await delay(100);
  } while (Date.now() < deadline);
  throw new Error("The second transaction did not wait for the first portfolio lock.");
}

test("overlapping transactions execute a scheduled savings purchase only once", async () => {
  const ownerId = randomUUID();
  const email = `investment-concurrency-${ownerId}@example.invalid`;
  const asset: Asset = { type: "krypto", symbol: "bitcoin", ticker: "BTC", exchange: "", name: "Bitcoin" };
  const now = new Date("2099-03-31T15:00:00.000Z");
  const quote: QuoteView = { priceEur: "3", asOf: now.toISOString(), fetchedAt: now.toISOString(), warning: null };
  const firstReady = deferred<number>();
  const secondReady = deferred<number>();
  const release = deferred<void>();
  let first: Promise<boolean> | undefined;
  let second: Promise<boolean> | undefined;

  try {
    await prisma.$executeRaw`
      INSERT INTO neon_auth."user" ("id", "name", "email", "emailVerified")
      VALUES (${ownerId}::uuid, 'Investment Concurrency Test', ${email}, false)
    `;
    await getOrCreatePortfolio(ownerId);
    const plan = await prisma.savingsPlan.create({
      data: {
        userId: ownerId, assetType: asset.type, symbol: asset.symbol, exchange: asset.exchange,
        ticker: asset.ticker, name: asset.name, monthlyAmountEur: "100",
        dayOfMonth: 31, nextRunDate: parseDate("2099-03-31"),
      },
    });

    first = prisma.$transaction(async transaction => {
      const [{ pid }] = await transaction.$queryRaw<Array<{ pid: number }>>`SELECT pg_backend_pid()::integer AS pid`;
      await lockPortfolio(transaction, ownerId);
      firstReady.resolve(pid);
      await release.promise;
      return executeSavingsPlanTransaction(transaction, ownerId, plan.id, asset, quote, now);
    }, { timeout: 30_000, maxWait: 10_000 });
    const blocker = await Promise.race([
      firstReady.promise,
      first.then(() => { throw new Error("The first transaction completed before the lock was observed."); }),
    ]);

    second = prisma.$transaction(async transaction => {
      const [{ pid }] = await transaction.$queryRaw<Array<{ pid: number }>>`SELECT pg_backend_pid()::integer AS pid`;
      secondReady.resolve(pid);
      return executeSavingsPlanTransaction(transaction, ownerId, plan.id, asset, quote, now);
    }, { timeout: 30_000, maxWait: 10_000 });
    const waiting = await Promise.race([
      secondReady.promise,
      second.then(() => { throw new Error("The second transaction completed before it could wait for the lock."); }),
    ]);
    assert.notEqual(blocker, waiting);
    await waitUntilBlocked(blocker, waiting);
    release.resolve();

    assert.deepEqual(await Promise.all([first, second]), [true, false]);
    const state = await prisma.$transaction(transaction => readLockedPortfolio(transaction, ownerId));
    assert.equal(state.chain.valid, true);
    assert.equal(state.chain.blocks.length, 1);
    assert.equal(state.chain.blocks[0].payload.scheduledFor, "2099-03-31");
    assert.equal(state.positions.length, 1);
    assert.equal(dateString((await prisma.savingsPlan.findUniqueOrThrow({ where: { id: plan.id } })).nextRunDate), "2099-04-30");
  } finally {
    release.resolve();
    await Promise.allSettled([first, second].filter(promise => promise !== undefined));
    await prisma.$executeRaw`
      DELETE FROM neon_auth."user" WHERE "id" = ${ownerId}::uuid AND "email" = ${email}
    `;
    const [auth] = await prisma.$queryRaw<Array<{ count: number }>>`
      SELECT count(*)::integer AS count FROM neon_auth."user" WHERE "id" = ${ownerId}::uuid
    `;
    const remaining = await Promise.all([
      prisma.user.count({ where: { id: ownerId } }),
      prisma.portfolio.count({ where: { userId: ownerId } }),
      prisma.position.count({ where: { userId: ownerId } }),
      prisma.savingsPlan.count({ where: { userId: ownerId } }),
      prisma.portfolioBlock.count({ where: { userId: ownerId } }),
    ]);
    assert.equal(auth.count, 0);
    assert.deepEqual(remaining, [0, 0, 0, 0, 0]);
  }
});
