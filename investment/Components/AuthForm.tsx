"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth/client";
import { getAuthErrorMessage } from "@/lib/auth/errors";
import { canAccessPortfolio } from "@/lib/auth/portfolio-access";

export default function AuthForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const isSignUp = mode === "sign-up";
  const router = useRouter();
  const { data: session, isPending: sessionPending, error: sessionError, refetch } = authClient.useSession();
  const [pending, setPending] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [sessionActionError, setSessionActionError] = useState<string | null>(null);

  async function switchAccount() {
    setSessionActionError(null);
    setSigningOut(true);
    try {
      const result = await authClient.signOut();
      if (result.error) {
        setSessionActionError(getAuthErrorMessage(result.error));
        return;
      }

      await refetch();
      router.refresh();
    } catch (error) {
      console.error("Neon Auth account switch failed:", error);
      setSessionActionError(getAuthErrorMessage(error));
    } finally {
      setSigningOut(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") || "").trim();
    const password = String(form.get("password") || "");
    const name = String(form.get("name") || "").trim();

    setError(null);
    setMessage(null);
    if (!email || !password || (isSignUp && !name)) {
      setError("Bitte alle Felder ausfüllen.");
      return;
    }

    setPending(true);
    try {
      const result = isSignUp
        ? await authClient.signUp.email({ email, password, name })
        : await authClient.signIn.email({ email, password });

      if (result.error) {
        if (["email_not_confirmed", "email_not_verified"].includes(result.error.code?.toLowerCase() || "")) {
          router.replace("/auth/verify-email");
          return;
        }
        setError(getAuthErrorMessage(result.error));
        return;
      }

      const current = await authClient.getSession();
      if (current.error) {
        setError(getAuthErrorMessage(current.error));
        return;
      }
      if (!current.data?.user) {
        if (isSignUp) {
          router.replace("/auth/verify-email");
          return;
        }
        setMessage("Keine aktive Sitzung. Bitte melde dich an und prüfe gegebenenfalls deine E-Mails zur Kontobestätigung.");
        return;
      }

      router.replace(canAccessPortfolio(current.data.user) ? "/portfolio" : "/auth/verify-email");
      router.refresh();
    } catch (error) {
      console.error("Neon Auth submission failed:", error);
      setError(getAuthErrorMessage(error));
    } finally {
      setPending(false);
    }
  }

  const inputClass = "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-[15px] text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-sky-500 focus:ring-4 focus:ring-sky-100 disabled:bg-slate-50";

  return (
    <main className="auth-page relative flex flex-1 items-center justify-center overflow-hidden bg-[#f4faff] px-4 py-10 text-slate-900 sm:px-6 sm:py-14">
      <div aria-hidden="true" className="pointer-events-none absolute -left-32 top-20 size-80 rounded-full bg-sky-200/40 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-32 bottom-0 size-96 rounded-full bg-blue-100/70 blur-3xl" />
      <section className="relative grid w-full max-w-5xl overflow-hidden rounded-[2rem] border border-sky-100 bg-white shadow-[0_28px_90px_-45px_rgba(30,64,110,0.3)] lg:grid-cols-[1.02fr_0.98fr]">
        <aside className="relative isolate flex min-h-[270px] flex-col justify-between overflow-hidden bg-gradient-to-br from-[#dff4ff] via-[#effaff] to-[#d8efff] p-7 sm:min-h-[320px] sm:p-10 lg:min-h-[620px] lg:p-12">
          <div aria-hidden="true" className="absolute -right-20 -top-24 -z-10 size-80 rounded-full bg-white/70 blur-2xl" />
          <div aria-hidden="true" className="absolute -bottom-28 -left-24 -z-10 size-80 rounded-full bg-sky-200/70 blur-3xl" />
          <Link href="/" className="inline-flex w-fit items-center gap-2 text-lg font-semibold tracking-tight text-slate-800">
            <span className="flex size-9 items-center justify-center rounded-xl bg-white/80 text-sky-700 shadow-sm" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" className="size-5">
                <path d="M4 17.5 9 12l3.5 3.5L20 7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M15.5 7H20v4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            Investment<span className="-ml-2 text-sky-600">.</span>
          </Link>

          <div className="mt-8 max-w-md lg:mt-0">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-800/70">Dein Geld. Deine Ziele.</p>
            <h2 className="mt-4 max-w-sm text-3xl font-medium leading-tight tracking-[-0.04em] text-slate-800 sm:text-4xl">
              Finanzen verstehen. Zukunft gestalten.
            </h2>
            <p className="mt-4 max-w-sm text-sm leading-6 text-slate-600 sm:text-base">
              Alles für deinen Vermögensaufbau an einem Ort – einfach, klar und immer im Blick.
            </p>
          </div>

          <div aria-hidden="true" className="mt-8 hidden rounded-2xl border border-white/80 bg-white/85 p-5 shadow-[0_18px_45px_-28px_rgba(30,64,110,0.4)] backdrop-blur sm:block lg:mt-10">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-slate-500">Dein Überblick</p>
                <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-800">€ 56.750,00</p>
                <p className="mt-1 text-xs font-medium text-emerald-700">+ 8,4 % in diesem Jahr</p>
              </div>
              <span className="rounded-full bg-sky-50 px-3 py-1.5 text-xs font-medium text-sky-800">Portfolio</span>
            </div>
            <svg viewBox="0 0 440 82" fill="none" className="mt-5 h-16 w-full">
              <path d="M2 65C30 62 31 44 58 48s34 20 59 8 29-27 54-20 29 25 55 12 34-31 58-24 28 22 52 6 33-19 48-15 30 7 54-9" stroke="#1684bd" strokeWidth="3" strokeLinecap="round" />
              <path d="M2 65C30 62 31 44 58 48s34 20 59 8 29-27 54-20 29 25 55 12 34-31 58-24 28 22 52 6 33-19 48-15 30 7 54-9V82H2V65Z" fill="url(#chart-fill)" />
              <defs>
                <linearGradient id="chart-fill" x1="220" y1="0" x2="220" y2="82" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#55b8e8" stopOpacity=".2" />
                  <stop offset="1" stopColor="#55b8e8" stopOpacity="0" />
                </linearGradient>
              </defs>
            </svg>
            <div className="mt-2 flex justify-between text-[10px] text-slate-400">
              <span>Jan</span><span>Mär</span><span>Mai</span><span>Jul</span><span>Sep</span><span>Heute</span>
            </div>
          </div>
        </aside>

        <div className="flex items-center justify-center p-7 sm:p-10 lg:p-12">
          <div className="w-full max-w-md">
            <div className="mb-8">
              <p className="text-sm font-medium text-sky-700">{isSignUp ? "Schön, dass du da bist" : "Willkommen zurück"}</p>
              <h1 className="mt-2 text-3xl font-semibold tracking-[-0.04em] text-slate-900">
                {isSignUp ? "Konto erstellen" : "Bei Investment anmelden"}
              </h1>
              <p className="mt-3 text-sm leading-6 text-slate-500">
                {isSignUp ? "Erstelle dein Konto und starte mit deinem Finanzüberblick." : "Melde dich an und behalte deine finanziellen Ziele im Blick."}
              </p>
            </div>

            {sessionPending ? (
              <p role="status" className="rounded-xl bg-sky-50 px-4 py-3 text-sm text-sky-900">Anmeldestatus wird geladen...</p>
            ) : session?.user ? (
              <div className="rounded-2xl border border-sky-100 bg-sky-50/70 p-5">
                <p className="text-sm leading-6 text-slate-700">Du bist bereits als <span className="font-medium text-slate-900">{session.user.email}</span> angemeldet.</p>
                <Link href={canAccessPortfolio(session.user) ? "/portfolio" : "/auth/verify-email"} className="mt-4 inline-flex font-medium text-sky-700 hover:text-sky-900">{canAccessPortfolio(session.user) ? "Zum Portfolio" : "E-Mail bestätigen"} <span aria-hidden="true" className="ml-1">→</span></Link>
                <button
                  type="button"
                  disabled={signingOut}
                  onClick={() => void switchAccount()}
                  className="mt-5 block w-full cursor-pointer rounded-xl border border-sky-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-sky-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 disabled:cursor-wait disabled:opacity-50"
                >
                  {signingOut ? "Wird abgemeldet..." : "Abmelden und anderes Konto verwenden"}
                </button>
                {sessionActionError && <p role="alert" className="mt-3 text-sm text-red-700">{sessionActionError}</p>}
              </div>
            ) : (
              <form onSubmit={submit} className="space-y-5">
                {sessionError && <p role="alert" className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">Anmeldestatus konnte nicht geladen werden. Versuche dich erneut anzumelden.</p>}
                {isSignUp && (
                  <div className="space-y-2">
                    <label htmlFor="name" className="block text-sm font-medium text-slate-700">Name</label>
                    <input id="name" name="name" autoComplete="name" required maxLength={100} className={inputClass} disabled={pending} placeholder="Dein Name" />
                  </div>
                )}
                <div className="space-y-2">
                  <label htmlFor="email" className="block text-sm font-medium text-slate-700">E-Mail-Adresse</label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete={isSignUp ? "email" : "username"}
                    autoCapitalize="none"
                    spellCheck={false}
                    inputMode="email"
                    required
                    maxLength={254}
                    className={inputClass}
                    disabled={pending}
                    placeholder="name@beispiel.de"
                    onInvalid={(event) => {
                      const input = event.currentTarget;
                      input.setCustomValidity(
                        input.validity.valueMissing
                          ? "Bitte gib deine E-Mail-Adresse ein."
                          : "Ungültige E-Mail-Adresse. Bitte gib eine gültige E-Mail-Adresse an.",
                      );
                    }}
                    onInput={(event) => event.currentTarget.setCustomValidity("")}
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="password" className="block text-sm font-medium text-slate-700">Passwort</label>
                  <input id="password" name="password" type="password" autoComplete={isSignUp ? "new-password" : "current-password"} minLength={isSignUp ? 8 : undefined} maxLength={128} required className={inputClass} disabled={pending} placeholder="Dein Passwort" aria-describedby={isSignUp ? "password-hint" : undefined} />
                  {isSignUp && <p id="password-hint" className="text-xs text-slate-500">Mindestens 8 Zeichen.</p>}
                </div>
                {error && <p role="alert" className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
                {message && <p role="status" className="rounded-xl border border-sky-100 bg-sky-50 px-4 py-3 text-sm text-sky-800">{message}</p>}
                <button type="submit" disabled={pending} className="w-full cursor-pointer rounded-xl bg-[#183b68] px-4 py-3.5 font-medium text-white shadow-sm transition hover:bg-[#102d52] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 disabled:cursor-wait disabled:opacity-50">
                  {pending ? "Bitte warten..." : isSignUp ? "Konto erstellen" : "Einloggen"}
                </button>
                <p className="pt-1 text-center text-sm text-slate-500">
                  {isSignUp ? "Schon ein Konto? " : "Noch kein Konto? "}
                  <Link href={isSignUp ? "/auth/sign-in" : "/auth/sign-up"} className="font-semibold text-sky-700 underline-offset-4 hover:text-sky-900 hover:underline">
                    {isSignUp ? "Jetzt anmelden" : "Kostenlos registrieren"}
                  </Link>
                </p>
              </form>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
