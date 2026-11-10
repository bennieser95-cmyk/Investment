import { connection } from "next/server";
import { errorResponse } from "@/lib/api-error";
import { requirePortfolioUser } from "@/lib/auth/api";
import { assetType } from "@/lib/investment-validation";
import { searchAssets } from "@/lib/market-data";

export async function GET(request: Request) {
  await connection();
  try {
    await requirePortfolioUser();
    const parameters = new URL(request.url).searchParams;
    const results = await searchAssets(assetType(parameters.get("typ")), parameters.get("q") ?? "");
    return Response.json({ results }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}
