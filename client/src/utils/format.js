export function formatDateTime(value) {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatTime(value) {
  if (!value) return "";
  return new Date(value).toLocaleTimeString("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatReason(reason) {
  if (!reason) return "Unknown";
  return String(reason)
    .toLowerCase()
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export function statusBadgeClass(status) {
  const s = String(status || "").toUpperCase();
  if (["RESOLVED", "SUCCEEDED", "REATTEMPT_SCHEDULED", "DELIVERED", "HEALTHY"].includes(s)) {
    return "bg-emerald-50 text-emerald-700 ring-emerald-200";
  }
  if (["PENDING", "PENDING_ACTION", "IN_PROGRESS", "WAITING_FOR_CUSTOMER", "COLLECTING_DETAILS", "RECONCILIATION_REQUIRED"].includes(s)) {
    return "bg-amber-50 text-amber-700 ring-amber-200";
  }
  if (["FAILED", "OPTED_OUT", "ESCALATED", "HUMAN_TAKEOVER", "UNHEALTHY", "RTO"].includes(s)) {
    return "bg-red-50 text-red-700 ring-red-200";
  }
  return "bg-slate-100 text-slate-700 ring-slate-200";
}
