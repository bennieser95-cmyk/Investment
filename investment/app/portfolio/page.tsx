import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { PortfolioView } from "@/Components/FinanceViews";
import { getAuth } from "@/lib/auth/server";
import { getOrCreatePortfolio } from "@/lib/portfolio";
import { canAccessPortfolio } from "@/lib/auth/portfolio-access";

export const metadata: Metadata = { title: "Portfolio" };

export default async function PortfolioPage() {
  await connection();
  const { data: session, error } = await getAuth().getSession();
  if (error) {
    throw new Error("Der Anmeldestatus konnte nicht geladen werden.", { cause: error });
  }
  if (!session?.user) {
    redirect("/auth/sign-in");
  }
  if (!canAccessPortfolio(session.user)) {
    redirect("/auth/verify-email");
  }

  const portfolio = await getOrCreatePortfolio(session.user.id);

  return <PortfolioView name={portfolio.user.name} />;
}
