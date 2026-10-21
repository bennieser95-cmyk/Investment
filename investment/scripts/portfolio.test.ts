import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { getPrisma } from "../lib/prisma";
import { getOrCreatePortfolio } from "../lib/portfolio";

const prisma = getPrisma();

after(async () => {
  await prisma.$disconnect();
});

test("portfolios persist per user, read current profile names and are removed with their owner", async () => {
  const firstId = randomUUID();
  const secondId = randomUUID();
  const rollback = new Error("Roll back the isolated portfolio test.");

  await assert.rejects(
    prisma.$transaction(async (tx) => {
      for (const [id, name] of [[firstId, "Portfolio Alice"], [secondId, "Portfolio Bob"]]) {
        await tx.$executeRaw`
          INSERT INTO neon_auth."user" ("id", "name", "email", "emailVerified")
          VALUES (${id}::uuid, ${name}, ${`portfolio-${id}@example.invalid`}, false)
        `;
      }

      const [first, repeated, second] = await Promise.all([
        getOrCreatePortfolio(firstId, tx),
        getOrCreatePortfolio(firstId, tx),
        getOrCreatePortfolio(secondId, tx),
      ]);
      assert.equal(first.userId, repeated.userId);
      assert.equal(first.createdAt.getTime(), repeated.createdAt.getTime());
      assert.notEqual(first.userId, second.userId);
      assert.equal(first.user.name, "Portfolio Alice");
      assert.equal(second.user.name, "Portfolio Bob");

      const reloaded = await getOrCreatePortfolio(firstId, tx);
      assert.equal(reloaded.createdAt.getTime(), first.createdAt.getTime());
      assert.equal(await tx.portfolio.count({ where: { userId: { in: [firstId, secondId] } } }), 2);

      await tx.$executeRaw`
        UPDATE neon_auth."user"
        SET "name" = 'Portfolio Alice Updated', "updatedAt" = CURRENT_TIMESTAMP
        WHERE "id" = ${firstId}::uuid
      `;
      const updated = await getOrCreatePortfolio(firstId, tx);
      assert.equal(updated.user.name, "Portfolio Alice Updated");

      await tx.$executeRaw`DELETE FROM neon_auth."user" WHERE "id" = ${firstId}::uuid`;
      assert.equal(await tx.portfolio.findUnique({ where: { userId: firstId } }), null);
      assert.ok(await tx.portfolio.findUnique({ where: { userId: secondId } }));
      throw rollback;
    }),
    (error: unknown) => error === rollback,
  );

  assert.equal(await prisma.user.count({ where: { id: { in: [firstId, secondId] } } }), 0);
  assert.equal(await prisma.portfolio.count({ where: { userId: { in: [firstId, secondId] } } }), 0);
});
