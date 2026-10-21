import "dotenv/config";
import { getPrisma } from "../lib/prisma";

const prisma = getPrisma();

async function main() {
  try {
    const result = await prisma.$queryRaw<{ connected: number }[]>`
      SELECT 1::int AS connected
    `;

    if (result.length !== 1 || result[0].connected !== 1) {
      throw new Error("Neon connection check returned an unexpected result.");
    }

    console.log("Prisma connected to Neon successfully (SELECT 1).");
  } finally {
    await prisma.$disconnect();
  }
}

void main();
