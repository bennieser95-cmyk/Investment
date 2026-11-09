import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import type { Asset, QuoteView } from "../lib/investments";
import { Decimal, purchaseTotal, savingsQuantity } from "../lib/money";
import { getOrCreatePortfolio } from "../lib/portfolio";
import { appendPurchase, readLockedPortfolio } from "../lib/portfolio-service";
import { getPrisma } from "../lib/prisma";
import { dateString, parseDate } from "../lib/savings-dates";
import { executeSavingsPlanTransaction } from "../lib/savings-service";

const prisma = getPrisma();

after(async () => {
  await prisma.$disconnect();
});

test("virtual purchases, catch-up, owner isolation and ledger checks roll back together", async () => {
  const ownerId = randomUUID();
  const otherId = randomUUID();
  const rollback = new Error("Roll back the isolated investment test.");
  const asset: Asset = { type: "krypto", symbol: "bitcoin", ticker: "BTC", exchange: "", name: "Bitcoin" };
  const now = new Date("2026-03-31T15:00:00.000Z");
  const quote: QuoteView = { priceEur: "3", asOf: now.toISOString(), fetchedAt: now.toISOString(), warning: null };

  await assert.rejects(prisma.$transaction(async transaction => {
    for (const id of [ownerId, otherId]) {
      await transaction.$executeRaw`
        INSERT INTO neon_auth."user" ("id", "name", "email", "emailVerified")
        VALUES (${id}::uuid, 'Investment Test', ${`investment-${id}@example.invalid`}, false)
      `;
      await getOrCreatePortfolio(id, transaction);
    }

    const initial = await readLockedPortfolio(transaction, ownerId);
    assert.equal(initial.chain.valid, true);
    await appendPurchase(transaction, ownerId, initial, {
      asset, quantity: new Decimal("2"), unitPriceEur: new Decimal("3"), occurredAt: now, source: "manual",
    });
    const plan = await transaction.savingsPlan.create({
      data: {
        userId: ownerId, assetType: asset.type, symbol: asset.symbol, exchange: asset.exchange,
        ticker: asset.ticker, name: asset.name, monthlyAmountEur: "100",
        dayOfMonth: 31, nextRunDate: parseDate("2026-01-31"),
      },
    });

    assert.equal(await executeSavingsPlanTransaction(transaction, otherId, plan.id, asset, quote, now), false);
    await assert.rejects(executeSavingsPlanTransaction(transaction, ownerId, plan.id, asset, {
      ...quote, asOf: "2026-03-31T14:44:59.999Z",
    }, now));
    await assert.rejects(executeSavingsPlanTransaction(transaction, ownerId, plan.id, {
      ...asset, symbol: "ethereum",
    }, quote, now));
    assert.equal(dateString((await transaction.savingsPlan.findUniqueOrThrow({ where: { id: plan.id } })).nextRunDate), "2026-01-31");
    await transaction.savingsPlan.update({ where: { id: plan.id }, data: { isActive: false } });
    assert.equal(await executeSavingsPlanTransaction(transaction, ownerId, plan.id, asset, quote, now), false);
    await transaction.savingsPlan.update({ where: { id: plan.id }, data: { isActive: true } });
    for (let count = 0; count < 3; count++) {
      assert.equal(await executeSavingsPlanTransaction(transaction, ownerId, plan.id, asset, quote, now), true);
    }
    assert.equal(await executeSavingsPlanTransaction(transaction, ownerId, plan.id, asset, quote, now), false);
    const updated = await transaction.savingsPlan.findUniqueOrThrow({ where: { id: plan.id } });
    assert.equal(dateString(updated.nextRunDate), "2026-04-30");

    const state = await readLockedPortfolio(transaction, ownerId);
    assert.equal(state.chain.valid, true);
    assert.equal(state.chain.blocks.length, 4);
    const scheduled = state.chain.blocks.filter(block => block.payload.source === "savings")
      .map(block => block.payload.scheduledFor);
    assert.deepEqual(scheduled, ["2026-01-31", "2026-02-28", "2026-03-31"]);
    const shares = savingsQuantity(new Decimal("100"), new Decimal("3"));
    assert.equal(state.positions[0].quantity.toString(), new Decimal("2").plus(shares.mul(3)).toFixed());
    assert.equal(state.positions[0].costBasisEur.toString(), new Decimal("6").plus(purchaseTotal(shares, new Decimal("3")).mul(3)).toFixed());
    assert.equal((await readLockedPortfolio(transaction, otherId)).positions.length, 0);

    await transaction.position.update({ where: { id: state.positions[0].id }, data: { quantity: "999" } });
    const tampered = await readLockedPortfolio(transaction, ownerId);
    assert.equal(tampered.chain.valid, false);
    await assert.rejects(appendPurchase(transaction, ownerId, tampered, {
      asset, quantity: new Decimal("1"), unitPriceEur: new Decimal("3"), occurredAt: now, source: "manual",
    }));
    throw rollback;
  }, { timeout: 60_000, maxWait: 10_000 }), (error: unknown) => error === rollback);

  assert.equal(await prisma.user.count({ where: { id: { in: [ownerId, otherId] } } }), 0);
  assert.equal(await prisma.portfolio.count({ where: { userId: { in: [ownerId, otherId] } } }), 0);
});
