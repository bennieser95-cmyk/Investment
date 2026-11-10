import { ApiError } from "./api-error";

export function utcDay(date: Date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

export function dateString(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function parseDate(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new ApiError("Bitte ein gültiges Ausführungsdatum wählen.", 400);
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || dateString(date) !== value) {
    throw new ApiError("Bitte ein gültiges Ausführungsdatum wählen.", 400);
  }
  return date;
}

export function nextMonthlyDate(date: Date, dayOfMonth: number) {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(dayOfMonth, lastDay)));
}

export function nextDateAfterPause(nextRunDate: Date, dayOfMonth: number, now: Date) {
  const today = utcDay(now);
  if (nextRunDate > today) return nextRunDate;

  const year = today.getUTCFullYear();
  const month = today.getUTCMonth();
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const thisMonth = new Date(Date.UTC(year, month, Math.min(dayOfMonth, lastDay)));
  return thisMonth > today ? thisMonth : nextMonthlyDate(thisMonth, dayOfMonth);
}
