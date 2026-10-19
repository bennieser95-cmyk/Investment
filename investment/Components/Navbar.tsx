"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth/client";
import { getAuthErrorMessage } from "@/lib/auth/errors";

export default function Navbar() {
  const { data: session, isPending, error, refetch } = authClient.useSession();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const router = useRouter();

  async function signOut() {
    setSigningOut(true);
    setSignOutError(null);

    try {
      const result = await authClient.signOut();
      if (result.error) {
        setSignOutError(result.error.message || "Abmelden fehlgeschlagen.");
        return;
      }

      await refetch();
      router.refresh();
    } catch (error) {
      console.error("Neon Auth sign-out failed:", error);
      setSignOutError(getAuthErrorMessage(error));
    } finally {
      setSigningOut(false);
    }
  }

  const user = session?.user;
  const name = user?.name || user?.email || "Profil";

  return (
    <header className="sticky top-0 z-20 border-b border-zinc-200 bg-white/95 dark:border-zinc-800 dark:bg-black/95">
      <nav
        aria-label="Hauptnavigation"
        className="mx-auto flex min-h-20 max-w-7xl items-center justify-between gap-4 px-4 sm:px-8"
      >
        <Link href="/" className="text-lg font-semibold tracking-tight">
          Investment<span className="text-emerald-600">.</span>
        </Link>

        <div className="ml-auto flex items-center gap-2 text-sm">
          {isPending ? (
            <span role="status" className="text-zinc-500">Profil wird geladen...</span>
          ) : error ? (
            <div role="alert" className="text-right">
              <p className="text-red-600">Anmeldestatus nicht verfuegbar.</p>
              <button
                onClick={() => void refetch()}
                className="cursor-pointer underline underline-offset-4"
              >
                Erneut versuchen
              </button>
            </div>
          ) : user ? (
            <details className="relative">
              <summary className="flex cursor-pointer list-none items-center gap-3 rounded-full border border-zinc-200 p-1.5 pr-4 dark:border-zinc-700">
                <span className="flex size-9 items-center justify-center rounded-full bg-emerald-100 font-semibold text-emerald-900" aria-hidden="true">
                  {name.slice(0, 1).toUpperCase()}
                </span>
                <span className="max-w-32 truncate">{name}</span>
                <span className="sr-only">Profil oeffnen</span>
              </summary>
              <div className="absolute right-0 mt-3 w-72 max-w-[calc(100vw-2rem)] rounded-2xl border border-zinc-200 bg-white p-5 shadow-xl dark:border-zinc-700 dark:bg-zinc-950">
                <p className="font-semibold break-words">{user.name || "Mein Profil"}</p>
                <p className="mt-1 break-words text-zinc-500">{user.email}</p>
                <button
                  type="button"
                  disabled={signingOut}
                  onClick={() => void signOut()}
                  className="mt-5 w-full cursor-pointer rounded-xl border border-zinc-300 px-4 py-2 hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
                >
                  {signingOut ? "Wird abgemeldet..." : "Abmelden"}
                </button>
                {signOutError && <p role="alert" className="mt-3 text-red-600">{signOutError}</p>}
              </div>
            </details>
          ) : (
            <>
              <Link href="/auth/sign-in" className="rounded-full px-3 py-2.5 hover:bg-zinc-100 dark:hover:bg-zinc-900">
                Login
              </Link>
              <Link href="/auth/sign-up" className="rounded-full bg-emerald-700 px-4 py-2.5 font-medium text-white hover:bg-emerald-800">
                Registrieren
              </Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
