export const assetTypes = ["krypto", "aktie", "etf"] as const;
export type AssetType = (typeof assetTypes)[number];

export type Asset = {
  type: AssetType;
  symbol: string;
  exchange: string;
  ticker: string;
  name: string;
};

export type QuoteView = {
  priceEur: string;
  asOf: string;
  fetchedAt: string;
  warning: string | null;
};

export type PurchasePayload = {
  version: 1;
  event: "purchase";
  occurredAt: string;
  asset: Asset;
  quantity: string;
  unitPriceEur: string;
  totalEur: string;
  source: "manual" | "savings";
  savingsPlanId: string | null;
  scheduledFor: string | null;
};

export type PortfolioViewData = {
  positions: Array<{
    id: string;
    asset: Asset;
    quantity: string;
    purchasePriceEur: string;
    costBasisEur: string;
    quote: QuoteView | null;
    quoteError: string | null;
    valueEur: string | null;
    gainEur: string | null;
  }>;
  investedEur: string;
  valueEur: string | null;
  gainEur: string | null;
  chain: {
    valid: boolean;
    error: string | null;
    blockCount: number;
    blocks: Array<{
      index: number;
      hash: string;
      previousHash: string;
      payload: PurchasePayload;
    }>;
  };
};

export type SavingsPlanView = {
  id: string;
  asset: Asset;
  monthlyAmountEur: string;
  nextRunDate: string;
  isActive: boolean;
  lastExecutedAt: string | null;
  lastError: string | null;
};
