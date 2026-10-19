"use client";

import Link from "next/link";
import { useState } from "react";
import { assets, euro, percentage } from "@/lib/investment-data";
import { Chart, DemoBadge, Icon, PageIntro } from "./InvestmentUI";

export function PortfolioView({ name }: { name: string }) {
  return (
    <main className="app-page">
      <PageIntro eyebrow="DEIN PERSÖNLICHES PORTFOLIO" title={`Hallo, ${name}!`} description="Schön, dass du da bist. Hier ist dein persönlicher Finanzüberblick." />
      <div className="stat-grid">
        <div className="stat-card">
          <span>Gesamtvermögen</span><strong>{euro(0)}</strong>
          <small>Noch keine Investments vorhanden</small>
        </div>
        <div className="stat-card">
          <span>Investiertes Kapital</span><strong>{euro(0)}</strong>
          <small>Über alle Anlageklassen</small>
        </div>
        <div className="stat-card">
          <span>Gesamtertrag</span><strong>{euro(0)}</strong>
          <small>Noch keine Wertentwicklung vorhanden</small>
        </div>
        <div className="stat-card stat-tinted">
          <span>Dein nächster Schritt</span>
          <strong className="stat-text">Zukunft braucht einen Plan.</strong>
          <Link href="/savings">Sparplan berechnen <Icon size={16} /></Link>
        </div>
      </div>
      <section className="panel">
        <h2>Deine Investments</h2>
        <p className="mt-4">Dein Portfolio ist noch leer. Hier werden keine fremden Bestände oder Demo-Investments angezeigt.</p>
        <Link href="/markets" className="text-link mt-5">Märkte entdecken <Icon size={17} /></Link>
      </section>
      <p className="data-note page-note">Dein Portfolio ist deinem Konto zugeordnet. Eine Depotanbindung sowie das Hinzufügen von Investments, Orders und Einzahlungen sind noch nicht verfügbar.</p>
    </main>
  );
}

export function MarketsView() {
  const [category, setCategory] = useState("Alle");
  const [search, setSearch] = useState("");
  const [watchlist, setWatchlist] = useState<string[]>([]);
  const [onlyWatched, setOnlyWatched] = useState(false);
  const filtered = assets.filter(asset => (category === "Alle" || category === asset.category) && `${asset.name} ${asset.ticker}`.toLowerCase().includes(search.toLowerCase()) && (!onlyWatched || watchlist.includes(asset.ticker)));
  return <main className="app-page"><PageIntro eyebrow="NEUE PERSPEKTIVEN FÜR DEIN GELD" title="Eine Welt voller Möglichkeiten." description="Entdecke Unternehmen, ganze Märkte und deinen nächsten Gedanken."><DemoBadge /></PageIntro><div className="market-indices">{[{ name: "DAX", value: "24.318,40", change: "+0,84 %" }, { name: "S&P 500", value: "6.742,18", change: "+0,62 %" }, { name: "NASDAQ 100", value: "24.890,56", change: "+1,12 %" }, { name: "MSCI World", value: "4.125,73", change: "+0,48 %" }].map((index, i) => <div className="panel index-card" key={index.name}><span>{index.name}</span><strong>{index.value}</strong><div><span className="positive">↗ {index.change}</span><Chart compact variant={i} /></div></div>)}</div><section className="market-banner sky"><div><span className="eyebrow">NICHT ALLES AUF EINE KARTE.</span><h2>Die ganze Welt.<br /><span className="serif">In einem Investment.</span></h2><p>Verstehe, wie ETFs dein Portfolio breiter aufstellen können.</p><Link href="/learn#etfs" className="text-link">ETFs kennenlernen <Icon size={17} /></Link></div><div className="globe-art"><Icon name="globe" size={190} /><span>WELTWEIT INVESTIEREN</span></div></section><section className="panel"><div className="panel-heading"><h2>Deine Marktübersicht</h2><label className="search-field"><span aria-hidden="true">⌕</span><input aria-label="Investments suchen" placeholder="Name oder Symbol suchen" value={search} onChange={event => setSearch(event.target.value)} /></label></div><div className="market-filters"><div className="segmented" aria-label="Anlageklasse">{["Alle", "Aktien", "ETFs", "Krypto"].map(item => <button key={item} aria-pressed={category === item} onClick={() => setCategory(item)}>{item}</button>)}</div><button className="watchlist-toggle" aria-pressed={onlyWatched} onClick={() => setOnlyWatched(!onlyWatched)}>☆ Meine Watchlist ({watchlist.length})</button></div><div className="table-scroll"><table><thead><tr><th>Investment</th><th>Kurs</th><th>Veränderung</th><th>Trend (illustrativ)</th><th><span className="sr-only">Watchlist</span></th></tr></thead><tbody>{filtered.map((asset, i) => <tr key={asset.ticker}><td><div className="asset-name"><span className={`asset-icon ${asset.color}`}>{asset.symbol}</span><span><b>{asset.name}</b><small>{asset.ticker} · {asset.category}</small></span></div></td><td><b>{euro(asset.price)}</b></td><td className={asset.change >= 0 ? "positive" : "negative"}>{percentage(asset.change)}</td><td><span className={asset.change >= 0 ? "positive" : "negative"}><Chart compact variant={i} /></span></td><td><button className="star-button" aria-label={`${asset.name} ${watchlist.includes(asset.ticker) ? "aus Watchlist entfernen" : "zur Watchlist hinzufügen"}`} aria-pressed={watchlist.includes(asset.ticker)} onClick={() => setWatchlist(current => current.includes(asset.ticker) ? current.filter(ticker => ticker !== asset.ticker) : [...current, asset.ticker])}>{watchlist.includes(asset.ticker) ? "★" : "☆"}</button></td></tr>)}</tbody></table>{filtered.length === 0 && <div className="empty-state"><Icon name="globe" size={32} /><h3>Hier ist noch Raum für Möglichkeiten.</h3><p>{onlyWatched ? "Füge Investments über den Stern zu deiner Watchlist hinzu." : "Für diese Suche gibt es keine Treffer. Probiere einen anderen Namen."}</p><button className="text-link" onClick={() => { setSearch(""); setCategory("Alle"); setOnlyWatched(false); }}>Alle Investments anzeigen <Icon size={16} /></button></div>}</div><p className="data-note">Alle Kurse und Indizes sind fiktive Beispieldaten, keine Echtzeitkurse. Die Watchlist gilt nur für diese Seitenansicht.</p></section></main>;
}

export function SavingsView() {
  const [monthly, setMonthly] = useState(250);
  const [years, setYears] = useState(15);
  const [rate, setRate] = useState(6);
  const months = years * 12;
  const monthlyRate = Math.pow(1 + rate / 100, 1 / 12) - 1;
  const deposits = monthly * months;
  const total = monthlyRate === 0 ? deposits : monthly * (Math.pow(1 + monthlyRate, months) - 1) / monthlyRate;
  const gain = total - deposits;
  return <main className="app-page"><PageIntro eyebrow="KLEINE SCHRITTE. GROSSE ZIELE." title="Mach Zukunft zur Gewohnheit." description="Entdecke, was aus regelmäßigem Investieren werden könnte. Ganz in deinem Tempo."><span className="demo-badge"><Icon name="trend" size={15} />Sparplan-Simulation</span></PageIntro><div className="calculator-grid"><section className="panel calculator-controls"><span className="eyebrow">DEIN PLAN BEGINNT MIT DIR</span><h2>Was hast du vor?</h2><div className="range-group"><label htmlFor="monthly">Deine monatliche Sparrate <strong>{euro(monthly, 0)}</strong></label><input id="monthly" type="range" min="25" max="1500" step="25" value={monthly} onChange={event => setMonthly(Number(event.target.value))} /><div className="range-limits"><span>25 €</span><span>1.500 €</span></div></div><div className="range-group"><label htmlFor="years">Dein Anlagehorizont <strong>{years} Jahre</strong></label><input id="years" type="range" min="1" max="40" value={years} onChange={event => setYears(Number(event.target.value))} /><div className="range-limits"><span>1 Jahr</span><span>40 Jahre</span></div></div><div className="range-group"><label htmlFor="rate">Angenommene Rendite pro Jahr <strong>{rate} %</strong></label><input id="rate" type="range" min="0" max="10" step=".5" value={rate} onChange={event => setRate(Number(event.target.value))} /><div className="range-limits"><span>0 %</span><span>10 %</span></div></div><div className="calculator-tip"><Icon name="book" /><p>Der wichtigste Faktor? Zeit. Regelmäßigkeit und ein langer Atem können einen Unterschied machen.</p></div></section><section className="calculator-result sky" aria-live="polite"><span className="eyebrow">EIN BLICK IN DEIN MÖGLICHES MORGEN</span><span className="result-label">Dein rechnerisches Vermögen nach {years} Jahren</span><strong className="result-total">{euro(total, 0)}</strong><span className="result-sub">Davon {euro(gain, 0)} rechnerischer Wertzuwachs</span><div className="projection-bars" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => { const n = Math.max(1, Math.round(months * (i + 1) / 12)); const v = monthlyRate === 0 ? monthly * n : monthly * (Math.pow(1 + monthlyRate, n) - 1) / monthlyRate; return <div key={i} style={{ height: `${v / total * 100}%` }}><span style={{ height: `${monthly * n / v * 100}%` }} /></div>; })}</div><div className="chart-labels"><span>Heute</span><span>In {years} Jahren</span></div><div className="projection-legend"><span><i />Einzahlungen <b>{euro(deposits, 0)}</b></span><span><i />Wertzuwachs <b>{euro(gain, 0)}</b></span></div></section></div><p className="data-note page-note">Unverbindliche Modellrechnung mit monatlicher Einzahlung am Monatsende und konstanter effektiver Jahresrendite. Ohne Steuern, Kosten und Inflation. Keine Prognose oder Garantie. Tatsächliche Renditen schwanken; Verluste sind möglich. Es wird kein echter Sparplan angelegt.</p><section className="steps-section"><div className="section-heading"><div><span className="eyebrow">GUTER PLAN. GUTES GEFÜHL.</span><h2>Dein Tempo. <span className="serif">Dein Weg.</span></h2></div><Link href="/learn#sparplaene" className="text-link">Mehr über Sparpläne <Icon size={17} /></Link></div><div className="steps-grid">{[{ title: "Ein Ziel vor Augen.", text: "Ein Polster für später, eine Auszeit oder mehr Freiheit. Gib deinem Geld eine Richtung." }, { title: "Eine Rate, die zu dir passt.", text: "Investiere nur, was du langfristig entbehren kannst. Auch kleine Beträge sind ein Anfang." }, { title: "Zeit für Wachstum.", text: "Bleib langfristig orientiert und überprüfe deinen Plan regelmäßig. Nicht jede Kursschwankung." }].map((step, i) => <div className="panel" key={step.title}><span className="step-number">0{i + 1}</span><h3>{step.title}</h3><p>{step.text}</p></div>)}</div></section></main>;
}
