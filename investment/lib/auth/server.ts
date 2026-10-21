import "server-only";
import { createNeonAuth } from "@neondatabase/auth/next/server";

let auth: ReturnType<typeof createNeonAuth> | undefined;

export function getAuth() {
  if (auth) return auth;
  const baseUrl = process.env.NEON_AUTH_BASE_URL;
  const secret = process.env.NEON_AUTH_COOKIE_SECRET;

  if (!baseUrl || !secret || secret.length < 32) {
    throw new Error(
      "Configure NEON_AUTH_BASE_URL and NEON_AUTH_COOKIE_SECRET (at least 32 characters).",
    );
  }

  auth = createNeonAuth({
    baseUrl,
    cookies: { secret },
  });
  return auth;
}
