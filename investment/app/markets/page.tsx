import type { Metadata } from "next";
import Link from "next/link";
import { MarketsView } from "@/Components/FinanceViews";
import { Icon } from "@/Components/InvestmentUI";

export const metadata: Metadata = { title: "Märkte" };
export default function MarketsPage() {
  return (
    <>
      <MarketsView />
      <section className="market-plan-entry sky">
        <div><span className="eyebrow">DEINE IDEE, DEIN PLAN</span><h2>Regelmäßig investieren – virtuell und in deinem Tempo.</h2><p>Berechne deine Sparrate und wähle anschließend ein Investment für deinen persönlichen Sparplan.</p></div>
        <Link href="/savings#sparplan-aktivieren" className="button button-dark">Zum Sparplan <Icon size={16} /></Link>
      </section>
    </>
  );
}
