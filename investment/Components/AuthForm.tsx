"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth/client";
import { getAuthErrorMessage } from "@/lib/auth/errors";

export default function AuthForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const isSignUp = mode === "sign-up";
  const router = useRouter();
  const { data: session, isPending: sessionPending, error: sessionError } = authClient.useSession();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") || "").trim();
    const password = String(form.get("password") || "");
    const name = String(form.get("name") || "").trim();

    setError(null);
    setMessage(null);
    if (!email || !password || (isSignUp && !name)) {
      setError("Bitte alle Felder ausfuellen.");
      return;
    }

    setPending(true);
    try {
      const result = isSignUp
        ? await authClient.signUp.email({ email, password, name })
        : await authClient.signIn.email({ email, password });

      if (result.error) {
        setError(result.error.message || "Anmeldung fehlgeschlagen.");
        return;
      }

      const current = await authClient.getSession();
      if (current.error) {
        setError(current.error.message || "Sitzung konnte nicht geladen werden.");
        return;
      }
      if (!current.data?.user) {
        setMessage("Keine aktive Sitzung. Bitte melde dich an und pruefe gegebenenfalls deine E-Mails zur Kontobestaetigung.");
        return;
      }

      router.replace("/");
      router.refresh();
    } catch (error) {
      console.error("Neon Auth submission failed:", error);
      setError(getAuthErrorMessage(error));
    } finally {
      setPending(false);
    }
  }

  const inputClass = "w-full rounded-xl border border-zinc-300 bg-transparent px-4 py-3 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 dark:border-zinc-700";

  return (
    <main className="flex flex-1 items-center justify-center bg-zinc-50 px-4 py-16 dark:bg-zinc-950">
      <section className="w-full max-w-md rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-10 dark:border-zinc-800 dark:bg-black">
        <h1 className="text-2xl font-semibold tracking-tight">
          {isSignUp ? "Konto erstellen" : "Willkommen zurueck"}
        </h1>
        <p className="mt-2 text-sm text-zinc-500">
          {isSignUp ? "Registriere dich fuer Investment." : "Melde dich bei deinem Investment-Konto an."}
        </p>
        {sessionPending ? (
          <p role="status" className="mt-8">Anmeldestatus wird geladen...</p>
        ) : session?.user ? (
          <div className="mt-8">
            <p>Du bist bereits als {session.user.email} angemeldet.</p>
            <Link href="/" className="mt-4 inline-block font-medium text-emerald-700 underline">Zur Startseite</Link>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-8 space-y-5">
            {sessionError && <p role="alert" className="text-sm text-red-600">Anmeldestatus konnte nicht geladen werden. Versuche dich erneut anzumelden.</p>}
            {isSignUp && (
              <div className="space-y-2">
                <label htmlFor="name" className="block text-sm font-medium">Name</label>
                <input id="name" name="name" autoComplete="name" required maxLength={100} className={inputClass} disabled={pending} />
              </div>
            )}
            <div className="space-y-2">
              <label htmlFor="email" className="block text-sm font-medium">E-Mail</label>
              <input id="email" name="email" type="email" autoComplete="email" required maxLength={254} className={inputClass} disabled={pending} />
            </div>
            <div className="space-y-2">
              <label htmlFor="password" className="block text-sm font-medium">Passwort</label>
              <input id="password" name="password" type="password" autoComplete={isSignUp ? "new-password" : "current-password"} minLength={isSignUp ? 8 : undefined} maxLength={128} required className={inputClass} disabled={pending} aria-describedby={isSignUp ? "password-hint" : undefined} />
              {isSignUp && <p id="password-hint" className="text-xs text-zinc-500">Mindestens 8 Zeichen.</p>}
            </div>
            {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
            {message && <p role="status" className="text-sm text-emerald-700">{message}</p>}
            <button type="submit" disabled={pending} className="w-full cursor-pointer rounded-xl bg-emerald-700 px-4 py-3 font-medium text-white hover:bg-emerald-800 disabled:cursor-wait disabled:opacity-50">
              {pending ? "Bitte warten..." : isSignUp ? "Registrieren" : "Einloggen"}
            </button>
            <p className="text-center text-sm text-zinc-500">
              {isSignUp ? "Schon ein Konto? " : "Noch kein Konto? "}
              <Link href={isSignUp ? "/auth/sign-in" : "/auth/sign-up"} className="font-medium text-emerald-700 underline underline-offset-4">
                {isSignUp ? "Einloggen" : "Registrieren"}
              </Link>
            </p>
          </form>
        )}
      </section>
    </main>
  );
}
