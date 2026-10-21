import assert from "node:assert/strict";
import { test } from "node:test";

test("server modules load without build-time secrets and reject missing runtime configuration", async () => {
  const keys = ["DATABASE_URL", "NEON_AUTH_BASE_URL", "NEON_AUTH_COOKIE_SECRET"] as const;
  const saved = keys.map(key => [key, process.env[key]] as const);
  for (const key of keys) delete process.env[key];

  try {
    const { getPrisma } = await import("./prisma");
    const { getAuth } = await import("./auth/server");
    assert.throws(() => getPrisma(), /DATABASE_URL must be set/);
    assert.throws(() => getAuth(), /Configure NEON_AUTH_BASE_URL/);
  } finally {
    for (const [key, value] of saved) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
