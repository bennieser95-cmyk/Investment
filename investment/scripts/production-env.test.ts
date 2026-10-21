import assert from "node:assert/strict";
import { test } from "node:test";
import { validateProductionEnvironment } from "./check-production-env.mjs";

const valid = {
  DATABASE_URL: "postgresql://test:test@ep-production-pooler.c-7.eu-central-1.aws.neon.tech/neondb?sslmode=require",
  NEON_AUTH_BASE_URL: "https://ep-production.neonauth.c-7.eu-central-1.aws.neon.tech/neondb/auth",
  NEON_AUTH_COOKIE_SECRET: "a".repeat(43),
};

test("deployment preflight accepts matching Neon endpoints and an optional direct URL", () => {
  assert.deepEqual(validateProductionEnvironment(valid), []);
  assert.deepEqual(validateProductionEnvironment({
    ...valid,
    DIRECT_URL: valid.DATABASE_URL.replace("-pooler", ""),
  }), []);
});

test("deployment preflight rejects missing production variables without exposing values", () => {
  const errors = validateProductionEnvironment({});
  assert.equal(errors.length, 3);
  assert.ok(errors.some(error => error.includes("DATABASE_URL")));
  assert.ok(errors.some(error => error.includes("NEON_AUTH_BASE_URL")));
  assert.ok(errors.some(error => error.includes("NEON_AUTH_COOKIE_SECRET")));
});

test("deployment preflight rejects localhost migration URLs and mismatched branches", () => {
  const errors = validateProductionEnvironment({
    ...valid,
    DIRECT_URL: "postgresql://test:private-value@localhost:5432/neondb",
  });
  assert.ok(errors.some(error => error.includes("DIRECT_URL must be a Neon")));
  assert.ok(errors.some(error => error.includes("same Neon branch")));
  assert.ok(errors.every(error => !error.includes("private-value")));
  assert.ok(validateProductionEnvironment({
    ...valid,
    NEON_AUTH_BASE_URL: valid.NEON_AUTH_BASE_URL.replace("ep-production", "ep-development"),
  }).some(error => error.includes("same Neon branch")));
});

test("deployment preflight rejects invalid URLs, insecure TLS and template secrets", () => {
  assert.ok(validateProductionEnvironment({
    ...valid,
    DATABASE_URL: "invalid",
  }).some(error => error.includes("not a valid connection URL")));
  const errors = validateProductionEnvironment({
    ...valid,
    DATABASE_URL: valid.DATABASE_URL.replace("sslmode=require", "sslmode=disable"),
    NEON_AUTH_BASE_URL: valid.NEON_AUTH_BASE_URL.replace("https:", "http:"),
    NEON_AUTH_COOKIE_SECRET: "REPLACE_WITH_RANDOM_SECRET_AT_LEAST_32_CHARACTERS",
  });
  assert.equal(errors.length, 3);
});
