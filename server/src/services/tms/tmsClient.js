import defaultLimiter from "./rateLimiter.js";
import { executeWithRetry, RETRYABLE_STATUS_CODES } from "./retryHandler.js";

export class TmsError extends Error {
  constructor(message, { status, retryAfter, body, code } = {}) {
    super(message);
    this.name = "TmsError";
    this.status = status;
    this.retryAfter = retryAfter ?? null;
    this.body = body ?? null;
    this.code = code ?? null;
  }
}

export class AmbiguousWriteError extends Error {
  constructor(message, { cause } = {}) {
    super(message);
    this.name = "AmbiguousWriteError";
    this.cause = cause ?? null;
  }
}

export class TmsClient {
  constructor({
    baseURL,
    apiKey,
    authHeaderName = "Authorization",
    authPrefix = "Bearer ",
    fetchImpl = fetch,
    limiter = defaultLimiter,
    timeoutMs = 15000,
    sleepFn,
  }) {
    if (!baseURL || !apiKey) {
      throw new Error("Missing TMS configuration: baseURL and apiKey are required");
    }
    this.baseURL = baseURL;
    this.apiKey = apiKey;
    this.authHeaderName = authHeaderName;
    this.authPrefix = authPrefix;
    this.fetchImpl = fetchImpl;
    this.limiter = limiter;
    this.timeoutMs = timeoutMs;
    this.sleepFn = sleepFn;
  }

  async request(
    path,
    {
      method = "GET",
      body,
      headers = {},
      maxRetries = 3,
      idempotencyKey,
      allowWriteRetry = false,
    } = {}
  ) {
    const url = new URL(path, this.baseURL);
    const requestMethod = method.toUpperCase();
    const isRead = requestMethod === "GET" || requestMethod === "HEAD";

    // When retrying writes via Action Executor, callers MUST supply an Idempotency-Key.
    if (!isRead && allowWriteRetry && !idempotencyKey) {
      throw new Error("Retrying operational writes requires an Idempotency-Key");
    }

    const requestHeaders = {
      Accept: "application/json",
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      [this.authHeaderName]: `${this.authPrefix}${this.apiKey}`,
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
      ...headers,
    };

    const serializedBody = body === undefined ? undefined : JSON.stringify(body);

    const scheduleCall = async () => {
      let response;
      try {
        response = await this.fetchImpl(url, {
          method: requestMethod,
          headers: requestHeaders,
          body: serializedBody,
          signal: AbortSignal.timeout(this.timeoutMs),
        });
      } catch (networkErr) {
        if (!isRead) {
          // A write may have succeeded even if the response was lost / timed out.
          throw new AmbiguousWriteError("TMS write outcome is uncertain", {
            cause: networkErr,
          });
        }
        throw networkErr;
      }

      const responseText = await response.text();
      let data = null;
      if (responseText) {
        try {
          data = JSON.parse(responseText);
        } catch {
          data = responseText;
        }
      }

      if (!response.ok) {
        throw new TmsError(`TMS request failed with status ${response.status}`, {
          status: response.status,
          retryAfter: response.headers?.get?.("retry-after") ?? null,
          body: data,
        });
      }

      return data;
    };

    return executeWithRetry(
      () => (this.limiter ? this.limiter.schedule(scheduleCall) : scheduleCall()),
      {
        maxRetries: isRead || allowWriteRetry ? maxRetries : 0,
        sleepFn: this.sleepFn,
        isRetryable: (error) => {
          if (error instanceof AmbiguousWriteError) {
            return false; // Always hand off to reconciliationService!
          }
          if (error instanceof TmsError) {
            return RETRYABLE_STATUS_CODES.has(error.status);
          }
          return isRead && (error?.name === "TimeoutError" || error?.name === "TypeError");
        },
      }
    );
  }

  get(path, options = {}) {
    return this.request(path, { ...options, method: "GET" });
  }

  post(path, body, options = {}) {
    return this.request(path, { ...options, method: "POST", body });
  }
}
