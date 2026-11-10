import { connection } from "next/server";
import { errorResponse } from "@/lib/api-error";
import { requirePortfolioUser, requireSameOriginJson } from "@/lib/auth/api";
import { addManualPosition, getPortfolioData } from "@/lib/portfolio-service";
import { readJson } from "@/lib/request";

export async function GET() {
  await connection();
  try {
    const userId = await requirePortfolioUser();
    return Response.json(await getPortfolioData(userId), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    requireSameOriginJson(request);
    const userId = await requirePortfolioUser();
    await addManualPosition(userId, await readJson(request));
    return Response.json({ success: true }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}
