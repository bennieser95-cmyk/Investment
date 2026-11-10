import { Prisma } from "../generated/prisma/client";
import { ApiError } from "./api-error";

export const Decimal = Prisma.Decimal.clone({ precision: 110 });

export function positiveDecimal(
  value: unknown,
  label: string,
  integerDigits: number,
  decimalPlaces: number,
) {
  if (typeof value !== "string" && typeof value !== "number") {
    throw new ApiError(`${label} muss eine gültige positive Zahl sein.`, 400);
  }
  const text = String(value).trim().replace(",", ".");
  if (!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(text)) {
    throw new ApiError(`${label} muss eine gültige positive Zahl sein.`, 400);
  }
  const result = new Decimal(text);
  if (
    !result.isFinite() ||
    result.lte(0) ||
    result.gte(new Decimal(10).pow(integerDigits)) ||
    result.decimalPlaces() > decimalPlaces
  ) {
    throw new ApiError(`${label} liegt außerhalb des unterstützten Zahlenbereichs.`, 400);
  }
  return result;
}

export function purchaseTotal(quantity: InstanceType<typeof Decimal>, price: InstanceType<typeof Decimal>) {
  const total = quantity.mul(price).toDecimalPlaces(30);
  if (total.lte(0) || total.gte(new Decimal(10).pow(30))) {
    throw new ApiError("Der Kaufwert liegt außerhalb des unterstützten Zahlenbereichs.", 400);
  }
  return total;
}

export function savingsQuantity(amount: InstanceType<typeof Decimal>, price: InstanceType<typeof Decimal>) {
  const quantity = amount.div(price).toDecimalPlaces(24, Decimal.ROUND_DOWN);
  if (quantity.lte(0) || quantity.gte(new Decimal(10).pow(36))) {
    throw new ApiError("Für diesen Betrag und Kurs kann keine unterstützte Anteilsmenge berechnet werden.", 422);
  }
  return quantity;
}

export function currencyUnit(currency: string) {
  if (currency === "GBp" || currency === "GBX") return { currency: "GBP", factor: "0.01" };
  if (currency === "ZAc") return { currency: "ZAR", factor: "0.01" };
  if (currency === "ILA") return { currency: "ILS", factor: "0.01" };
  if (!/^[A-Z]{3}$/.test(currency)) {
    throw new ApiError("Die Währung des Kursanbieters wird nicht unterstützt.", 502);
  }
  return { currency, factor: "1" };
}
