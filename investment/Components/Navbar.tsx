"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth/client";
import { getAuthErrorMessage } from "@/lib/auth/errors";
import { canAccessPortfolio } from "@/lib/auth/portfolio-access";
import { Brand, Icon } from "./InvestmentUI";

export default function Navbar() {
  const { data: session, isPending, error, refetch } = authClient.useSession();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const router = useRouter();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const links = [{ href: "/", label: "Übersicht" }, { href: "/portfolio", label: "Portfolio" }, { href: "/markets", label: "Märkte" }, { href: "/savings", label: "Sparpläne" }, { href: "/learn", label: "Wissen" }];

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
      router.replace("/");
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
    <header className={`site-header${pathname === "/" ? " home-header" : ""}`}>
      <nav
        aria-label="Hauptnavigation"
        className="nav-inner"
      >
        <Brand />
        <div className={`nav-links${menuOpen ? " is-open" : ""}`} id="main-navigation">
          {links.filter(link => link.href !== "/portfolio" || (!isPending && !error && canAccessPortfolio(user))).map(link => <Link key={link.href} href={link.href} aria-current={pathname === link.href ? "page" : undefined} onClick={() => setMenuOpen(false)}>{link.label}</Link>)}
        </div>
        <div className="nav-account flex items-center gap-2 text-sm">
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
              <summary className="flex cursor-pointer list-none items-center gap-3 rounded-full border border-zinc-200 p-1.5 pr-4">
                <span className="profile-avatar" aria-hidden="true">
                  {name.slice(0, 1).toUpperCase()}
                </span>
                <span className="max-w-32 truncate">{name}</span>
                <span className="sr-only">Profil oeffnen</span>
              </summary>
              <div className="absolute right-0 mt-3 w-72 max-w-[calc(100vw-2rem)] rounded-2xl border border-zinc-200 bg-white p-5 shadow-xl">
                <p className="font-semibold break-words">{user.name || "Mein Profil"}</p>
                <p className="mt-1 break-words text-zinc-500">{user.email}</p>
                {!canAccessPortfolio(user) && <Link href="/auth/verify-email" className="mt-3 block underline">E-Mail bestätigen</Link>}
                <button
                  type="button"
                  disabled={signingOut}
                  onClick={() => void signOut()}
                  className="mt-5 w-full cursor-pointer rounded-xl border border-zinc-300 px-4 py-2 hover:bg-zinc-100 disabled:opacity-50"
                >
                  {signingOut ? "Wird abgemeldet..." : "Abmelden"}
                </button>
                {signOutError && <p role="alert" className="mt-3 text-red-600">{signOutError}</p>}
              </div>
            </details>
          ) : (
            <>
              <Link href="/auth/sign-in" className="login-link">
                Login
              </Link>
              <Link href="/auth/sign-up" className="button button-dark nav-cta">
                Jetzt starten <Icon size={15} />
              </Link>
            </>
          )}
        </div>
        <button className="mobile-menu-toggle" aria-label={menuOpen ? "Menü schließen" : "Menü öffnen"} aria-expanded={menuOpen} aria-controls="main-navigation" onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? "✕" : "☰"}</button>
      </nav>
    </header>
  );
}
