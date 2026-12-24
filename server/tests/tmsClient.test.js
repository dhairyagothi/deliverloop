import { describe, it, expect, vi } from "vitest";
import { TmsClient, TmsError } from "../src/services/tms/tmsClient.js";
import { parseRetryAfterMs } from "../src/services/tms/retryHandler.js";

function makeResponse(status, body, headers = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get: (name) => headers[name.toLowerCase()] ?? headers[name] ?? null,
    },
    text: async () => (typeof body === "string" ? body : JSON.stringify(body)),
  };
}

describe("TmsClient", () => {
  const noSleep = async () => {};

  it("parses JSON response and sends Bearer authorization header", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(makeResponse(200, { data: [{ awb: "DLV1" }] }));
    const client = new TmsClient({
      baseURL: "https://sandbox.example.com",
      apiKey: "test-key",
      fetchImpl,
      limiter: null,
      sleepFn: noSleep,
    });

    const result = await client.get("/v1/ndr?status=open&page=1");
    expect(result).toEqual({ data: [{ awb: "DLV1" }] });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [, init] = fetchImpl.mock.calls[0];
    expect(init.headers.Authorization).toBe("Bearer test-key");
  });

  it("retries GET on HTTP 500 with bounded retries and succeeds", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(makeResponse(500, { error: "boom" }))
      .mockResolvedValueOnce(makeResponse(500, { error: "boom again" }))
      .mockResolvedValueOnce(makeResponse(200, { awb: "DLV1", status: "NDR" }));

    const client = new TmsClient({
      baseURL: "https://sandbox.example.com",
      apiKey: "test-key",
      fetchImpl,
      limiter: null,
      sleepFn: noSleep,
    });

    const result = await client.get("/v1/shipments/DLV1", { maxRetries: 3 });
    expect(result).toEqual({ awb: "DLV1", status: "NDR" });
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it("retries GET on HTTP 429 and honors Retry-After header", async () => {
    const slept = [];
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(makeResponse(429, { error: "rate limited" }, { "retry-after": "2" }))
      .mockResolvedValueOnce(makeResponse(200, { ok: true }));

    const client = new TmsClient({
      baseURL: "https://sandbox.example.com",
      apiKey: "test-key",
      fetchImpl,
      limiter: null,
      sleepFn: async (ms) => {
        slept.push(ms);
      },
    });

    const result = await client.get("/v1/pincodes/560038");
    expect(result).toEqual({ ok: true });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(slept).toEqual([2000]);
  });

  it("does NOT retry on HTTP 401 unauthorized", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(makeResponse(401, { error: "unauthorized" }));
    const client = new TmsClient({
      baseURL: "https://sandbox.example.com",
      apiKey: "bad-key",
      fetchImpl,
      limiter: null,
      sleepFn: noSleep,
    });

    await expect(client.get("/v1/ndr")).rejects.toBeInstanceOf(TmsError);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("retries GET on TimeoutError with bounded retries", async () => {
    const timeoutErr = new Error("Request timed out");
    timeoutErr.name = "TimeoutError";
    const fetchImpl = vi
      .fn()
      .mockRejectedValueOnce(timeoutErr)
      .mockResolvedValueOnce(makeResponse(200, { ok: true }));

    const client = new TmsClient({
      baseURL: "https://sandbox.example.com",
      apiKey: "test-key",
      fetchImpl,
      limiter: null,
      sleepFn: noSleep,
    });

    const result = await client.get("/v1/ndr", { maxRetries: 2 });
    expect(result).toEqual({ ok: true });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("does NOT auto-retry POST writes without reconciliation", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(makeResponse(500, { error: "uncertain" }));
    const client = new TmsClient({
      baseURL: "https://sandbox.example.com",
      apiKey: "test-key",
      fetchImpl,
      limiter: null,
      sleepFn: noSleep,
    });

    await expect(
      client.post("/v1/shipments/DLV1/reattempt", { date: "2026-12-25", slot: "morning" })
    ).rejects.toBeInstanceOf(TmsError);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("caps Retry-After parsing to 30 seconds", () => {
    expect(parseRetryAfterMs("3")).toBe(3000);
    expect(parseRetryAfterMs("120")).toBe(30000);
    expect(parseRetryAfterMs(null)).toBeNull();
  });
});
