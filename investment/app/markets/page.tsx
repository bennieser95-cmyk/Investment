import type { Metadata } from "next";
import { MarketsView } from "@/Components/FinanceViews";

export const metadata: Metadata = { title: "Märkte" };
export default function MarketsPage() { return <MarketsView />; }
