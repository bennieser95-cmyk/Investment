import "server-only";
import { ApiError } from "../api-error";
import { canAccessPortfolio } from "./portfolio-access";
import { getAuth } from "./server";

export async function requirePortfolioUser() {
  const { data: session, error } = await getAuth().getSession();
  if (error) throw new ApiError("Der Anmeldestatus konnte nicht geladen werden.", 503);
  if (!session?.user) throw new ApiError("Bitte melde dich zuerst an.", 401);
  if (!canAccessPortfolio(session.user)) throw new ApiError("Bitte bestätige zuerst deine E-Mail-Adresse.", 403);
  return session.user.id;
}

export function requireSameOriginJson(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  if (!origin || !host || !/^application\/json(?:\s*;|$)/.test(contentType)) {
    throw new ApiError("Die Anfrage konnte nicht verifiziert werden.", 403);
  }
  try {
    const source = new URL(origin);
    const protocol = request.headers.get("x-forwarded-proto") ?? new URL(request.url).protocol.slice(0, -1);
    if (
      !["http:", "https:"].includes(source.protocol) ||
      source.origin.toLowerCase() !== origin.toLowerCase() ||
      source.protocol !== `${protocol}:` ||
      source.host.toLowerCase() !== host.toLowerCase()
    ) {
      throw new ApiError("Die Anfrage stammt von einer anderen Website.", 403);
    }
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError("Die Anfrage konnte nicht verifiziert werden.", 403);
  }
}
