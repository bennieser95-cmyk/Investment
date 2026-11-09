import { ApiError } from "./api-error";

export async function readJson(request: Request) {
  const maximumBytes = 16_384;
  const length = request.headers.get("content-length");
  if (length && !/^\d+$/.test(length)) throw new ApiError("Die Anfragegröße ist ungültig.", 400);
  if (length && Number(length) > maximumBytes) throw new ApiError("Die Anfrage ist zu groß.", 413);
  const reader = request.body?.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let body = "";
  let bytes = 0;
  if (reader) {
    try {
      for (;;) {
        const chunk = await reader.read();
        if (chunk.done) break;
        bytes += chunk.value.byteLength;
        if (bytes > maximumBytes) {
          await reader.cancel();
          throw new ApiError("Die Anfrage ist zu groß.", 413);
        }
        try {
          body += decoder.decode(chunk.value, { stream: true });
        } catch {
          throw new ApiError("Die Anfrage enthält ungültiges UTF-8.", 400);
        }
      }
      try {
        body += decoder.decode();
      } catch {
        throw new ApiError("Die Anfrage enthält ungültiges UTF-8.", 400);
      }
    } finally {
      reader.releaseLock();
    }
  }
  try {
    return JSON.parse(body) as unknown;
  } catch {
    throw new ApiError("Die Anfrage enthält ungültiges JSON.", 400);
  }
}
