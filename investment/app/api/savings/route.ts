import { connection } from "next/server";
import { errorResponse } from "@/lib/api-error";
import { requirePortfolioUser, requireSameOriginJson } from "@/lib/auth/api";
import { readJson } from "@/lib/request";
import { changeSavingsPlan, createSavingsPlan, getSavingsPlans } from "@/lib/savings-service";

export async function GET() {
  await connection();
  try {
    const userId = await requirePortfolioUser();
    return Response.json({ plans: await getSavingsPlans(userId) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    requireSameOriginJson(request);
    const userId = await requirePortfolioUser();
    const plan = await createSavingsPlan(userId, await readJson(request));
    return Response.json({ plan }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    requireSameOriginJson(request);
    const userId = await requirePortfolioUser();
    const plan = await changeSavingsPlan(userId, await readJson(request));
    return Response.json({ plan }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}
