import type { Metadata } from "next";
import { SavingsView } from "@/Components/FinanceViews";

export const metadata: Metadata = { title: "Sparpläne" };
export default function SavingsPage() { return <SavingsView />; }
