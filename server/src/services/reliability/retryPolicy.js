import { setTimeout as sleep } from "node:timers/promises";

export function parseRetryAfter(value) {
  if (value === null || value === undefined || value === "") return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, 30000);
  }
  const dateMs = Date.parse(String(value));
  if (!Number.isNaN(dateMs)) {
    return Math.min(Math.max(0, dateMs - Date.now()), 30000);
  }
  return null;
}

export function getBackoff(attempt) {
  const base = Math.min(500 * 2 ** attempt, 8000);
  const jitter = Math.floor(Math.random() * 250);
  return base + jitter;
}

export async function waitBeforeRetry(attempt, retryAfter, sleepFn = sleep) {
  const delay = retryAfter !== null && retryAfter !== undefined ? retryAfter : getBackoff(attempt);
  await sleepFn(delay);
}
