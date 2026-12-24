const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/**
 * Returns the current date parts in Asia/Kolkata (IST) as { year, month, day, dayOfWeek }.
 */
export function getIstDateParts(now = new Date()) {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  return {
    year: ist.getUTCFullYear(),
    month: ist.getUTCMonth() + 1,
    day: ist.getUTCDate(),
    dayOfWeek: ist.getUTCDay(), // 0 = Sunday
  };
}

export function formatIstDateOffset(dayOffset, now = new Date()) {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  ist.setUTCDate(ist.getUTCDate() + dayOffset);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, "0");
  const d = String(ist.getUTCDate()).padStart(2, "0");
  return {
    date: `${y}-${m}-${d}`,
    dayOfWeek: ist.getUTCDay(),
    isSunday: ist.getUTCDay() === 0,
  };
}

/**
 * Extracts a relative day offset (0=today, 1=tomorrow, 2=day after, 3=+3 days)
 * from English, Hindi, Hinglish, or Tamil text.
 */
export function extractDayOffset(text) {
  const s = String(text || "").toLowerCase();

  // Check day-after-tomorrow BEFORE tomorrow (e.g., "நாளை மறுநாள்" contains "நாளை").
  if (
    /\bday\s+after\s+tomorrow\b/.test(s) ||
    /\bday\s+after\b/.test(s) ||
    /\bparso\b|\bparson\b/.test(s) ||
    /परसों/.test(s) ||
    /நாளை\s*மறுநாள்|மறுநாள்/.test(s)
  ) {
    return 2;
  }

  if (
    /\bin\s*3\s*days?\b|\bthree\s*days?\b|\bteen\s*din\b/.test(s) ||
    /तीन\s*दिन/.test(s) ||
    /3\s*நாள்|மூன்று\s*நாள்/.test(s)
  ) {
    return 3;
  }

  if (
    /\btomorrow\b|\bkal\b|\bnext\s+day\b/.test(s) ||
    /कल/.test(s) ||
    /நாளை/.test(s)
  ) {
    return 1;
  }

  if (
    /\btoday\b|\baaj\b|\btonight\b/.test(s) ||
    /आज/.test(s) ||
    /இன்று/.test(s)
  ) {
    return 0;
  }

  return null;
}

/**
 * Extracts preferred delivery slot ("morning" | "afternoon" | "evening")
 * from English, Hindi, Hinglish, or Tamil text.
 */
export function extractSlot(text) {
  const s = String(text || "").toLowerCase();

  if (
    /\bmorning\b|\bsubah\b|\bsavere\b|\b9\s*am\b|\b10\s*am\b|\b11\s*am\b/.test(s) ||
    /सुबह|सवेरे/.test(s) ||
    /காலை/.test(s)
  ) {
    return "morning";
  }

  if (
    /\bafternoon\b|\bdopahar\b|\bdophar\b|\bnoon\b|\b12\s*pm\b|\b1\s*pm\b|\b2\s*pm\b|\b3\s*pm\b/.test(s) ||
    /दोपहर/.test(s) ||
    /மதியம்|பிற்பகல்/.test(s)
  ) {
    return "afternoon";
  }

  if (
    /\bevening\b|\bshaam\b|\bsham\b|\bnight\b|\b5\s*pm\b|\b6\s*pm\b|\b7\s*pm\b|\b8\s*pm\b/.test(s) ||
    /शाम|सांय|रात/.test(s) ||
    /மாலை|இரவு/.test(s)
  ) {
    return "evening";
  }

  return null;
}

/**
 * Validates whether a requested YYYY-MM-DD date is within [today..today+3] IST and not Sunday.
 */
export function validateReattemptDate(dateStr, now = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || ""))) {
    return { valid: false, reason: "INVALID_FORMAT" };
  }
  const [y, m, d] = dateStr.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1, d));
  if (target.getUTCDay() === 0) {
    return { valid: false, reason: "SUNDAY_NOT_ALLOWED" };
  }

  const today = formatIstDateOffset(0, now);
  const maxDay = formatIstDateOffset(3, now);
  if (dateStr < today.date || dateStr > maxDay.date) {
    return { valid: false, reason: "OUT_OF_RANGE" };
  }
  return { valid: true, reason: null };
}

/**
 * Returns the nearest valid non-Sunday date if dayOffset lands on Sunday (within 0..3).
 */
export function resolveReattemptDateFromOffset(dayOffset, now = new Date()) {
  if (dayOffset === null || dayOffset === undefined) return null;
  const clamped = Math.max(0, Math.min(3, dayOffset));
  let candidate = formatIstDateOffset(clamped, now);
  let resolvedOffset = clamped;

  if (candidate.isSunday) {
    if (clamped < 3) {
      resolvedOffset = clamped + 1;
      candidate = formatIstDateOffset(resolvedOffset, now);
    } else {
      resolvedOffset = clamped - 1;
      candidate = formatIstDateOffset(resolvedOffset, now);
    }
    return {
      date: candidate.date,
      dayOffset: resolvedOffset,
      adjustedFromSunday: true,
      originalDayOffset: dayOffset,
    };
  }

  return {
    date: candidate.date,
    dayOffset: resolvedOffset,
    adjustedFromSunday: false,
    originalDayOffset: dayOffset,
  };
}
