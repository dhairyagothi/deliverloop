import { setTimeout as sleep } from "node:timers/promises";

export const RETRYABLE_STATUS_CODES = new Set([408, 429, 500, 502, 503, 504]);

export function parseRetryAfterMs(retryAfter) {
  if (retryAfter === null || retryAfter === undefined || retryAfter === "") {
    return null;
  }
  const seconds = Number(retryAfter);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, 30000);
  }
  const dateMs = Date.parse(String(retryAfter));
  if (!Number.isNaN(dateMs)) {
    return Math.min(Math.max(0, dateMs - Date.now()), 30000);
  }
  return null;
}

export function getRetryDelay(attempt, retryAfter) {
  const retryAfterMs = parseRetryAfterMs(retryAfter);
  if (retryAfterMs !== null) {
    return retryAfterMs;
  }
  const backoff = Math.min(500 * 2 ** attempt, 8000);
  const jitter = Math.floor(Math.random() * 250);
  return backoff + jitter;
}

export async function executeWithRetry(
  operation,
  {
    maxRetries = 3,
    isRetryable = () => false,
    sleepFn = sleep,
    delayFn = getRetryDelay,
  } = {}
) {
  let lastError;
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      return await operation(attempt);
    } catch (error) {
      lastError = error;
      if (attempt === maxRetries || !isRetryable(error)) {
        throw error;
      }
      const delay = delayFn(attempt, error?.retryAfter);
      await sleepFn(delay);
    }
  }
  throw lastError;
}
