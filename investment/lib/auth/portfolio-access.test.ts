import assert from "node:assert/strict";
import { test } from "node:test";
import { canAccessPortfolio } from "./portfolio-access";

test("production portfolios require a signed-in user with a verified email", () => {
  assert.equal(canAccessPortfolio(null, "production"), false);
  assert.equal(canAccessPortfolio(undefined, "production"), false);
  assert.equal(canAccessPortfolio({ emailVerified: false }, "production"), false);
  assert.equal(canAccessPortfolio({ emailVerified: true }, "production"), true);
});

test("local development permits unverified accounts but never anonymous access", () => {
  assert.equal(canAccessPortfolio({ emailVerified: false }, "development"), true);
  assert.equal(canAccessPortfolio(null, "development"), false);
});
