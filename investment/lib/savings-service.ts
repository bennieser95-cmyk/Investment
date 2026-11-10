import "server-only";
import { ApiError } from "./api-error";
import { requireCronConfiguration } from "./cron-auth";
import { isRecord, parseAsset, requiredId } from "./investment-validation";
import type { Asset, QuoteView, SavingsPlanView } from "./investments";
import { getQuote, requireUsableExecutionQuote } from "./market-data";
import { Decimal, positiveDecimal, savingsQuantity } from "./money";
import { getOrCreatePortfolio } from "./portfolio";
import { appendPurchase, positionAsset, readLockedPortfolio } from "./portfolio-service";
import { getPrisma } from "./prisma";
import { dateString, nextDateAfterPause, nextMonthlyDate, parseDate, utcDay } from "./savings-dates";
import type { Prisma, SavingsPlan } from "../generated/prisma/client";

function planView(plan: SavingsPlan): SavingsPlanView {
  return {
    id: plan.id,
    asset: positionAsset(plan),
    monthlyAmountEur: new Decimal(plan.monthlyAmountEur.toString()).toFixed(),
    nextRunDate: dateString(plan.nextRunDate),
    isActive: plan.isActive,
    lastExecutedAt: plan.lastExecutedAt?.toISOString() ?? null,
    lastError: plan.lastError,
  };
}

export async function getSavingsPlans(userId: string) {
  await getOrCreatePortfolio(userId);
  const plans = await getPrisma().savingsPlan.findMany({ where: { userId }, orderBy: { createdAt: "desc" } });
  return plans.map(planView);
}

export async function createSavingsPlan(userId: string, input: unknown, now = new Date()) {
  requireCronConfiguration(process.env.CRON_SECRET);
  if (!isRecord(input)) throw new ApiError("Der Sparplan ist unvollständig.", 400);
  const asset = parseAsset(input.asset);
  const amount = positiveDecimal(input.monthlyAmountEur, "Monatliche Sparrate", 18, 2);
  const firstRun = parseDate(input.firstRunDate);
  if (firstRun < utcDay(now)) throw new ApiError("Das erste Ausführungsdatum darf nicht in der Vergangenheit liegen.", 400);
  await getOrCreatePortfolio(userId);
  const plan = await getPrisma().$transaction(async transaction => {
    const state = await readLockedPortfolio(transaction, userId);
    if (!state.chain.valid) throw new ApiError("Die Transaktionskette ist beschädigt. Neue Sparpläne sind bis zur Prüfung gesperrt.", 409);
    return transaction.savingsPlan.create({
      data: {
        userId, assetType: asset.type, symbol: asset.symbol, exchange: asset.exchange,
        ticker: asset.ticker, name: asset.name, monthlyAmountEur: amount.toFixed(),
        dayOfMonth: firstRun.getUTCDate(), nextRunDate: firstRun,
      },
    });
  });
  return planView(plan);
}

export async function changeSavingsPlan(userId: string, input: unknown, now = new Date()) {
  if (!isRecord(input) || typeof input.isActive !== "boolean") {
    throw new ApiError("Der Sparplanstatus ist ungültig.", 400);
  }
  const id = requiredId(input.id);
  const isActive = input.isActive;
  if (isActive) requireCronConfiguration(process.env.CRON_SECRET);
  await getOrCreatePortfolio(userId);
  const plan = await getPrisma().$transaction(async transaction => {
    const state = await readLockedPortfolio(transaction, userId);
    const current = await transaction.savingsPlan.findFirst({ where: { id, userId } });
    if (!current) throw new ApiError("Der Sparplan wurde nicht gefunden.", 404);
    if (current.isActive === isActive) return current;
    if (isActive && !state.chain.valid) {
      throw new ApiError("Die Transaktionskette ist beschädigt. Der Sparplan kann nicht aktiviert werden.", 409);
    }
    return transaction.savingsPlan.update({
      where: { id },
      data: {
        isActive,
        nextRunDate: isActive ? nextDateAfterPause(current.nextRunDate, current.dayOfMonth, now) : current.nextRunDate,
        lastError: isActive ? null : current.lastError,
        lastAttemptAt: isActive ? null : current.lastAttemptAt,
      },
    });
  });
  return planView(plan);
}

export async function executeSavingsPlanTransaction(
  transaction: Prisma.TransactionClient,
  userId: string,
  planId: string,
  quotedAsset: Asset,
  quote: QuoteView,
  now: Date,
) {
  const state = await readLockedPortfolio(transaction, userId);
  const plan = await transaction.savingsPlan.findFirst({ where: { id: planId, userId } });
  if (!plan || !plan.isActive || plan.nextRunDate > utcDay(now)) return false;
  const asset = positionAsset(plan);
  if (asset.type !== quotedAsset.type || asset.symbol !== quotedAsset.symbol || asset.exchange !== quotedAsset.exchange) {
    throw new ApiError("Das Investment des Sparplans hat sich während der Kursabfrage geändert.", 409);
  }
  requireUsableExecutionQuote(asset, quote, now);
  const price = new Decimal(quote.priceEur);
  const quantity = savingsQuantity(new Decimal(plan.monthlyAmountEur.toString()), price);
  await appendPurchase(transaction, userId, state, {
    asset, quantity, unitPriceEur: price, occurredAt: now, source: "savings",
    savingsPlanId: plan.id, scheduledFor: plan.nextRunDate,
  });
  await transaction.savingsPlan.update({
    where: { id: plan.id },
    data: {
      nextRunDate: nextMonthlyDate(plan.nextRunDate, plan.dayOfMonth),
      lastAttemptAt: now,
      lastExecutedAt: now,
      lastError: null,
    },
  });
  return true;
}

async function executeOnePlan(userId: string, planId: string, quotedAsset: Asset, quote: QuoteView, now: Date) {
  return getPrisma().$transaction(transaction =>
    executeSavingsPlanTransaction(transaction, userId, planId, quotedAsset, quote, now),
  );
}

export async function runDueSavingsPlans(now = new Date()) {
  const prisma = getPrisma();
  const today = utcDay(now);
  const plans = await prisma.savingsPlan.findMany({
    where: { isActive: true, nextRunDate: { lte: today } },
    orderBy: [{ lastAttemptAt: { sort: "asc", nulls: "first" } }, { nextRunDate: "asc" }, { id: "asc" }],
    take: 50,
  });
  let executed = 0;
  let failed = 0;
  for (const plan of plans) {
    try {
      const asset = positionAsset(plan);
      const quote = await getQuote(asset, false);
      requireUsableExecutionQuote(asset, quote, now);
      for (let count = 0; count < 24; count++) {
        if (!await executeOnePlan(plan.userId, plan.id, asset, quote, now)) break;
        executed++;
      }
    } catch (error) {
      const message = error instanceof ApiError
        ? error.message
        : "Der Sparplan konnte wegen eines internen Fehlers nicht ausgeführt werden.";
      console.error("Savings plan execution failed:", error);
      await prisma.savingsPlan.updateMany({
        where: { id: plan.id, userId: plan.userId, isActive: true, nextRunDate: { lte: today } },
        data: { lastAttemptAt: now, lastError: message.slice(0, 300) },
      });
      failed++;
    }
  }
  const remaining = await prisma.savingsPlan.count({ where: { isActive: true, nextRunDate: { lte: today } } });
  return { executed, failed, remaining };
}
