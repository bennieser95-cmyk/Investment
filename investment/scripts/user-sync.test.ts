import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { getPrisma } from "../lib/prisma";

const prisma = getPrisma();

after(async () => {
  await prisma.$disconnect();
});

test("existing Neon Auth profiles are present and synchronized", async () => {
  const [result] = await prisma.$queryRaw<{ missing: number; mismatched: number }[]>`
    SELECT
      count(*) FILTER (WHERE profile."id" IS NULL)::int AS missing,
      count(*) FILTER (
        WHERE profile."id" IS NOT NULL AND
          ROW(profile."name", profile."email", profile."emailVerified",
              profile."image", profile."createdAt", profile."updatedAt")
          IS DISTINCT FROM
          ROW(auth."name", auth."email", auth."emailVerified",
              auth."image", auth."createdAt", auth."updatedAt")
      )::int AS mismatched
    FROM neon_auth."user" auth
    LEFT JOIN public."User" profile ON profile."id" = auth."id"
  `;

  assert.equal(result.missing, 0);
  assert.equal(result.mismatched, 0);
});

test("new registrations and profile updates sync atomically without retained test data", async () => {
  const id = randomUUID();
  const email = `user-sync-${id}@example.invalid`;
  const rollback = new Error("Roll back the isolated user synchronization test.");

  await assert.rejects(
    prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        INSERT INTO neon_auth."user" ("id", "name", "email", "emailVerified")
        VALUES (${id}::uuid, 'Sync Test', ${email}, false)
      `;

      const created = await tx.user.findUniqueOrThrow({ where: { id } });
      assert.equal(created.name, "Sync Test");
      assert.equal(created.email, email);
      assert.equal(created.emailVerified, false);

      await tx.$executeRaw`
        UPDATE neon_auth."user"
        SET "name" = 'Updated Sync Test', "emailVerified" = true,
            "updatedAt" = CURRENT_TIMESTAMP
        WHERE "id" = ${id}::uuid
      `;

      const updated = await tx.user.findUniqueOrThrow({ where: { id } });
      assert.equal(updated.name, "Updated Sync Test");
      assert.equal(updated.emailVerified, true);
      assert.equal(updated.createdAt.getTime(), created.createdAt.getTime());
      throw rollback;
    }),
    (error: unknown) => error === rollback,
  );

  assert.equal(await prisma.user.findUnique({ where: { id } }), null);
});
