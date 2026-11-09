import { useCallback, useEffect, useState } from "react";

export class InvestmentApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "InvestmentApiError";
  }
}

export async function investmentRequest<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, { ...init, cache: "no-store" });
  } catch (error) {
    if (init?.signal?.aborted) throw error;
    throw new InvestmentApiError("Die Verbindung zum Server ist fehlgeschlagen.", 0);
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new InvestmentApiError("Der Server hat eine ungültige Antwort geliefert.", response.status);
  }
  if (!response.ok) {
    const message = typeof data === "object" && data !== null && "error" in data && typeof data.error === "string"
      ? data.error
      : "Die Anfrage konnte nicht verarbeitet werden.";
    throw new InvestmentApiError(message, response.status);
  }
  return data as T;
}

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Ein unerwarteter Fehler ist aufgetreten.";
}

export function useInvestmentResource<T>(url: string, version = 0) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [refresh, setRefresh] = useState(0);
  const reload = useCallback(() => setRefresh(current => current + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    let running = false;
    async function load() {
      if (running) return;
      running = true;
      try {
        const result = await investmentRequest<T>(url, { signal: controller.signal });
        if (!controller.signal.aborted) {
          setData(result);
          setUpdatedAt(new Date());
          setError(null);
        }
      } catch (caught) {
        if (!controller.signal.aborted) setError(errorMessage(caught));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
        running = false;
      }
    }
    void load();
    const timer = setInterval(() => void load(), 60_000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [url, version, refresh]);

  return { data, error, loading, updatedAt, reload };
}

export function displayEuro(value: string | number) {
  const number = Number(value);
  if (number !== 0 && Math.abs(number) < 1e-18) {
    return `${number.toExponential(6).replace(".", ",")} €`;
  }
  const digits = number !== 0 && Math.abs(number) < 0.01
    ? Math.min(20, Math.max(2, Math.ceil(-Math.log10(Math.abs(number))) + 4))
    : 2;
  return new Intl.NumberFormat("de-DE", {
    style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: digits,
  }).format(number);
}

export function displayQuantity(value: string | number) {
  return new Intl.NumberFormat("de-DE", { maximumSignificantDigits: 12 }).format(Number(value));
}

export function displayDate(value: string) {
  return new Intl.DateTimeFormat("de-DE", { dateStyle: "medium", timeZone: "UTC" })
    .format(new Date(`${value}T00:00:00Z`));
}

export function displayTime(value: string | Date) {
  return new Intl.DateTimeFormat("de-DE", { dateStyle: "short", timeStyle: "short" })
    .format(new Date(value));
}
