"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth/client";
import { getAuthErrorMessage } from "@/lib/auth/errors";

export default function VerifyEmailForm() {
  const router = useRouter();
  const { data: session, refetch } = authClient.useSession();
  const [email, setEmail] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const address = (email ?? session?.user.email ?? "").trim();

  async function requestCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setMessage(null);
    try {
      const result = await authClient.emailOtp.sendVerificationOtp({
        email: address,
        type: "email-verification",
      });
      if (result.error) {
        setError(getAuthErrorMessage(result.error));
        return;
      }
      setMessage("Falls eine Bestätigung für dieses Konto möglich ist, wurde ein Code versendet. Prüfe auch deinen Spam-Ordner.");
    } catch (error) {
      console.error("Neon Auth verification code request failed:", error);
      setError(getAuthErrorMessage(error));
    } finally {
      setPending(false);
    }
  }

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setMessage(null);
    try {
      const result = await authClient.emailOtp.verifyEmail({ email: address, otp: otp.trim() });
      if (result.error) {
        setError(getAuthErrorMessage(result.error));
        return;
      }
      const current = await authClient.getSession();
      if (current.error) {
        setError(getAuthErrorMessage(current.error));
        return;
      }
      await refetch();
      if (current.data?.user.emailVerified) {
        router.replace("/portfolio");
        router.refresh();
      } else {
        setMessage("Deine E-Mail-Adresse ist bestätigt. Melde dich jetzt an.");
        setOtp("");
      }
    } catch (error) {
      console.error("Neon Auth email verification failed:", error);
      setError(getAuthErrorMessage(error));
    } finally {
      setPending(false);
    }
  }

  const inputClass = "w-full rounded-xl border border-slate-300 bg-white px-4 py-3";
  return (
    <main className="auth-page flex flex-1 items-center justify-center bg-sky-50 px-4 py-12">
      <section className="w-full max-w-lg rounded-3xl border border-sky-100 bg-white p-8 shadow-sm">
        <h1 className="text-3xl font-semibold">E-Mail bestätigen</h1>
        <p className="mt-4">Bestätige deine E-Mail-Adresse mit dem Code aus deiner E-Mail, um dein Portfolio zu öffnen. Der Code ist 15 Minuten gültig.</p>
        <form onSubmit={requestCode} className="mt-6 space-y-3">
          <label htmlFor="verification-email" className="block font-medium">E-Mail-Adresse</label>
          <input id="verification-email" type="email" autoComplete="email" required value={email ?? session?.user.email ?? ""} onChange={event => { setEmail(event.target.value); setOtp(""); }} disabled={pending} className={inputClass} />
          <button type="submit" disabled={pending} className="button button-dark w-full disabled:opacity-50">Code senden / erneut senden</button>
        </form>
        <form onSubmit={verify} className="mt-6 space-y-3">
          <label htmlFor="verification-code" className="block font-medium">Bestätigungscode</label>
          <input id="verification-code" type="text" inputMode="numeric" autoComplete="one-time-code" required value={otp} onChange={event => setOtp(event.target.value)} disabled={pending} className={inputClass} />
          <button type="submit" disabled={pending || !address} className="button button-dark w-full disabled:opacity-50">{pending ? "Bitte warten..." : "E-Mail bestätigen"}</button>
        </form>
        {error && <p role="alert" className="mt-4 text-red-700">{error}</p>}
        {message && <p role="status" className="mt-4">{message}</p>}
        <Link href="/auth/sign-in" className="mt-6 inline-block underline">Zur Anmeldung</Link>
      </section>
    </main>
  );
}
