import { createHash } from "node:crypto";
import { isRecord, parseAsset } from "./investment-validation";
import type { AssetType, PurchasePayload } from "./investments";
import { Decimal } from "./money";

export const GENESIS_HASH = "0".repeat(64);

export type StoredBlock = {
  index: number;
  previousHash: string;
  hash: string;
  payload: string;
  createdAt: Date;
  savingsPlanId: string | null;
  scheduledFor: Date | null;
};

export function blockHash(userId: string, index: number, previousHash: string, payload: string) {
  return createHash("sha256")
    .update(JSON.stringify(["investment-ledger-v1", userId, index, previousHash, payload]))
    .digest("hex");
}

export function readPurchasePayload(raw: string): PurchasePayload | null {
  try {
    const value: unknown = JSON.parse(raw);
    if (
      !isRecord(value) ||
      value.version !== 1 ||
      value.event !== "purchase" ||
      typeof value.occurredAt !== "string" ||
      typeof value.quantity !== "string" ||
      typeof value.unitPriceEur !== "string" ||
      typeof value.totalEur !== "string" ||
      (value.source !== "manual" && value.source !== "savings") ||
      (value.savingsPlanId !== null && typeof value.savingsPlanId !== "string") ||
      (value.scheduledFor !== null && typeof value.scheduledFor !== "string")
    ) return null;

    return {
      version: 1,
      event: "purchase",
      occurredAt: value.occurredAt,
      asset: parseAsset(value.asset),
      quantity: value.quantity,
      unitPriceEur: value.unitPriceEur,
      totalEur: value.totalEur,
      source: value.source,
      savingsPlanId: value.savingsPlanId,
      scheduledFor: value.scheduledFor,
    };
  } catch {
    return null;
  }
}

export function verifyBlockchain(
  userId: string,
  blocks: StoredBlock[],
  head: { chainLength: number; chainHead: string },
) {
  let previousHash = GENESIS_HASH;
  const parsed: Array<{ index: number; hash: string; previousHash: string; payload: PurchasePayload }> = [];
  for (const [offset, block] of blocks.entries()) {
    const payload = readPurchasePayload(block.payload);
    const scheduledFor = block.scheduledFor?.toISOString().slice(0, 10) ?? null;
    if (
      block.index !== offset + 1 ||
      block.previousHash !== previousHash ||
      block.hash !== blockHash(userId, block.index, block.previousHash, block.payload) ||
      !payload ||
      payload.occurredAt !== block.createdAt.toISOString() ||
      payload.savingsPlanId !== block.savingsPlanId ||
      payload.scheduledFor !== scheduledFor ||
      (payload.source === "manual" && (payload.savingsPlanId !== null || payload.scheduledFor !== null)) ||
      (payload.source === "savings" && (!payload.savingsPlanId || !payload.scheduledFor))
    ) {
      return { valid: false, error: "Die Transaktionskette ist beschädigt oder unvollständig.", blocks: [] };
    }
    parsed.push({ index: block.index, hash: block.hash, previousHash: block.previousHash, payload });
    previousHash = block.hash;
  }
  if (head.chainLength !== blocks.length || head.chainHead !== previousHash) {
    return { valid: false, error: "Der gespeicherte Kettenstand stimmt nicht mit den Transaktionen überein.", blocks: [] };
  }
  return { valid: true, error: null, blocks: parsed };
}

export function verifyHoldings(
  positions: Array<{
    assetType: AssetType;
    symbol: string;
    exchange: string;
    quantity: { toString(): string };
    costBasisEur: { toString(): string };
  }>,
  blocks: Array<{ payload: PurchasePayload }>,
) {
  const expected = new Map<string, { quantity: InstanceType<typeof Decimal>; cost: InstanceType<typeof Decimal> }>();
  try {
    for (const { payload } of blocks) {
      const quantity = new Decimal(payload.quantity);
      const price = new Decimal(payload.unitPriceEur);
      const total = new Decimal(payload.totalEur);
      if (
        !quantity.isFinite() || !price.isFinite() || !total.isFinite() ||
        quantity.lte(0) || price.lte(0) || total.lte(0) ||
        !quantity.mul(price).toDecimalPlaces(30).eq(total)
      ) return false;
      const key = JSON.stringify([payload.asset.type, payload.asset.symbol, payload.asset.exchange]);
      const previous = expected.get(key) ?? { quantity: new Decimal(0), cost: new Decimal(0) };
      expected.set(key, { quantity: previous.quantity.plus(quantity), cost: previous.cost.plus(total) });
    }

    if (expected.size !== positions.length) return false;
    for (const position of positions) {
      const key = JSON.stringify([position.assetType, position.symbol, position.exchange]);
      const value = expected.get(key);
      if (
        !value ||
        !value.quantity.eq(position.quantity.toString()) ||
        !value.cost.eq(position.costBasisEur.toString())
      ) return false;
    }
    return true;
  } catch {
    return false;
  }
}
