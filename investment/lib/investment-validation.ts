import { ApiError } from "./api-error";
import { assetTypes, type Asset, type AssetType } from "./investments";

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown, label: string, maximum: number) {
  if (typeof value !== "string") throw new ApiError(`${label} fehlt.`, 400);
  const result = value.trim();
  if (!result || result.length > maximum || /[\u0000-\u001f\u007f]/.test(result)) {
    throw new ApiError(`${label} ist ungültig.`, 400);
  }
  return result;
}

export function assetType(value: unknown): AssetType {
  const found = assetTypes.find(type => type === value);
  if (!found) {
    throw new ApiError("Bitte Krypto, Aktie oder ETF auswählen.", 400);
  }
  return found;
}

export function parseAsset(value: unknown): Asset {
  if (!isRecord(value)) throw new ApiError("Bitte ein Investment auswählen.", 400);
  const type = assetType(value.type);
  const symbol = text(value.symbol, "Symbol", 160);
  const ticker = text(value.ticker, "Kürzel", 80);
  const name = text(value.name, "Name", 240);
  const exchange = typeof value.exchange === "string" ? value.exchange.trim().toUpperCase() : "";

  if (type === "krypto" && exchange !== "") {
    throw new ApiError("Für Krypto darf keine Börse angegeben werden.", 400);
  }
  if (type !== "krypto" && !/^[A-Z0-9]{4}$/.test(exchange)) {
    throw new ApiError("Bitte ein Investment mit einer eindeutigen Börse auswählen.", 400);
  }

  return { type, symbol: type === "krypto" ? symbol.toLowerCase() : symbol, exchange, ticker, name };
}

export function requiredId(value: unknown) {
  return text(value, "Sparplan-ID", 100);
}
