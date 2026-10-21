import { pathToFileURL } from "node:url";
import { config } from "dotenv";

/** @param {Record<string, string | undefined>} environment */
export function validateProductionEnvironment(environment) {
  const errors = [];
  const databases = new Map();

  for (const key of ["DATABASE_URL", "DIRECT_URL"]) {
    const value = environment[key];
    if (!value) {
      if (key === "DATABASE_URL") errors.push("DATABASE_URL is required in Vercel Production.");
      continue;
    }
    try {
      const url = new URL(value);
      if (!["postgres:", "postgresql:"].includes(url.protocol) || !url.hostname.endsWith(".neon.tech")) {
        errors.push(`${key} must be a Neon Postgres connection string, not a localhost or placeholder URL.`);
      }
      if (!["require", "verify-ca", "verify-full"].includes(url.searchParams.get("sslmode") || "")) {
        errors.push(`${key} must enable TLS with sslmode=require or stronger.`);
      }
      databases.set(key, url);
    } catch {
      errors.push(`${key} is not a valid connection URL.`);
    }
  }

  const database = databases.get("DATABASE_URL");
  const direct = databases.get("DIRECT_URL");
  const endpoint = hostname => hostname.replace(/-pooler(?=\.)/, "");
  if (database && direct && (endpoint(database.hostname) !== endpoint(direct.hostname) || database.pathname !== direct.pathname)) {
    errors.push("DIRECT_URL must target the same Neon branch and database as DATABASE_URL. Remove DIRECT_URL if unused.");
  }

  try {
    const auth = new URL(environment.NEON_AUTH_BASE_URL || "");
    if (auth.protocol !== "https:" || !auth.hostname.includes(".neonauth.") || !auth.hostname.endsWith(".neon.tech") || !auth.pathname.endsWith("/auth")) {
      errors.push("NEON_AUTH_BASE_URL must be the HTTPS Neon Auth URL ending in /auth.");
    }
    if (database && (auth.hostname.split(".neonauth.")[0] !== endpoint(database.hostname).split(".")[0] || auth.pathname !== `${database.pathname}/auth`)) {
      errors.push("NEON_AUTH_BASE_URL and DATABASE_URL must target the same Neon branch and database.");
    }
  } catch {
    errors.push("NEON_AUTH_BASE_URL is required and must be a valid Neon Auth URL.");
  }

  const secret = environment.NEON_AUTH_COOKIE_SECRET;
  if (!secret || secret.length < 32 || /REPLACE_WITH|YOUR_SECRET/.test(secret)) {
    errors.push("NEON_AUTH_COOKIE_SECRET must be a random secret of at least 32 characters, not a template value.");
  }
  return errors;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  config({ path: [".env.local", ".env"], quiet: true });
  const errors = validateProductionEnvironment(process.env);
  if (errors.length) {
    console.error("Production environment validation failed:\n" + errors.map(error => `- ${error}`).join("\n"));
    process.exitCode = 1;
  } else {
    console.log("Production environment URLs, TLS and cookie secret configuration are valid.");
  }
}
