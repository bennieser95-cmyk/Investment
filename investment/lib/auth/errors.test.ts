import assert from "node:assert/strict";
import { test } from "node:test";
import { AuthApiError, AuthError } from "@neondatabase/auth/next";
import { getAuthErrorMessage } from "./errors";

test("invalid credentials are not reported as a connection failure", () => {
  const error = new AuthApiError("Invalid email or password", 401, "invalid_credentials");
  assert.equal(getAuthErrorMessage(error), "E-Mail oder Passwort ist falsch.");
});

test("invalid email addresses get a clear email-specific message", () => {
  for (const code of ["invalid_email", "email_invalid", "INVALID_EMAIL_ADDRESS"]) {
    const error = new AuthApiError("Invalid email", 400, code);
    assert.equal(
      getAuthErrorMessage(error),
      "Ungültige E-Mail-Adresse. Bitte gib eine gültige E-Mail-Adresse an.",
    );
  }
});

test("existing accounts and unconfirmed emails have actionable messages", () => {
  assert.match(
    getAuthErrorMessage(new AuthApiError("User exists", 422, "user_already_exists")),
    /bereits/,
  );
  assert.match(
    getAuthErrorMessage(new AuthApiError("Email not confirmed", 403, "email_not_confirmed")),
    /bestaetige/,
  );
});

test("Better Auth email verification failures have an actionable message", () => {
  for (const code of ["EMAIL_NOT_VERIFIED", "email_not_verified"]) {
    assert.match(
      getAuthErrorMessage(new AuthApiError("Email not verified", 403, code)),
      /bestaetige/,
    );
  }
});

test("other Neon errors retain the actual service error", () => {
  assert.equal(
    getAuthErrorMessage(new AuthError("Auth service unavailable", 503)),
    "Auth service unavailable",
  );
});

test("fetch failures explain that the local server may be stopped", () => {
  assert.match(getAuthErrorMessage(new TypeError("Failed to fetch")), /Server nicht erreichbar/);
});

test("unexpected errors do not expose internal details", () => {
  assert.equal(
    getAuthErrorMessage(new Error("private implementation details")),
    "Authentifizierung fehlgeschlagen. Bitte erneut versuchen.",
  );
});
