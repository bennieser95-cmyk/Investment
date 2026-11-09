import { connection } from "next/server";
import { errorResponse } from "@/lib/api-error";
import { requirePortfolioUser } from "@/lib/auth/api";
import { assetType, parseAsset } from "@/lib/investment-validation";
import { getQuote } from "@/lib/market-data";

export async function GET(request: Request) {
  await connection();
  try {
    await requirePortfolioUser();
    const parameters = new URL(request.url).searchParams;
    const type = assetType(parameters.get("typ"));
    const symbol = parameters.get("symbol");
    const asset = parseAsset({
      type, symbol, ticker: "Kurs", name: "Kurs", exchange: parameters.get("boerse") ?? "",
    });
    const quote = await getQuote(asset);
    return Response.json({
      preis: Number(quote.priceEur),
      waehrung: "EUR",
      zeitpunkt: quote.asOf,
      abgerufen: quote.fetchedAt,
      hinweis: quote.warning,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}
