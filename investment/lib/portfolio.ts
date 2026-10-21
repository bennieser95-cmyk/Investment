import "server-only";
import { getPrisma } from "./prisma";
import type { Prisma } from "../generated/prisma/client";

export async function getOrCreatePortfolio(
  userId: string,
  database: Pick<Prisma.TransactionClient, "portfolio"> = getPrisma(),
) {
  // Concurrent page loads must not race when creating the first portfolio.
  await database.portfolio.createMany({
    data: [{ userId }],
    skipDuplicates: true,
  });

  return database.portfolio.findUniqueOrThrow({
    where: { userId },
    select: { userId: true, createdAt: true, user: { select: { name: true } } },
  });
}
