import Link from "next/link";
import type { ReactNode } from "react";
import { PortfolioLink } from "./PortfolioLink";

export function Icon({ name = "arrow", size = 20 }: { name?: "arrow" | "trend" | "shield" | "globe" | "layers" | "plus" | "book" | "check" | "wallet"; size?: number }) {
  const paths = {
    arrow: "M5 12h14m-6-6 6 6-6 6",
    trend: "m3 17 6-6 4 4 8-10m-6 0h6v6",
    shield: "M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6l-8-3Zm-4 9 3 3 5-6",
    globe: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3c4 5 4 13 0 18-4-5-4-13 0-18Z",
    layers: "m12 3 10 5-10 5L2 8l10-5Zm-9 9 9 5 9-5M3 16l9 5 9-5",
    plus: "M12 5v14M5 12h14",
    book: "M12 5v16M3 3l9 2 9-2v16l-9 2-9-2V3Z",
    check: "m5 12 4 4L19 6",
    wallet: "M20 8V5H4v15h16V8H4m12 4h5v4h-5v-4Z",
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}

export function Brand({ light = false }: { light?: boolean }) {
  return <Link href="/" className={`brand${light ? " brand-light" : ""}`} aria-label="Investment Startseite"><span className="brand-mark"><i /><i /><i /></span>investment<span className="brand-dot">.</span></Link>;
}

export function Chart({ variant = 0, compact = false }: { variant?: number; compact?: boolean }) {
  const lines = [
    "0,130 18,125 32,133 48,112 64,118 80,100 96,110 112,87 128,94 144,72 160,83 176,62 192,70 208,45 224,57 240,32 256,40 272,21 288,29 310,8",
    "0,134 18,140 32,118 48,127 64,108 80,119 96,97 112,103 128,76 144,88 160,63 176,80 192,58 208,70 224,39 240,52 256,28 272,37 288,16 310,8",
    "0,139 18,129 32,132 48,116 64,121 80,102 96,107 112,91 128,99 144,79 160,83 176,66 192,70 208,48 224,54 240,36 256,39 272,24 288,29 310,8",
  ];
  const points = lines[variant % lines.length];
  return <svg className={compact ? "sparkline" : "investment-chart"} viewBox="0 0 310 160" fill="none" role="img" aria-label="Illustrativer positiver Kursverlauf, keine historischen Marktdaten" preserveAspectRatio="none">
    {!compact && <><path d="M0 35H310M0 75H310M0 115H310M0 155H310" stroke="#e7edf2" strokeDasharray="3 5" /><polygon points={`0,160 ${points} 310,160`} fill="#b8dce8" fillOpacity=".23" /></>}
    <polyline points={points} stroke="currentColor" strokeWidth={compact ? "6" : "2.5"} strokeLinejoin="round" strokeLinecap="round" />
  </svg>;
}

export function PageIntro({ eyebrow, title, description, children }: { eyebrow: string; title: string; description: string; children?: ReactNode }) {
  return <div className="page-intro"><div><span className="eyebrow"><span />{eyebrow}</span><h1>{title}</h1><p>{description}</p></div>{children}</div>;
}

export function DemoBadge() {
  return <span className="demo-badge"><span />Demo · Beispieldaten</span>;
}

export function Footer() {
  return <footer className="footer"><div className="footer-top"><div><Brand /><p>Mehr Klarheit. Mehr Möglichkeiten.<br />Deine finanzielle Zukunft beginnt mit dir.</p></div><div className="footer-links"><PortfolioLink>Portfolio</PortfolioLink><Link href="/markets">Märkte</Link><Link href="/savings">Sparpläne</Link><Link href="/learn">Wissen</Link></div><Link className="back-top" href="#top">Zurück nach oben ↑</Link></div><div className="footer-bottom"><span>© 2026 Investment. Mit Weitblick gemacht.</span><span>Demo-Oberfläche. Keine Anlageberatung. Kapitalanlagen bergen Risiken.</span></div></footer>;
}
