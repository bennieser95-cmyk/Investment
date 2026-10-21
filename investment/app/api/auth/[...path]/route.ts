import type { NextRequest } from "next/server";
import { getAuth } from "@/lib/auth/server";

export async function GET(request: NextRequest, context: RouteContext<"/api/auth/[...path]">) {
  return getAuth().handler().GET(request, context);
}

export async function POST(request: NextRequest, context: RouteContext<"/api/auth/[...path]">) {
  return getAuth().handler().POST(request, context);
}
