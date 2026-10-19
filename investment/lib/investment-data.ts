export const assets = [
  { symbol: "VW", name: "Vanguard FTSE All-World", ticker: "VWCE", category: "ETFs", price: 128.46, change: 1.24, value: 24560, color: "wine", allocation: 43 },
  { symbol: "A", name: "Apple", ticker: "AAPL", category: "Aktien", price: 218.32, change: 0.86, value: 12440, color: "ink", allocation: 22 },
  { symbol: "N", name: "NVIDIA", ticker: "NVDA", category: "Aktien", price: 127.84, change: 2.37, value: 8640, color: "lime", allocation: 15 },
  { symbol: "iS", name: "iShares Core MSCI World", ticker: "EUNL", category: "ETFs", price: 104.72, change: 0.92, value: 7910, color: "blue", allocation: 14 },
  { symbol: "₿", name: "Bitcoin", ticker: "BTC", category: "Krypto", price: 62485.2, change: -1.18, value: 3200, color: "orange", allocation: 6 },
];

export const euro = (value: number, digits = 2) => new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR", maximumFractionDigits: digits, minimumFractionDigits: digits }).format(value);
export const percentage = (value: number) => `${value > 0 ? "+" : ""}${value.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %`;
