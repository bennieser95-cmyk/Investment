import "server-only";
import { ApiError } from "./api-error";
import { blockHash, verifyBlockchain, verifyHoldings } from "./blockchain";
import { isRecord, parseAsset } from "./investment-validation";
import type { Asset, PortfolioViewData, PurchasePayload } from "./investments";
import { getQuote } from "./market-data";
import { Decimal, positiveDecimal, purchaseTotal } from "./money";
import { getOrCreatePortfolio } from "./portfolio";
import { getPrisma } from "./prisma";
import { dateString } from "./savings-dates";
import type { Prisma } from "../generated/prisma/client";

type Transaction = Prisma.TransactionClient;
type Money = InstanceType<typeof Decimal>;

export function positionAsset(position: {
  assetType: Asset["type"];
  symbol: string;
  exchange: string;
  ticker: string;
  name: string;
}): Asset {
  return {
    type: position.assetType,
    symbol: position.symbol,
    exchange: position.exchange,
    ticker: position.ticker,
    name: position.name,
  };
}

export async function lockPortfolio(transaction: Transaction, userId: string) {
  const rows = await transaction.$queryRaw<Array<{ userId: string }>>`
    SELECT "userId" FROM public."Portfolio" WHERE "userId" = ${userId}::uuid FOR UPDATE
  `;
  if (rows.length !== 1) throw new ApiError("Das persönliche Portfolio wurde nicht gefunden.", 404);
}

export async function readLockedPortfolio(transaction: Transaction, userId: string) {
  await lockPortfolio(transaction, userId);
  const [portfolio, positions, blocks] = await Promise.all([
    transaction.portfolio.findUniqueOrThrow({ where: { userId }, select: { chainLength: true, chainHead: true } }),
    transaction.position.findMany({ where: { userId }, orderBy: { createdAt: "asc" } }),
    transaction.portfolioBlock.findMany({ where: { userId }, orderBy: { index: "asc" } }),
  ]);
  const chain = verifyBlockchain(userId, blocks, portfolio);
  if (chain.valid && !verifyHoldings(positions, chain.blocks)) {
    return {
      portfolio, positions,
      chain: { valid: false, error: "Die Positionen stimmen nicht mit der Transaktionskette überein.", blocks: [] },
    };
  }
  return { portfolio, positions, chain };
}

type LockedPortfolio = Awaited<ReturnType<typeof readLockedPortfolio>>;

export async function appendPurchase(
  transaction: Transaction,
  userId: string,
  state: LockedPortfolio,
  purchase: {
    asset: Asset;
    quantity: Money;
    unitPriceEur: Money;
    occurredAt: Date;
    source: "manual" | "savings";
    savingsPlanId?: string;
    scheduledFor?: Date;
  },
) {
  if (!state.chain.valid) {
    throw new ApiError("Die Transaktionskette ist beschädigt. Neue Käufe sind bis zur Prüfung gesperrt.", 409);
  }
  if (state.portfolio.chainLength >= 2_147_483_647) {
    throw new ApiError("Die maximale Anzahl an Transaktionen ist erreicht.", 409);
  }
  if ((purchase.source === "savings") !== Boolean(purchase.savingsPlanId && purchase.scheduledFor)) {
    throw new ApiError("Die Sparplan-Transaktion ist unvollständig.", 400);
  }

  const total = purchaseTotal(purchase.quantity, purchase.unitPriceEur);
  const identity = {
    userId, assetType: purchase.asset.type, symbol: purchase.asset.symbol, exchange: purchase.asset.exchange,
  };
  const existing = state.positions.find(position =>
    position.assetType === identity.assetType && position.symbol === identity.symbol && position.exchange === identity.exchange,
  );
  const quantity = new Decimal(existing?.quantity.toString() ?? "0").plus(purchase.quantity);
  const cost = new Decimal(existing?.costBasisEur.toString() ?? "0").plus(total);
  if (quantity.gte(new Decimal(10).pow(36)) || cost.gte(new Decimal(10).pow(30))) {
    throw new ApiError("Die Position überschreitet den unterstützten Zahlenbereich.", 422);
  }

  const payload: PurchasePayload = {
    version: 1,
    event: "purchase",
    occurredAt: purchase.occurredAt.toISOString(),
    asset: purchase.asset,
    quantity: purchase.quantity.toFixed(),
    unitPriceEur: purchase.unitPriceEur.toFixed(),
    totalEur: total.toFixed(),
    source: purchase.source,
    savingsPlanId: purchase.savingsPlanId ?? null,
    scheduledFor: purchase.scheduledFor ? dateString(purchase.scheduledFor) : null,
  };
  const rawPayload = JSON.stringify(payload);
  const index = state.portfolio.chainLength + 1;
  const previousHash = state.portfolio.chainHead;
  const hash = blockHash(userId, index, previousHash, rawPayload);

  await transaction.position.upsert({
    where: { userId_assetType_symbol_exchange: identity },
    create: {
      ...identity, ticker: purchase.asset.ticker, name: purchase.asset.name,
      quantity: quantity.toFixed(), costBasisEur: cost.toFixed(),
    },
    update: {
      ticker: purchase.asset.ticker, name: purchase.asset.name,
      quantity: quantity.toFixed(), costBasisEur: cost.toFixed(),
    },
  });
  await transaction.portfolioBlock.create({
    data: {
      userId, index, previousHash, hash, payload: rawPayload, createdAt: purchase.occurredAt,
      savingsPlanId: purchase.savingsPlanId ?? null, scheduledFor: purchase.scheduledFor ?? null,
    },
  });
  await transaction.portfolio.update({
    where: { userId },
    data: { chainLength: index, chainHead: hash },
  });
}

export async function addManualPosition(userId: string, input: unknown) {
  if (!isRecord(input)) throw new ApiError("Die Position ist unvollständig.", 400);
  const asset = parseAsset(input.asset);
  const quantity = positiveDecimal(input.quantity, "Menge", 36, 24);
  const unitPriceEur = positiveDecimal(input.purchasePriceEur, "Kaufpreis", 30, 30);
  await getOrCreatePortfolio(userId);
  await getPrisma().$transaction(async transaction => {
    const state = await readLockedPortfolio(transaction, userId);
    await appendPurchase(transaction, userId, state, { asset, quantity, unitPriceEur, occurredAt: new Date(), source: "manual" });
  });
}

async function mapWithConcurrency<T, R>(values: T[], limit: number, fn: (value: T) => Promise<R>) {
  const result = new Array<R>(values.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, values.length) }, async () => {
    for (;;) {
      const index = next++;
      if (index >= values.length) return;
      result[index] = await fn(values[index]);
    }
  });
  await Promise.all(workers);
  return result;
}

export async function getPortfolioData(userId: string): Promise<PortfolioViewData> {
  await getOrCreatePortfolio(userId);
  const state = await getPrisma().$transaction(transaction => readLockedPortfolio(transaction, userId));
  const positions = await mapWithConcurrency(state.positions, 5, async position => {
    const asset = positionAsset(position);
    const quantity = new Decimal(position.quantity.toString());
    const cost = new Decimal(position.costBasisEur.toString());
    let quote: Awaited<ReturnType<typeof getQuote>> | null = null;
    let quoteError: string | null = null;
    try {
      quote = await getQuote(asset);
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      console.error("Portfolio quote failed:", error.message);
      quoteError = error.message;
    }
    const value = quote ? quantity.mul(quote.priceEur) : null;
    return {
      id: position.id,
      asset,
      quantity: quantity.toFixed(),
      purchasePriceEur: cost.div(quantity).toDecimalPlaces(30).toFixed(),
      costBasisEur: cost.toFixed(),
      quote,
      quoteError,
      valueEur: value?.toFixed() ?? null,
      gainEur: value?.minus(cost).toFixed() ?? null,
    };
  });
  const invested = positions.reduce((sum, position) => sum.plus(position.costBasisEur), new Decimal(0));
  const hasAllQuotes = positions.every(position => position.valueEur !== null);
  const value = hasAllQuotes
    ? positions.reduce((sum, position) => sum.plus(position.valueEur ?? "0"), new Decimal(0))
    : null;
  return {
    positions,
    investedEur: invested.toFixed(),
    valueEur: value?.toFixed() ?? null,
    gainEur: value?.minus(invested).toFixed() ?? null,
    chain: {
      valid: state.chain.valid,
      error: state.chain.error,
      blockCount: state.portfolio.chainLength,
      blocks: state.chain.blocks.slice(-20).reverse(),
    },
  };
}
