export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function errorResponse(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status >= 500) console.error("API request failed:", error.message);
    return Response.json({ error: error.message }, {
      status: error.status, headers: { "Cache-Control": "no-store" },
    });
  }

  console.error("Unexpected API error:", error);
  return Response.json(
    { error: "Die Anfrage konnte nicht verarbeitet werden. Bitte versuche es erneut." },
    { status: 500, headers: { "Cache-Control": "no-store" } },
  );
}
