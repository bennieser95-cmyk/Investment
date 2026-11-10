CREATE TYPE public."AssetType" AS ENUM ('krypto', 'aktie', 'etf');

ALTER TABLE public."Portfolio"
    ADD COLUMN "chainLength" INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN "chainHead" CHAR(64) NOT NULL DEFAULT '0000000000000000000000000000000000000000000000000000000000000000',
    ADD CONSTRAINT "Portfolio_chainLength_check" CHECK ("chainLength" >= 0);

CREATE TABLE public."Position" (
    "id" TEXT NOT NULL,
    "userId" UUID NOT NULL,
    "assetType" public."AssetType" NOT NULL,
    "symbol" VARCHAR(160) NOT NULL,
    "exchange" VARCHAR(16) NOT NULL DEFAULT '',
    "ticker" VARCHAR(80) NOT NULL,
    "name" VARCHAR(240) NOT NULL,
    "quantity" DECIMAL(60,24) NOT NULL,
    "costBasisEur" DECIMAL(60,30) NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Position_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Position_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."Portfolio"("userId") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Position_values_check" CHECK ("quantity" > 0 AND "costBasisEur" > 0)
);

CREATE UNIQUE INDEX "Position_userId_assetType_symbol_exchange_key"
    ON public."Position"("userId", "assetType", "symbol", "exchange");

CREATE TABLE public."SavingsPlan" (
    "id" TEXT NOT NULL,
    "userId" UUID NOT NULL,
    "assetType" public."AssetType" NOT NULL,
    "symbol" VARCHAR(160) NOT NULL,
    "exchange" VARCHAR(16) NOT NULL DEFAULT '',
    "ticker" VARCHAR(80) NOT NULL,
    "name" VARCHAR(240) NOT NULL,
    "monthlyAmountEur" DECIMAL(20,2) NOT NULL,
    "dayOfMonth" INTEGER NOT NULL,
    "nextRunDate" DATE NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastAttemptAt" TIMESTAMPTZ(6),
    "lastExecutedAt" TIMESTAMPTZ(6),
    "lastError" VARCHAR(300),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SavingsPlan_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "SavingsPlan_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."Portfolio"("userId") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SavingsPlan_values_check" CHECK ("monthlyAmountEur" > 0 AND "dayOfMonth" BETWEEN 1 AND 31)
);

CREATE INDEX "SavingsPlan_isActive_nextRunDate_idx" ON public."SavingsPlan"("isActive", "nextRunDate");

CREATE TABLE public."PortfolioBlock" (
    "id" TEXT NOT NULL,
    "userId" UUID NOT NULL,
    "index" INTEGER NOT NULL,
    "previousHash" CHAR(64) NOT NULL,
    "hash" CHAR(64) NOT NULL,
    "payload" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL,
    "savingsPlanId" TEXT,
    "scheduledFor" DATE,
    CONSTRAINT "PortfolioBlock_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "PortfolioBlock_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."Portfolio"("userId") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PortfolioBlock_index_check" CHECK ("index" > 0),
    CONSTRAINT "PortfolioBlock_schedule_check" CHECK (("savingsPlanId" IS NULL) = ("scheduledFor" IS NULL))
);

CREATE UNIQUE INDEX "PortfolioBlock_userId_index_key" ON public."PortfolioBlock"("userId", "index");
CREATE UNIQUE INDEX "PortfolioBlock_savingsPlanId_scheduledFor_key" ON public."PortfolioBlock"("savingsPlanId", "scheduledFor");

CREATE TABLE public."QuoteCache" (
    "assetType" public."AssetType" NOT NULL,
    "symbol" VARCHAR(160) NOT NULL,
    "exchange" VARCHAR(16) NOT NULL DEFAULT '',
    "priceEur" DECIMAL(60,30) NOT NULL,
    "asOf" TIMESTAMPTZ(6) NOT NULL,
    "fetchedAt" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "QuoteCache_pkey" PRIMARY KEY ("assetType", "symbol", "exchange"),
    CONSTRAINT "QuoteCache_price_check" CHECK ("priceEur" > 0)
);

CREATE TABLE public."ExchangeRateCache" (
    "currency" CHAR(3) NOT NULL,
    "rateToEur" DECIMAL(60,30) NOT NULL,
    "asOf" TIMESTAMPTZ(6) NOT NULL,
    "fetchedAt" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "ExchangeRateCache_pkey" PRIMARY KEY ("currency"),
    CONSTRAINT "ExchangeRateCache_rate_check" CHECK ("rateToEur" > 0)
);
