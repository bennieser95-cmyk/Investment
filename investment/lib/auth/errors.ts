import { isAuthError } from "@neondatabase/auth/next";

export function getAuthErrorMessage(error: unknown): string {
  if (isAuthError(error)) {
    switch (error.code?.toLowerCase()) {
      case "invalid_email":
      case "email_invalid":
      case "invalid_email_address":
      case "email_address_invalid":
        return "Ungültige E-Mail-Adresse. Bitte gib eine gültige E-Mail-Adresse an.";
      case "invalid_credentials":
        return "E-Mail oder Passwort ist falsch.";
      case "user_already_exists":
      case "email_exists":
        return "Dieses Konto existiert bereits. Bitte einloggen.";
      case "email_not_confirmed":
      case "email_not_verified":
        return "Bitte bestaetige zuerst deine E-Mail-Adresse.";
      default:
        return error.message || "Authentifizierung fehlgeschlagen. Bitte erneut versuchen.";
    }
  }

  if (error instanceof TypeError) {
    return "Server nicht erreichbar. Pruefe, ob die App laeuft, und versuche es erneut.";
  }

  return "Authentifizierung fehlgeschlagen. Bitte erneut versuchen.";
}
