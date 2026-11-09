import { timingSafeEqual } from "node:crypto";
import { ApiError } from "./api-error";

export function requireCronConfiguration(secret: string | undefined) {
  if (!secret || secret.length < 16 || !/^[A-Za-z0-9_-]+$/.test(secret) || /REPLACE_WITH|YOUR_SECRET/.test(secret)) {
    throw new ApiError("CRON_SECRET muss auf dem Server als zufälliger Schlüssel mit mindestens 16 Zeichen eingerichtet sein.", 503);
  }
}

export function requireCronSecret(header: string | null, secret: string | undefined) {
  requireCronConfiguration(secret);
  const received = Buffer.from(header ?? "", "utf8");
  const expected = Buffer.from(`Bearer ${secret}`, "utf8");
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) {
    throw new ApiError("Nicht autorisierter Cron-Aufruf.", 401);
  }
}
