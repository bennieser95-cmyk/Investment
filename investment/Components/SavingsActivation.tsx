"use client";

import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/lib/auth/client";
import { canAccessPortfolio } from "@/lib/auth/portfolio-access";
import { SavingsPlanForm, SavingsPlans } from "./InvestmentForms";

export function SavingsActivation({ monthly }: { monthly: number }) {
  const { data: session, isPending, error, refetch } = authClient.useSession();
  const [version, setVersion] = useState(0);

  return (
    <>
      <section className="panel investment-section" id="sparplan-aktivieren">
        <div className="investment-heading">
          <div><span className="eyebrow">VOM RECHNER ZUM PLAN</span><h2>Deinen Sparplan aktivieren</h2></div>
        </div>
        {isPending ? <p role="status">Anmeldestatus wird geladen …</p> : error ? (
          <div>
            <p className="investment-error" role="alert">Der Anmeldestatus konnte nicht geladen werden.</p>
            <button type="button" className="investment-secondary" onClick={() => void refetch()}>Erneut versuchen</button>
          </div>
        ) : !session?.user ? (
          <p className="investment-intro">Melde dich an, um aus deiner berechneten Rate einen persönlichen virtuellen Sparplan zu erstellen. <Link className="text-link" href="/auth/sign-in">Jetzt anmelden</Link></p>
        ) : !canAccessPortfolio(session.user) ? (
          <p className="investment-intro">Bitte bestätige zuerst deine E-Mail-Adresse. <Link className="text-link" href="/auth/verify-email">E-Mail bestätigen</Link></p>
        ) : (
          <SavingsPlanForm monthly={monthly} onCreated={() => setVersion(current => current + 1)} />
        )}
      </section>
      {!isPending && !error && canAccessPortfolio(session?.user) && <SavingsPlans version={version} />}
    </>
  );
}
