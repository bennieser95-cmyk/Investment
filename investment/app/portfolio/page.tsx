import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { PortfolioView } from "@/Components/FinanceViews";
import { auth } from "@/lib/auth/server";
import { getOrCreatePortfolio } from "@/lib/portfolio";

export const metadata: Metadata = { title: "Portfolio" };

export default async function PortfolioPage() {
  await connection();
  const { data: session, error } = await auth.getSession();
  if (error) {
    throw new Error("Der Anmeldestatus konnte nicht geladen werden.", { cause: error });
  }
  if (!session?.user) {
    redirect("/auth/sign-in");
  }

  const portfolio = await getOrCreatePortfolio(session.user.id);

  return <PortfolioView name={portfolio.user.name} />;
}
