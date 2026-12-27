import { afterEach, describe, expect, it, vi } from "vitest";
import { errorHandler } from "../src/middleware/errorHandler.js";
import { logger } from "../src/utils/logger.js";

describe("error handler diagnostics", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("logs the underlying cause for network failures without changing the response", () => {
    const logError = vi.spyOn(logger, "error").mockImplementation(() => {});
    const response = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
    };
    const cause = Object.assign(new Error("getaddrinfo ENOTFOUND api.example.test"), {
      code: "ENOTFOUND",
    });

    errorHandler(
      new TypeError("fetch failed", { cause }),
      { method: "POST", path: "/api/sync/ndr" },
      response,
      vi.fn()
    );

    expect(logError).toHaveBeenCalledWith(
      "Unhandled application error",
      expect.objectContaining({
        message: "fetch failed",
        causeName: "Error",
        causeCode: "ENOTFOUND",
        causeMessage: "getaddrinfo ENOTFOUND api.example.test",
      })
    );
    expect(response.status).toHaveBeenCalledWith(500);
    expect(response.json).toHaveBeenCalledWith({ error: "Internal server error" });
  });
});
