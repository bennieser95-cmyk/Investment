"use client";

import Link from "next/link";
import {
  displayDate, displayEuro, displayQuantity, displayTime, useInvestmentResource,
} from "@/lib/client-investments";
import type { PortfolioViewData } from "@/lib/investments";
import { ManualPositionForm, SavingsPlans } from "./InvestmentForms";
import { Icon, PageIntro } from "./InvestmentUI";

export function PortfolioDashboard({ name }: { name: string }) {
  const { data, error, loading, updatedAt, reload } = useInvestmentResource<PortfolioViewData>("/api/portfolio");
  const provisional = Boolean(error || data?.positions.some(position => position.quote?.warning));

  return (
    <main className="app-page">
      <PageIntro eyebrow="DEIN PERSÖNLICHES PORTFOLIO" title={`Hallo, ${name}!`} description="Deine erfassten und virtuell erworbenen Investments im Überblick." />
      {loading && <p role="status">Portfolio wird geladen …</p>}
      {error && <p className="investment-error investment-section" role="alert">{error}{data ? " Die angezeigten Werte stammen aus der letzten erfolgreichen Abfrage." : ""}</p>}
      <div className="stat-grid">
        <div className="stat-card">
          <span>Portfolio-Wert</span>
          <strong>{data?.valueEur != null ? displayEuro(data.valueEur) : "—"}</strong>
          <small>{data?.valueEur === null ? "Mindestens ein Kurs ist nicht verfügbar" : provisional ? "Mit möglicherweise veralteten Kursen" : "Menge × letzter verfügbarer Kurs"}</small>
        </div>
        <div className="stat-card">
          <span>Investiertes Kapital</span>
          <strong>{data ? displayEuro(data.investedEur) : "—"}</strong>
          <small>Erfasste Anschaffungskosten</small>
        </div>
        <div className="stat-card">
          <span>Gewinn / Verlust</span>
          <strong className={data?.gainEur != null && Number(data.gainEur) < 0 ? "negative" : "positive"}>
            {data?.gainEur != null ? displayEuro(data.gainEur) : "—"}
          </strong>
          <small>{provisional ? "Vorläufig aufgrund älterer Kurse" : "Ohne Steuern und Gebühren"}</small>
        </div>
        <div className="stat-card stat-tinted">
          <span>Dein nächster Schritt</span>
          <strong className="stat-text">Aus einer Idee wird ein Plan.</strong>
          <Link href="/savings#sparplan-aktivieren">Sparplan berechnen &amp; aktivieren <Icon size={16} /></Link>
        </div>
      </div>

      <section className="panel investment-section">
        <div className="investment-heading">
          <div><span className="eyebrow">DEINE POSITIONEN</span><h2>Deine Investments</h2></div>
          <button type="button" className="investment-secondary" onClick={reload}>Kurse aktualisieren</button>
        </div>
        {data && data.positions.length === 0 && <p className="investment-intro">Dein Portfolio ist noch leer. Erfasse eine Position oder aktiviere einen virtuellen Sparplan.</p>}
        {data && data.positions.length > 0 && (
          <div className="table-scroll">
            <table className="portfolio-table">
              <thead><tr><th>Investment</th><th>Menge</th><th>Ø Kaufpreis</th><th>Letzter Kurs</th><th>Wert</th><th>Gewinn / Verlust</th></tr></thead>
              <tbody>
                {data.positions.map(position => (
                  <tr key={position.id}>
                    <td>
                      <strong>{position.asset.name}</strong>
                      <small>{position.asset.ticker} · {position.asset.type === "krypto" ? position.asset.symbol : position.asset.exchange}</small>
                    </td>
                    <td>{displayQuantity(position.quantity)}</td>
                    <td>{displayEuro(position.purchasePriceEur)}</td>
                    <td>
                      {position.quote ? displayEuro(position.quote.priceEur) : "—"}
                      {position.quote && <small>{displayTime(position.quote.asOf)} (Ortszeit)</small>}
                      {position.quote?.warning && <small className="investment-warning">{position.quote.warning}</small>}
                      {position.quoteError && <small className="investment-error">{position.quoteError}</small>}
                    </td>
                    <td>{position.valueEur !== null ? displayEuro(position.valueEur) : "—"}</td>
                    <td className={position.gainEur !== null && Number(position.gainEur) < 0 ? "negative" : "positive"}>
                      {position.gainEur !== null ? displayEuro(position.gainEur) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {updatedAt && <p className="investment-hint">Zuletzt abgefragt: {displayTime(updatedAt)} (Ortszeit). Automatische Aktualisierung alle 60 Sekunden, solange die Seite geöffnet ist.</p>}
        <p className="investment-hint">Kurse und Wechselkurse können zeitverzögert sein. Ein fehlender Kurs wird nicht als null bewertet.</p>
      </section>

      <ManualPositionForm onSaved={reload} />
      <SavingsPlans />

      {data && (
        <section className="panel investment-section">
          <div className="investment-heading">
            <div><span className="eyebrow">DEIN TRANSAKTIONSPROTOKOLL</span><h2>Mini-Blockchain</h2></div>
            <span className={data.chain.valid ? "chain-status chain-valid" : "chain-status chain-invalid"}>
              {data.chain.valid ? "Kette geprüft" : "Prüfung fehlgeschlagen"}
            </span>
          </div>
          {data.chain.error && <p className="investment-error" role="alert">{data.chain.error} Neue Käufe sind gesperrt.</p>}
          <p className="investment-intro">{data.chain.blockCount} gespeicherte Transaktionen. Jede Position wird gegen die verknüpften SHA-256-Blöcke geprüft.</p>
          {data.chain.blocks.length > 0 && (
            <ol className="chain-list">
              {data.chain.blocks.map(block => (
                <li key={block.index}>
                  <details>
                    <summary>Block {block.index} · {block.payload.asset.name} · {displayEuro(block.payload.totalEur)}</summary>
                    <p>{block.payload.source === "savings" ? "Virtuelle Sparplanausführung" : "Manuell erfasste Position"} · {displayTime(block.payload.occurredAt)} (Ortszeit)</p>
                    <p>{displayQuantity(block.payload.quantity)} Anteile zu {displayEuro(block.payload.unitPriceEur)}</p>
                    {block.payload.scheduledFor && <p>Geplanter Termin: {displayDate(block.payload.scheduledFor)}</p>}
                    <p>Hash: <code>{block.hash}</code></p>
                    <p>Vorheriger Hash: <code>{block.previousHash}</code></p>
                  </details>
                </li>
              ))}
            </ol>
          )}
          {data.chain.blockCount > data.chain.blocks.length && data.chain.valid && <p className="investment-hint">Angezeigt werden die letzten 20 Transaktionen.</p>}
          <p className="investment-hint">Die Hash-Kette macht Änderungen überprüfbar. Ohne unabhängige externe Verankerung schützt sie nicht vor einer vollständigen nachträglichen Neuschreibung durch Personen mit Datenbankzugriff.</p>
        </section>
      )}
      <p className="data-note page-note">Dieses Portfolio ist eine persönliche Simulation. Es besteht keine Depot-, Börsen- oder Wallet-Anbindung; es werden keine echten Käufe oder Einzahlungen ausgeführt.</p>
    </main>
  );
}
