import "server-only";
import { ApiError } from "./api-error";
import { isRecord } from "./investment-validation";
import type { Asset, AssetType, QuoteView } from "./investments";
import {
  coinSearchResults, convertToEur, parseCoinQuote, parseExchangeRate, parseSecurityQuote, securitySearchResults,
  type ProviderRate,
} from "./market-providers";
import { currencyUnit, Decimal } from "./money";
import { getPrisma } from "./prisma";

const QUOTE_CACHE_MS = 55_000;
const COIN_LIST_CACHE_MS = 24 * 60 * 60_000;
const quoteRequests = new Map<string, Promise<QuoteView>>();
const rateRequests = new Map<string, Promise<ProviderRate>>();
let coinList: { data: unknown; fetchedAt: number } | undefined;
let coinListRequest: Promise<unknown> | undefined;

async function providerJson(provider: "CoinGecko" | "Twelve Data", path: string, parameters: Record<string, string>) {
  const isCoinGecko = provider === "CoinGecko";
  const base = isCoinGecko ? "https://api.coingecko.com/api/v3/" : "https://api.twelvedata.com/";
  const url = new URL(path, base);
  for (const [key, value] of Object.entries(parameters)) url.searchParams.set(key, value);

  const headers: Record<string, string> = { Accept: "application/json" };
  if (isCoinGecko) {
    if (process.env.COINGECKO_DEMO_API_KEY) headers["x-cg-demo-api-key"] = process.env.COINGECKO_DEMO_API_KEY;
  } else {
    const key = process.env.TWELVE_DATA_API_KEY;
    if (!key) throw new ApiError("TWELVE_DATA_API_KEY ist auf dem Server nicht eingerichtet.", 503);
    headers.Authorization = `apikey ${key}`;
  }

  let response: Response;
  try {
    response = await fetch(url, { headers, cache: "no-store", signal: AbortSignal.timeout(10_000) });
  } catch (error) {
    console.error(`${provider} request failed:`, error instanceof Error ? error.name : "unknown error");
    throw new ApiError(`${provider} ist momentan nicht erreichbar.`, 503);
  }
  if (!response.ok) {
    if (response.status === 429) throw new ApiError(`${provider}: Das API-Limit wurde erreicht.`, 503);
    if (response.status === 401 || response.status === 403) {
      throw new ApiError(`${provider}: API-Schlüssel oder Tarif erlaubt diese Abfrage nicht.`, 503);
    }
    throw new ApiError(`${provider} antwortet mit HTTP ${response.status}.`, 502);
  }
  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new ApiError(`${provider} hat eine ungültige Antwort geliefert.`, 502);
  }
  if (isRecord(data) && data.status === "error") {
    const code = typeof data.code === "number" ? data.code : 0;
    if (code === 429) throw new ApiError(`${provider}: Das API-Limit wurde erreicht.`, 503);
    if (code === 401 || code === 403) {
      throw new ApiError(`${provider}: API-Schlüssel oder Tarif erlaubt diese Abfrage nicht.`, 503);
    }
    throw new ApiError(`${provider} kann dieses Investment oder diesen Wechselkurs nicht liefern.`, 502);
  }
  return data;
}

function fresh(fetchedAt: Date) {
  const age = Date.now() - fetchedAt.getTime();
  return age >= 0 && age < QUOTE_CACHE_MS;
}

async function getRate(currency: string): Promise<ProviderRate> {
  const prisma = getPrisma();
  const cached = await prisma.exchangeRateCache.findUnique({ where: { currency } });
  if (cached && fresh(cached.fetchedAt)) {
    return { rate: new Decimal(cached.rateToEur.toString()), asOf: cached.asOf };
  }
  const existing = rateRequests.get(currency);
  if (existing) return existing;

  const request = (async () => {
    const data = await providerJson("Twelve Data", "exchange_rate", { symbol: `${currency}/EUR` });
    const rate = parseExchangeRate(data, currency);
    const stored = rate.rate.toDecimalPlaces(30);
    if (stored.lte(0) || stored.gte(new Decimal(10).pow(30))) {
      throw new ApiError("Der Wechselkurs liegt außerhalb des unterstützten Zahlenbereichs.", 502);
    }
    await prisma.exchangeRateCache.upsert({
      where: { currency },
      create: { currency, rateToEur: stored.toFixed(), asOf: rate.asOf, fetchedAt: new Date() },
      update: { rateToEur: stored.toFixed(), asOf: rate.asOf, fetchedAt: new Date() },
    });
    return { rate: stored, asOf: rate.asOf };
  })().finally(() => rateRequests.delete(currency));
  rateRequests.set(currency, request);
  return request;
}

function quoteWarning(type: AssetType, asOf: Date) {
  const limit = type === "krypto" ? 15 * 60_000 : 60 * 60_000;
  if (Date.now() - asOf.getTime() > limit) {
    return type === "krypto"
      ? "Der letzte verfügbare Krypto-Kurs ist älter als 15 Minuten."
      : "Der letzte verfügbare Kurs ist älter als eine Stunde; die Börse kann geschlossen sein.";
  }
  return null;
}

function toQuote(type: AssetType, stored: { priceEur: { toString(): string }; asOf: Date; fetchedAt: Date }): QuoteView {
  return {
    priceEur: new Decimal(stored.priceEur.toString()).toFixed(),
    asOf: stored.asOf.toISOString(),
    fetchedAt: stored.fetchedAt.toISOString(),
    warning: quoteWarning(type, stored.asOf),
  };
}

async function fetchAndCacheQuote(asset: Asset): Promise<QuoteView> {
  const prisma = getPrisma();
  const raw = asset.type === "krypto"
    ? parseCoinQuote(
      await providerJson("CoinGecko", "simple/price", { ids: asset.symbol, vs_currencies: "eur", include_last_updated_at: "true", precision: "full" }),
      asset.symbol,
    )
    : parseSecurityQuote(
      await providerJson("Twelve Data", "quote", { symbol: asset.symbol, mic_code: asset.exchange }),
      asset,
    );
  const unit = currencyUnit(raw.currency);
  const rate = unit.currency === "EUR" ? undefined : await getRate(unit.currency);
  const converted = convertToEur(raw, rate);
  const fetchedAt = new Date();
  const identity = { assetType: asset.type, symbol: asset.symbol, exchange: asset.exchange };
  const stored = await prisma.quoteCache.upsert({
    where: { assetType_symbol_exchange: identity },
    create: { ...identity, priceEur: converted.priceEur.toFixed(), asOf: converted.asOf, fetchedAt },
    update: { priceEur: converted.priceEur.toFixed(), asOf: converted.asOf, fetchedAt },
  });
  return toQuote(asset.type, stored);
}

export async function getQuote(asset: Asset, allowStale = true): Promise<QuoteView> {
  const prisma = getPrisma();
  const identity = { assetType: asset.type, symbol: asset.symbol, exchange: asset.exchange };
  const cached = await prisma.quoteCache.findUnique({ where: { assetType_symbol_exchange: identity } });
  if (cached && fresh(cached.fetchedAt)) return toQuote(asset.type, cached);

  const key = JSON.stringify(identity);
  let request = quoteRequests.get(key);
  if (!request) {
    request = fetchAndCacheQuote(asset).finally(() => quoteRequests.delete(key));
    quoteRequests.set(key, request);
  }
  try {
    return await request;
  } catch (error) {
    if (allowStale && cached && error instanceof ApiError) {
      console.error("Quote refresh failed:", error.message);
      return { ...toQuote(asset.type, cached), warning: `${error.message} Der zuletzt gespeicherte Kurs wird angezeigt.` };
    }
    throw error;
  }
}

export function requireUsableExecutionQuote(asset: Asset, quote: QuoteView, now = new Date()) {
  const age = now.getTime() - new Date(quote.asOf).getTime();
  const maximumAge = asset.type === "krypto" ? 15 * 60_000 : 72 * 60 * 60_000;
  if (!Number.isFinite(age) || age < -300_000 || age > maximumAge) {
    throw new ApiError("Der verfügbare Kurs ist für eine Sparplan-Ausführung zu alt. Der Plan wird später erneut versucht.", 503);
  }
}

export async function searchAssets(type: AssetType, query: string): Promise<Asset[]> {
  const search = query.trim();
  if (search.length < 2 || search.length > 80 || /[\u0000-\u001f\u007f]/.test(search)) {
    throw new ApiError("Bitte mindestens zwei und höchstens 80 Zeichen suchen.", 400);
  }
  if (type !== "krypto") {
    return securitySearchResults(await providerJson("Twelve Data", "symbol_search", { symbol: search, outputsize: "120" }), type);
  }
  if (!coinList || Date.now() - coinList.fetchedAt >= COIN_LIST_CACHE_MS) {
    if (!coinListRequest) {
      coinListRequest = providerJson("CoinGecko", "coins/list", {}).finally(() => { coinListRequest = undefined; });
    }
    const data = await coinListRequest;
    if (!Array.isArray(data)) throw new ApiError("CoinGecko hat eine ungültige Investmentliste geliefert.", 502);
    coinList = { data, fetchedAt: Date.now() };
  }
  return coinSearchResults(coinList.data, search);
}
