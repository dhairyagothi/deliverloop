const TIMEZONE = "Asia/Kolkata";

export function getTodayInIST(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function addDays(dateString, days) {
  const [year, month, day] = dateString.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

/**
 * Validates that `date` is a real YYYY-MM-DD calendar date within
 * [today, today + 3 days] in IST (Asia/Kolkata), and NOT a Sunday.
 */
export function validateReattemptDate(date, now = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || ""))) {
    throw new Error("Date must be YYYY-MM-DD");
  }

  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw new Error("Invalid calendar date");
  }

  const today = getTodayInIST(now);
  const lastAllowed = addDays(today, 3);

  if (date < today || date > lastAllowed) {
    throw new Error(`Date must be between ${today} and ${lastAllowed} (IST)`);
  }

  if (parsed.getUTCDay() === 0) {
    throw new Error("Sunday reattempts are not permitted");
  }

  return true;
}

export function validateReattemptSlot(slot) {
  const allowed = ["morning", "afternoon", "evening"];
  if (!allowed.includes(slot)) {
    throw new Error("Invalid delivery slot");
  }
  return true;
}
