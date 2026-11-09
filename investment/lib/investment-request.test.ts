import assert from "node:assert/strict";
import { test } from "node:test";
import { ApiError } from "./api-error";
import { requireSameOriginJson } from "./auth/api";
import { readJson } from "./request";

test("investment writes require a matching origin, scheme and JSON content type", () => {
  const request = (origin: string, contentType = "application/json", forwardedProto?: string) =>
    new Request("https://example.test/api/portfolio", {
      method: "POST",
      headers: {
        host: "example.test",
        origin,
        "content-type": contentType,
        ...(forwardedProto ? { "x-forwarded-proto": forwardedProto } : {}),
      },
    });
  assert.doesNotThrow(() => requireSameOriginJson(request("https://example.test", "application/json; charset=utf-8")));
  assert.throws(() => requireSameOriginJson(request("https://evil.test")));
  assert.throws(() => requireSameOriginJson(request("http://example.test")));
  assert.throws(() => requireSameOriginJson(request("https://example.test/path")));
  assert.throws(() => requireSameOriginJson(request("https://example.test", "application/jsonp")));
  assert.doesNotThrow(() => requireSameOriginJson(request("http://example.test", "application/json", "http")));
});

test("JSON requests are bounded by UTF-8 bytes and reject malformed input", async () => {
  const json = (body: string) => new Request("https://example.test", { method: "POST", body });
  assert.deepEqual(await readJson(json('{"amount":"1,25"}')), { amount: "1,25" });
  await assert.rejects(readJson(json("{")), (error: unknown) => error instanceof ApiError && error.status === 400);
  await assert.rejects(readJson(json(JSON.stringify({ value: "ä".repeat(8192) }))), (error: unknown) =>
    error instanceof ApiError && error.status === 413,
  );
  const invalidUtf8 = new Request("https://example.test", { method: "POST", body: new Uint8Array([0xff]) });
  await assert.rejects(readJson(invalidUtf8), (error: unknown) => error instanceof ApiError && error.status === 400);
});
