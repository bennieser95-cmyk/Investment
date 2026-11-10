import assert from "node:assert/strict";
import { test } from "node:test";
import { GENESIS_HASH, blockHash, verifyBlockchain, verifyHoldings, type StoredBlock } from "./blockchain";
import { requireCronConfiguration, requireCronSecret } from "./cron-auth";
import { parseAsset } from "./investment-validation";
import { currencyUnit, Decimal, positiveDecimal, purchaseTotal, savingsQuantity } from "./money";
import { dateString, nextDateAfterPause, nextMonthlyDate, parseDate } from "./savings-dates";

test("monthly dates keep their original day across short months and leap years", () => {
  const january = parseDate("2028-01-31");
  const february = nextMonthlyDate(january, 31);
  assert.equal(dateString(february), "2028-02-29");
  assert.equal(dateString(nextMonthlyDate(february, 31)), "2028-03-31");
  assert.equal(dateString(nextMonthlyDate(parseDate("2027-01-31"), 31)), "2027-02-28");
  assert.throws(() => parseDate("2027-02-29"));
});

test("resuming skips paused months while retaining the planned day", () => {
  assert.equal(dateString(nextDateAfterPause(parseDate("2026-01-31"), 31, parseDate("2026-02-28"))), "2026-03-31");
  assert.equal(dateString(nextDateAfterPause(parseDate("2026-01-10"), 10, parseDate("2026-03-02"))), "2026-03-10");
  assert.equal(dateString(nextDateAfterPause(parseDate("2026-05-10"), 10, parseDate("2026-03-02"))), "2026-05-10");
});

test("fractional purchases use decimal arithmetic without spending more than the rate", () => {
  const amount = new Decimal("250");
  const price = new Decimal("3");
  const quantity = savingsQuantity(amount, price);
  assert.equal(quantity.toFixed(), "83.333333333333333333333333");
  assert.ok(purchaseTotal(quantity, price).lte(amount));
  assert.equal(positiveDecimal("1,25", "Betrag", 18, 2).toFixed(), "1.25");
  assert.throws(() => positiveDecimal("0", "Betrag", 18, 2));
  assert.throws(() => positiveDecimal("1.234", "Betrag", 18, 2));
  assert.deepEqual(currencyUnit("GBp"), { currency: "GBP", factor: "0.01" });
  assert.throws(() => currencyUnit("unknown"));
});

test("asset identity requires an exchange for securities and preserves CoinGecko IDs", () => {
  assert.equal(parseAsset({ type: "krypto", symbol: "bitcoin", ticker: "BTC", exchange: "", name: "Bitcoin" }).symbol, "bitcoin");
  assert.throws(() => parseAsset({ type: "aktie", symbol: "AAPL", ticker: "AAPL", exchange: "", name: "Apple" }));
  assert.equal(parseAsset({ type: "etf", symbol: "VWCE", ticker: "VWCE", exchange: "xetr", name: "World ETF" }).exchange, "XETR");
});

test("cron execution requires the configured bearer secret", () => {
  const secret = "a-secure-cron-secret";
  assert.doesNotThrow(() => requireCronSecret(`Bearer ${secret}`, secret));
  assert.throws(() => requireCronSecret(null, secret));
  assert.throws(() => requireCronSecret("Bearer wrong-secret", secret));
  assert.throws(() => requireCronSecret("Bearer short", "short"));
  assert.throws(() => requireCronSecret("Bearer undefined", undefined));
  assert.throws(() => requireCronConfiguration("REPLACE_WITH_RANDOM_SECRET_AT_LEAST_16_CHARACTERS"));
  assert.throws(() => requireCronConfiguration("an invalid secret with spaces"));
});

test("hash chain detects modified, removed, reordered, and cross-user blocks", () => {
  const userId = "owner";
  const payload = JSON.stringify({
    version: 1,
    event: "purchase",
    occurredAt: "2026-11-09T12:00:00.000Z",
    asset: { type: "krypto", symbol: "bitcoin", exchange: "", ticker: "BTC", name: "Bitcoin" },
    quantity: "0.5",
    unitPriceEur: "50000",
    totalEur: "25000",
    source: "manual",
    savingsPlanId: null,
    scheduledFor: null,
  });
  const first: StoredBlock = {
    index: 1, previousHash: GENESIS_HASH, payload,
    hash: blockHash(userId, 1, GENESIS_HASH, payload),
    createdAt: new Date("2026-11-09T12:00:00.000Z"), savingsPlanId: null, scheduledFor: null,
  };
  const second: StoredBlock = {
    ...first, index: 2, previousHash: first.hash,
    hash: blockHash(userId, 2, first.hash, payload),
  };
  const head = { chainLength: 2, chainHead: second.hash };
  assert.equal(verifyBlockchain(userId, [first, second], head).valid, true);
  assert.equal(verifyBlockchain(userId, [{ ...first, payload: payload.replace("0.5", "1.5") }, second], head).valid, false);
  assert.equal(verifyBlockchain(userId, [first], head).valid, false);
  assert.equal(verifyBlockchain(userId, [second, first], head).valid, false);
  assert.equal(verifyBlockchain("another-owner", [first, second], head).valid, false);
  assert.equal(verifyBlockchain(userId, [], { chainLength: 0, chainHead: GENESIS_HASH }).valid, true);
  const chain = verifyBlockchain(userId, [first, second], head);
  const positions = [{ assetType: "krypto" as const, symbol: "bitcoin", exchange: "", quantity: "1", costBasisEur: "50000" }];
  assert.equal(verifyHoldings(positions, chain.blocks), true);
  assert.equal(verifyHoldings([{ ...positions[0], quantity: "2" }], chain.blocks), false);
  assert.equal(verifyHoldings([{ ...positions[0], costBasisEur: "1" }], chain.blocks), false);
});
