const statusStyles = {
  RESOLVED: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  SUCCEEDED: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  REATTEMPT_SCHEDULED: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  DELIVERED: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  HEALTHY: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  ACTIVE: "bg-blue-50 text-blue-700 ring-blue-600/20",
  CONFIGURED: "bg-blue-50 text-blue-700 ring-blue-600/20",
  HYBRID_DETERMINISTIC: "bg-indigo-50 text-indigo-700 ring-indigo-600/20",
  PENDING: "bg-amber-50 text-amber-700 ring-amber-600/20",
  PENDING_ACTION: "bg-amber-50 text-amber-700 ring-amber-600/20",
  IN_PROGRESS: "bg-amber-50 text-amber-700 ring-amber-600/20",
  WAITING_FOR_CUSTOMER: "bg-amber-50 text-amber-700 ring-amber-600/20",
  COLLECTING_DETAILS: "bg-amber-50 text-amber-700 ring-amber-600/20",
  COLLECTING: "bg-amber-50 text-amber-700 ring-amber-600/20",
  AWAITING_CONFIRMATION: "bg-amber-50 text-amber-700 ring-amber-600/20",
  RECONCILIATION_REQUIRED: "bg-orange-50 text-orange-700 ring-orange-600/20",
  DEGRADED: "bg-orange-50 text-orange-700 ring-orange-600/20",
  FAILED: "bg-red-50 text-red-700 ring-red-600/20",
  UNHEALTHY: "bg-red-50 text-red-700 ring-red-600/20",
  RTO: "bg-red-50 text-red-700 ring-red-600/20",
  ESCALATED: "bg-purple-50 text-purple-700 ring-purple-600/20",
  HUMAN_TAKEOVER: "bg-purple-50 text-purple-700 ring-purple-600/20",
  OPTED_OUT: "bg-slate-100 text-slate-600 ring-slate-500/20",
  CLOSED: "bg-slate-100 text-slate-600 ring-slate-500/20",
};

export default function StatusBadge({ status }) {
  const key = String(status || "UNKNOWN").toUpperCase();
  const style = statusStyles[key] ?? "bg-slate-100 text-slate-600 ring-slate-500/20";
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${style}`}>
      {key.replaceAll("_", " ")}
    </span>
  );
}
