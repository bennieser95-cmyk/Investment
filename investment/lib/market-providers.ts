import { ApiError } from "./api-error";
import { isRecord, parseAsset } from "./investment-validation";
import type { Asset, AssetType } from "./investments";
import { currencyUnit, Decimal } from "./money";

type ProviderNumber = InstanceType<typeof Decimal>;
export type ProviderPrice = { price: ProviderNumber; currency: string; asOf: Date };
export type ProviderRate = { rate: ProviderNumber; asOf: Date };

function providerNumber(value: unknown, label: string) {
  if (typeof value !== "string" && typeof value !== "number") {
    throw new ApiError(`${label} fehlt in der Antwort des Kursanbieters.`, 502);
  }
  try {
    const result = new Decimal(value);
    if (result.isFinite() && result.gt(0)) return result;
  } catch {
    // The provider did not return a usable numeric value.
  }
  throw new ApiError(`${label} des Kursanbieters ist ungültig.`, 502);
}

function providerTimestamp(value: unknown) {
  const seconds = typeof value === "number" || typeof value === "string" ? Number(value) : NaN;
  const timestamp = new Date(seconds * 1000);
  if (!Number.isFinite(seconds) || seconds <= 0 || Number.isNaN(timestamp.getTime()) || timestamp.getTime() > Date.now() + 300_000) {
    throw new ApiError("Der Kursanbieter hat keinen gültigen Kurszeitpunkt geliefert.", 502);
  }
  return timestamp;
}

export function parseCoinQuote(data: unknown, coinId: string): ProviderPrice {
  if (!isRecord(data) || !Object.prototype.hasOwnProperty.call(data, coinId) || !isRecord(data[coinId])) {
    throw new ApiError("Für dieses Krypto-Investment ist kein Euro-Kurs verfügbar.", 502);
  }
  const quote = data[coinId];
  return {
    price: providerNumber(quote.eur, "Kurs"),
    currency: "EUR",
    asOf: providerTimestamp(quote.last_updated_at),
  };
}

export function parseSecurityQuote(data: unknown, asset: Asset): ProviderPrice {
  if (
    !isRecord(data) ||
    typeof data.symbol !== "string" ||
    data.symbol.toUpperCase() !== asset.symbol.toUpperCase() ||
    data.mic_code !== asset.exchange ||
    typeof data.currency !== "string"
  ) {
    throw new ApiError("Der Kursanbieter hat keinen eindeutigen Kurs für die gewählte Börse geliefert.", 502);
  }
  currencyUnit(data.currency);
  return {
    price: providerNumber(data.close, "Kurs"),
    currency: data.currency,
    asOf: providerTimestamp(data.last_quote_at ?? data.timestamp),
  };
}

export function parseExchangeRate(data: unknown, currency: string): ProviderRate {
  if (!isRecord(data) || data.symbol !== `${currency}/EUR`) {
    throw new ApiError(`Für ${currency} ist kein eindeutiger Euro-Wechselkurs verfügbar.`, 502);
  }
  return {
    rate: providerNumber(data.rate, "Wechselkurs"),
    asOf: providerTimestamp(data.timestamp),
  };
}

export function convertToEur(quote: ProviderPrice, rate?: ProviderRate) {
  const unit = currencyUnit(quote.currency);
  if (unit.currency !== "EUR" && !rate) {
    throw new ApiError("Für die Kursumrechnung fehlt der Wechselkurs.", 502);
  }
  const result = quote.price.mul(unit.factor).mul(rate?.rate ?? 1).toDecimalPlaces(30);
  if (result.lte(0) || result.gte(new Decimal(10).pow(30))) {
    throw new ApiError("Der umgerechnete Euro-Kurs liegt außerhalb des unterstützten Zahlenbereichs.", 502);
  }
  return {
    priceEur: result,
    asOf: rate && rate.asOf < quote.asOf ? rate.asOf : quote.asOf,
  };
}

export function coinSearchResults(data: unknown, query: string): Asset[] {
  if (!Array.isArray(data)) throw new ApiError("CoinGecko hat eine ungültige Investmentliste geliefert.", 502);
  const needle = query.toLowerCase();
  const matches: Array<{ asset: Asset; rank: number }> = [];
  for (const coin of data) {
    if (
      !isRecord(coin) ||
      typeof coin.id !== "string" || !coin.id || coin.id.length > 160 ||
      typeof coin.symbol !== "string" || !coin.symbol || coin.symbol.length > 80 ||
      typeof coin.name !== "string" || !coin.name || coin.name.length > 240 ||
      /[\u0000-\u001f\u007f]/.test(coin.id + coin.symbol + coin.name)
    ) continue;
    const id = coin.id.toLowerCase();
    const symbol = coin.symbol.toLowerCase();
    const name = coin.name.toLowerCase();
    if (!id.includes(needle) && !symbol.includes(needle) && !name.includes(needle)) continue;
    matches.push({
      asset: { type: "krypto", symbol: id, exchange: "", ticker: coin.symbol.toUpperCase(), name: coin.name },
      rank: id === needle || symbol === needle || name === needle ? 0 : 1,
    });
  }
  matches.sort((a, b) => a.rank - b.rank || a.asset.name.localeCompare(b.asset.name));
  return matches.slice(0, 30).map(match => match.asset);
}

export function securitySearchResults(data: unknown, type: Exclude<AssetType, "krypto">): Asset[] {
  if (!isRecord(data) || !Array.isArray(data.data)) {
    throw new ApiError("Twelve Data hat eine ungültige Investmentliste geliefert.", 502);
  }
  const results: Asset[] = [];
  const seen = new Set<string>();
  for (const item of data.data) {
    if (
      !isRecord(item) ||
      typeof item.symbol !== "string" || !item.symbol.trim() || item.symbol.length > 160 ||
      typeof item.instrument_name !== "string" || !item.instrument_name.trim() || item.instrument_name.length > 240 ||
      typeof item.mic_code !== "string" || !/^[A-Z0-9]{4}$/.test(item.mic_code) ||
      typeof item.instrument_type !== "string"
    ) continue;
    const allowed = type === "etf"
      ? item.instrument_type === "ETF"
      : ["Common Stock", "Preferred Stock", "Depositary Receipt", "REIT"].includes(item.instrument_type);
    if (!allowed || item.symbol.length > 80 || /[\u0000-\u001f\u007f]/.test(item.symbol + item.instrument_name)) continue;
    const key = `${item.symbol}\n${item.mic_code}`;
    if (seen.has(key)) continue;
    seen.add(key);
    results.push(parseAsset({
      type, symbol: item.symbol, ticker: item.symbol, exchange: item.mic_code, name: item.instrument_name,
    }));
    if (results.length === 30) break;
  }
  return results;
}
