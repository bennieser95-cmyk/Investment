import assert from "node:assert/strict";
import { test } from "node:test";
import {
  coinSearchResults, convertToEur, parseCoinQuote, parseExchangeRate, parseSecurityQuote, securitySearchResults,
} from "./market-providers";
import { requireUsableExecutionQuote } from "./market-data";

const asset = { type: "etf" as const, symbol: "VUSA", exchange: "XLON", ticker: "VUSA", name: "Fund" };
const timestamp = Math.floor(Date.now() / 1000);

test("foreign-currency quotes use the selected exchange, pence units and an EUR exchange rate", () => {
  const raw = parseSecurityQuote({ symbol: "VUSA", mic_code: "XLON", currency: "GBp", close: "1250", last_quote_at: timestamp }, asset);
  const rate = parseExchangeRate({ symbol: "GBP/EUR", rate: "1.2", timestamp }, "GBP");
  assert.equal(convertToEur(raw, rate).priceEur.toFixed(), "15");
  assert.throws(() => parseSecurityQuote({ symbol: "VUSA", mic_code: "XETR", currency: "EUR", close: "1", timestamp }, asset));
  assert.throws(() => convertToEur(raw));
  assert.throws(() => parseExchangeRate({ symbol: "EUR/GBP", rate: "1.2", timestamp }, "GBP"));
});

test("CoinGecko uses unique IDs, EUR prices and provider timestamps", () => {
  const raw = parseCoinQuote({ bitcoin: { eur: 60000, last_updated_at: timestamp } }, "bitcoin");
  assert.equal(convertToEur(raw).priceEur.toFixed(), "60000");
  assert.throws(() => parseCoinQuote({ bitcoin: { eur: 0, last_updated_at: timestamp } }, "bitcoin"));
  assert.throws(() => parseCoinQuote({ bitcoin: { eur: 1 } }, "bitcoin"));
  assert.throws(() => parseCoinQuote({}, "bitcoin"));
});

test("search results distinguish crypto IDs and exchange-specific stocks and ETFs", () => {
  const coins = coinSearchResults([
    { id: "bitcoin", symbol: "btc", name: "Bitcoin" },
    { id: "bitcoin-cash", symbol: "bch", name: "Bitcoin Cash" },
  ], "btc");
  assert.deepEqual(coins.map(item => item.symbol), ["bitcoin"]);
  const data = { data: [
    { symbol: "VUSA", instrument_name: "Fund", mic_code: "XLON", instrument_type: "ETF" },
    { symbol: "AAPL", instrument_name: "Apple", mic_code: "XNGS", instrument_type: "Common Stock" },
    { symbol: "AAPL", instrument_name: "Apple", mic_code: "XNGS", instrument_type: "Common Stock" },
  ] };
  assert.equal(securitySearchResults(data, "etf")[0].symbol, "VUSA");
  assert.equal(securitySearchResults(data, "aktie").length, 1);
});

test("savings purchases enforce exact freshness limits and reject future or missing timestamps", () => {
  const now = new Date("2026-11-09T15:00:00.000Z");
  const coin = { type: "krypto" as const, symbol: "bitcoin", ticker: "BTC", name: "Bitcoin", exchange: "" };
  const quote = (age: number) => ({
    priceEur: "1", asOf: new Date(now.getTime() - age).toISOString(), fetchedAt: now.toISOString(), warning: null,
  });
  assert.doesNotThrow(() => requireUsableExecutionQuote(coin, quote(15 * 60_000), now));
  assert.throws(() => requireUsableExecutionQuote(coin, quote(15 * 60_000 + 1), now));
  assert.doesNotThrow(() => requireUsableExecutionQuote(asset, quote(72 * 60 * 60_000), now));
  assert.throws(() => requireUsableExecutionQuote(asset, quote(72 * 60 * 60_000 + 1), now));
  assert.doesNotThrow(() => requireUsableExecutionQuote(coin, quote(-300_000), now));
  assert.throws(() => requireUsableExecutionQuote(coin, quote(-300_001), now));
  assert.throws(() => requireUsableExecutionQuote(coin, { ...quote(0), asOf: "invalid" }, now));
});
