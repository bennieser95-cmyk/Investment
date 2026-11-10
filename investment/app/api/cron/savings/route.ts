import { connection } from "next/server";
import { errorResponse } from "@/lib/api-error";
import { requireCronSecret } from "@/lib/cron-auth";
import { runDueSavingsPlans } from "@/lib/savings-service";

export async function GET(request: Request) {
  await connection();
  try {
    requireCronSecret(request.headers.get("authorization"), process.env.CRON_SECRET);
    const result = await runDueSavingsPlans();
    return Response.json(result, {
      status: result.failed ? 503 : 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
