import { CheckCircle2, Clock, AlertCircle, Activity, ShieldAlert } from "lucide-react";
import { formatDateTime } from "../../utils/format";

function getEventStyle(eventType = "") {
  if (eventType.includes("CONFIRMED") || eventType.includes("RECONCILED") || eventType.includes("RESOLVED")) {
    return { Icon: CheckCircle2, color: "text-emerald-600" };
  }
  if (eventType.includes("FAILED") || eventType.includes("OPTED_OUT")) {
    return { Icon: AlertCircle, color: "text-red-600" };
  }
  if (eventType.includes("RECONCILIATION_REQUIRED") || eventType.includes("STARTED")) {
    return { Icon: Clock, color: "text-amber-600" };
  }
  if (eventType.includes("TAKEOVER")) {
    return { Icon: ShieldAlert, color: "text-purple-600" };
  }
  return { Icon: Activity, color: "text-blue-600" };
}

export default function ShipmentTimeline({ events = [] }) {
  if (events.length === 0) {
    return <p className="text-sm text-slate-400">No timeline events recorded yet.</p>;
  }

  return (
    <div className="space-y-4">
      {events.map((event, idx) => {
        const { Icon, color } = getEventStyle(event.eventType);
        return (
          <div key={event.id || idx} className="flex gap-3">
            <div className="flex flex-col items-center">
              <Icon className={`h-5 w-5 shrink-0 ${color}`} />
              {idx < events.length - 1 && <div className="mt-1 h-full w-px bg-slate-200" />}
            </div>
            <div className="min-w-0 pb-3">
              <p className="text-sm font-medium text-slate-900">
                {String(event.eventType || "").replaceAll("_", " ")}
              </p>
              {event.description && <p className="mt-0.5 text-xs text-slate-600">{event.description}</p>}
              <p className="mt-1 text-[11px] text-slate-400">{formatDateTime(event.createdAt)}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
