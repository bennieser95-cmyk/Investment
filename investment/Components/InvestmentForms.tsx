"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import {
  displayDate, displayEuro, displayQuantity, displayTime, errorMessage, investmentRequest,
  InvestmentApiError, useInvestmentResource,
} from "@/lib/client-investments";
import type { Asset, AssetType, SavingsPlanView } from "@/lib/investments";
import { Icon } from "./InvestmentUI";

function assetDescription(asset: Asset) {
  return `${asset.ticker} · ${asset.type === "krypto" ? `CoinGecko-ID: ${asset.symbol}` : `Börse: ${asset.exchange}`}`;
}

export function AssetSelector({ value, onChange, disabled = false }: {
  value: Asset | null;
  onChange: (asset: Asset | null) => void;
  disabled?: boolean;
}) {
  const id = useId();
  const [type, setType] = useState<AssetType>("etf");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Asset[]>([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const activeRequest = useRef<AbortController | null>(null);

  useEffect(() => () => activeRequest.current?.abort(), []);

  function clearSearch() {
    activeRequest.current?.abort();
    activeRequest.current = null;
    setLoading(false);
    setResults([]);
    setSearched(false);
    setError(null);
    onChange(null);
  }

  async function search() {
    const text = query.trim();
    if (text.length < 2) {
      setError("Bitte mindestens zwei Zeichen eingeben.");
      return;
    }
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    setLoading(true);
    setError(null);
    setSearched(false);
    const parameters = new URLSearchParams({ typ: type, q: text });
    try {
      const response = await investmentRequest<{ results: Asset[] }>(`/api/investments/search?${parameters}`, {
        signal: controller.signal,
      });
      if (!controller.signal.aborted) {
        setResults(response.results);
        setSearched(true);
      }
    } catch (caught) {
      if (!controller.signal.aborted) setError(errorMessage(caught));
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
        activeRequest.current = null;
      }
    }
  }

  function searchOnEnter(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      void search();
    }
  }

  return (
    <div className="investment-selector">
      <div className="investment-fields">
        <label htmlFor={`${id}-type`}>
          Anlageklasse
          <select
            id={`${id}-type`}
            value={type}
            disabled={disabled}
            onChange={event => {
              clearSearch();
              setType(event.target.value as AssetType);
            }}
          >
            <option value="etf">ETF</option>
            <option value="aktie">Aktie</option>
            <option value="krypto">Krypto</option>
          </select>
        </label>
        <label htmlFor={`${id}-search`}>
          Name oder Symbol
          <input
            id={`${id}-search`}
            value={query}
            maxLength={80}
            disabled={disabled}
            placeholder={type === "krypto" ? "z. B. Bitcoin" : "z. B. VWCE oder Apple"}
            onKeyDown={searchOnEnter}
            onChange={event => {
              clearSearch();
              setQuery(event.target.value);
            }}
          />
        </label>
      </div>
      <button type="button" className="investment-secondary" disabled={disabled || loading} onClick={() => void search()}>
        {loading ? "Suche läuft …" : "Investment suchen"}
      </button>
      {error && <p className="investment-error" role="alert">{error}</p>}
      {searched && results.length === 0 && <p className="investment-hint">Keine passenden Investments gefunden. Versuche einen anderen Suchbegriff.</p>}
      {results.length > 0 && (
        <div className="investment-results" aria-label="Suchergebnisse">
          {results.map(asset => (
            <button
              type="button"
              key={`${asset.type}:${asset.symbol}:${asset.exchange}`}
              disabled={disabled}
              onClick={() => {
                onChange(asset);
                setResults([]);
                setSearched(false);
              }}
            >
              <strong>{asset.name}</strong><span>{assetDescription(asset)}</span>
            </button>
          ))}
        </div>
      )}
      {value && (
        <p className="investment-selected">
          <Icon name="check" size={18} />
          <span><strong>{value.name}</strong><br />{assetDescription(value)}</span>
        </p>
      )}
    </div>
  );
}

type QuoteResponse = {
  preis: number;
  zeitpunkt: string;
  hinweis: string | null;
};

export function QuotePreview({ asset, amount }: { asset: Asset; amount?: number }) {
  const parameters = new URLSearchParams({ typ: asset.type, symbol: asset.symbol, boerse: asset.exchange });
  const { data: quote, error, loading } = useInvestmentResource<QuoteResponse>(`/api/kurs?${parameters}`);
  return (
    <div className="quote-preview" aria-live="polite">
      {loading && <p>Kurs wird geladen …</p>}
      {error && <p className="investment-error">Kurs nicht verfügbar: {error}</p>}
      {quote && (
        <>
          <p>Zuletzt verfügbarer Kurs: <strong>{displayEuro(quote.preis)}</strong> · {displayTime(quote.zeitpunkt)} (Ortszeit)</p>
          {amount !== undefined && <p>Entspricht ungefähr {displayQuantity(amount / quote.preis)} Anteilen bei diesem Kurs.</p>}
          {quote.hinweis && <p className="investment-warning">{quote.hinweis}</p>}
          {error && <p className="investment-warning">Die angezeigte Vorschau konnte nicht aktualisiert werden.</p>}
        </>
      )}
    </div>
  );
}

export function ManualPositionForm({ onSaved }: { onSaved: () => void }) {
  const [asset, setAsset] = useState<Asset | null>(null);
  const [quantity, setQuantity] = useState("");
  const [price, setPrice] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [formKey, setFormKey] = useState(0);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!asset) {
      setError("Bitte zuerst ein Investment aus den Suchergebnissen auswählen.");
      return;
    }
    setPending(true);
    setError(null);
    setMessage(null);
    try {
      await investmentRequest("/api/portfolio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ asset, quantity, purchasePriceEur: price }),
      });
      setAsset(null);
      setQuantity("");
      setPrice("");
      setFormKey(current => current + 1);
      setMessage("Position wurde im virtuellen Portfolio erfasst.");
      onSaved();
    } catch (caught) {
      const uncertain = caught instanceof InvestmentApiError && (caught.status === 0 || caught.status >= 500);
      setError(`${errorMessage(caught)}${uncertain ? " Bitte prüfe dein Portfolio, bevor du die Eingabe erneut sendest." : ""}`);
      if (uncertain) onSaved();
    } finally {
      setPending(false);
    }
  }

  return (
    <details className="panel investment-section" id="position-hinzufuegen">
      <summary>Position hinzufügen</summary>
      <p className="investment-intro">Erfasse einen bestehenden oder virtuellen Kauf. Es wird keine echte Order ausgelöst.</p>
      <form className="investment-form" onSubmit={save}>
        <AssetSelector key={formKey} value={asset} onChange={setAsset} disabled={pending} />
        {asset && <QuotePreview key={`${asset.type}:${asset.symbol}:${asset.exchange}`} asset={asset} />}
        <div className="investment-fields">
          <label>Menge / Anteile
            <input required inputMode="decimal" maxLength={80} value={quantity} disabled={pending} onChange={event => setQuantity(event.target.value)} placeholder="z. B. 0,25" />
          </label>
          <label>Kaufpreis je Anteil in Euro
            <input required inputMode="decimal" maxLength={80} value={price} disabled={pending} onChange={event => setPrice(event.target.value)} placeholder="z. B. 120,50" />
          </label>
        </div>
        {error && <p className="investment-error" role="alert">{error}</p>}
        {message && <p className="investment-success" role="status">{message}</p>}
        <button type="submit" className="button button-dark" disabled={pending}>
          {pending ? "Wird gespeichert …" : "Position speichern"}
        </button>
      </form>
    </details>
  );
}

export function SavingsPlanForm({ monthly, onCreated }: { monthly: number; onCreated: () => void }) {
  const [asset, setAsset] = useState<Asset | null>(null);
  const [date, setDate] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [formKey, setFormKey] = useState(0);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!asset) {
      setError("Bitte zuerst ein Investment aus den Suchergebnissen auswählen.");
      return;
    }
    setPending(true);
    setError(null);
    setMessage(null);
    try {
      const response = await investmentRequest<{ plan: SavingsPlanView }>("/api/savings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ asset, monthlyAmountEur: monthly, firstRunDate: date }),
      });
      setMessage(`Dein virtueller Sparplan über ${displayEuro(response.plan.monthlyAmountEur)} pro Monat ist aktiviert.`);
      setAsset(null);
      setDate("");
      setFormKey(current => current + 1);
      onCreated();
    } catch (caught) {
      const uncertain = caught instanceof InvestmentApiError && (caught.status === 0 || caught.status >= 500);
      setError(`${errorMessage(caught)}${uncertain ? " Bitte prüfe deine Sparpläne, bevor du es erneut versuchst." : ""}`);
      if (uncertain) onCreated();
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="investment-form" onSubmit={create}>
      <p className="investment-intro">Monatliche Rate aus deinem Rechner: <strong>{displayEuro(monthly)}</strong></p>
      <AssetSelector key={formKey} value={asset} onChange={setAsset} disabled={pending} />
      {asset && <QuotePreview key={`${asset.type}:${asset.symbol}:${asset.exchange}`} asset={asset} amount={monthly} />}
      <label>Erstes Ausführungsdatum (UTC)
        <input required type="date" value={date} disabled={pending} onChange={event => setDate(event.target.value)} />
      </label>
      <p className="investment-hint">Die Ausführung erfolgt monatlich zum dann verfügbaren Kurs; bei einem Ausfall wird sie später nachgeholt. Der tägliche Lauf kann zeitlich verzögert sein.</p>
      <p className="investment-hint">Nur virtuell: Es werden weder Geld abgebucht noch Wertpapiere oder Coins tatsächlich gekauft. Laufzeit und Rendite aus der Simulation sind keine Plan-Einstellungen.</p>
      {error && <p className="investment-error" role="alert">{error}</p>}
      {message && <p className="investment-success" role="status">{message}</p>}
      <button type="submit" className="button button-dark" disabled={pending}>
        {pending ? "Wird aktiviert …" : "Virtuellen Sparplan aktivieren"}
      </button>
    </form>
  );
}

export function SavingsPlans({ version = 0 }: { version?: number }) {
  const { data, error, loading, updatedAt, reload } = useInvestmentResource<{ plans: SavingsPlanView[] }>("/api/savings", version);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function toggle(plan: SavingsPlanView) {
    setPendingId(plan.id);
    setActionError(null);
    setMessage(null);
    try {
      await investmentRequest("/api/savings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: plan.id, isActive: !plan.isActive }),
      });
      setMessage(plan.isActive ? "Sparplan pausiert." : "Sparplan wieder aktiviert.");
      reload();
    } catch (caught) {
      setActionError(errorMessage(caught));
      reload();
    } finally {
      setPendingId(null);
    }
  }

  return (
    <section className="panel investment-section">
      <div className="investment-heading">
        <div><span className="eyebrow">REGELMÄSSIG VIRTUELL INVESTIEREN</span><h2>Deine Sparpläne</h2></div>
        <button type="button" className="investment-secondary" onClick={reload}>Aktualisieren</button>
      </div>
      {loading && <p role="status">Sparpläne werden geladen …</p>}
      {error && <p className="investment-error" role="alert">{error}{data ? " Die angezeigte Liste ist möglicherweise veraltet." : ""}</p>}
      {actionError && <p className="investment-error" role="alert">{actionError}</p>}
      {message && <p className="investment-success" role="status">{message}</p>}
      {data && data.plans.length === 0 && <p className="investment-intro">Du hast noch keinen virtuellen Sparplan aktiviert.</p>}
      {data && data.plans.length > 0 && (
        <ul className="plan-list">
          {data.plans.map(plan => (
            <li key={plan.id}>
              <div>
                <strong>{plan.asset.name}</strong>
                <p>{assetDescription(plan.asset)} · {displayEuro(plan.monthlyAmountEur)} monatlich</p>
                <p>{plan.isActive ? `Aktiv · Nächster Termin: ${displayDate(plan.nextRunDate)}` : "Pausiert"}</p>
                {plan.lastExecutedAt && <p>Zuletzt ausgeführt: {displayTime(plan.lastExecutedAt)} (Ortszeit)</p>}
                {plan.lastError && <p className="investment-error">Letzter Ausführungsfehler: {plan.lastError}</p>}
              </div>
              <button type="button" className="investment-secondary" disabled={pendingId !== null} onClick={() => void toggle(plan)}>
                {pendingId === plan.id ? "Wird gespeichert …" : plan.isActive ? "Pausieren" : "Wieder aktivieren"}
              </button>
            </li>
          ))}
        </ul>
      )}
      {updatedAt && <p className="investment-hint">Zuletzt aktualisiert: {displayTime(updatedAt)} (Ortszeit).</p>}
      <p className="investment-hint">Pausierte Monate werden beim erneuten Aktivieren übersprungen; wegen Ausfällen verpasste aktive Termine werden nachgeholt.</p>
    </section>
  );
}
