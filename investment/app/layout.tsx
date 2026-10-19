import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Navbar from "@/Components/Navbar";
import { Footer } from "@/Components/InvestmentUI";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "Investment — Deine Zukunft hat Potenzial", template: "%s | Investment" },
  description: "Investieren einfach verstehen. Entdecke dein Portfolio, Märkte, Sparpläne und Finanzwissen in einer klaren Investment-App.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="de"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <div className="site-shell" id="top">
          <Navbar />
          {children}
          <Footer />
        </div>
      </body>
    </html>
  );
}
