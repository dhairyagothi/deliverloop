import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Package,
  MessageCircle,
  CheckCircle2,
  Truck,
  Clock,
  ShieldAlert,
  RefreshCw,
  AlertTriangle,
} from "lucide-react";
import MetricCard from "../components/dashboard/MetricCard";
import RecoveryChart from "../components/dashboard/RecoveryChart";
import NdrBreakdown from "../components/dashboard/NdrBreakdown";
import StatusBadge from "../components/ui/StatusBadge";
import { MetricSkeleton } from "../components/ui/Skeleton";
import { analyticsService } from "../services/analyticsService";
import { conversationService } from "../services/conversationService";
import { formatDateTime } from "../utils/format";

export default function Dashboard() {
  const [overview, setOverview] = useState(null);
  const [breakdown, setBreakdown] = useState([]);
  const [trends, setTrends] = useState([]);
  const [activity, setActivity] = useState([]);
  const [attention, setAttention] = useState([]);
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadAll() {
    try {
      setError("");
      const [ov, bd, tr, act, hl, convs] = await Promise.all([
        analyticsService.getOverview(),
        analyticsService.getNdrBreakdown(),
        analyticsService.getRecoveryTrends(),
        analyticsService.getRecentActivity(10),
        analyticsService.getSystemHealth(),
        conversationService.getAll({ limit: 30 }),
      ]);
      setOverview(ov);
      setBreakdown(bd.data || []);
      setTrends(tr.data || []);
      setActivity(act.data || []);
      setHealth(hl);
      setAttention(
        (convs.data || []).filter((c) =>
          ["ESCALATED", "HUMAN_TAKEOVER", "PENDING_ACTION"].includes(c.status)
        ).slice(0, 6)
      );
    } catch {
      setError("Unable to load dashboard metrics. Ensure the backend is running.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
    const timer = setInterval(loadAll, 15000);
    return () => clearInterval(timer);
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricSkeleton />
          <MetricSkeleton />
          <MetricSkeleton />
          <MetricSkeleton />
        </div>
      </div>
    );
  }

  if (error || !overview) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6">
        <p className="text-sm font-medium text-red-700">{error}</p>
        <button
          onClick={loadAll}
          className="mt-3 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Operations Overview</h1>
          <p className="mt-1 text-sm text-slate-500">
            Live database-backed NDR recovery metrics (auto-refreshes every 15s).
          </p>
        </div>
        <button
          onClick={loadAll}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50"
        >
          <RefreshCw className="h-4 w-4" />
          Refresh
        </button>
      </div>

      {/* Primary KPI row */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="Total NDRs" value={overview.totalNdrs} description="Unique shipments tracked" icon={Package} />
        <MetricCard
          title="Contacted"
          value={overview.contacted}
          description={`${overview.contactRate}% contact rate`}
          icon={MessageCircle}
        />
        <MetricCard
          title="Resolved"
          value={overview.resolved}
          description={`${overview.resolutionRate}% resolution rate`}
          icon={CheckCircle2}
          accent="text-emerald-600"
        />
        <MetricCard
          title="Confirmed Rescues"
          value={overview.confirmedRescues}
          description="Verified DELIVERED after NDR"
          icon={Truck}
          accent="text-emerald-600"
        />
      </div>

      {/* Secondary operational row */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Accepted TMS Actions</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{overview.acceptedRecoveryActions}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Pending / Reconciliation</p>
          <p className="mt-1 flex items-center gap-2 text-2xl font-bold text-amber-600">
            <Clock className="h-4 w-4" />
            {overview.pendingActions + overview.reconciliationRequired}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Human Takeovers</p>
          <p className="mt-1 flex items-center gap-2 text-2xl font-bold text-purple-600">
            <ShieldAlert className="h-4 w-4" />
            {overview.humanTakeovers}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Avg. Resolution Time</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {overview.averageResolutionMinutes !== null ? `${overview.averageResolutionMinutes}m` : "—"}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <RecoveryChart data={trends} />
        <NdrBreakdown data={breakdown} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
          <h3 className="mb-4 text-sm font-semibold text-slate-900">Recent Activity</h3>
          {activity.length === 0 ? (
            <p className="text-sm text-slate-400">No timeline events recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {activity.map((ev) => (
                <div key={ev.id} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                  <div className="min-w-0 truncate">
                    <Link
                      to={`/shipments/${encodeURIComponent(ev.awb || "")}`}
                      className="font-semibold text-blue-600 hover:underline"
                    >
                      {ev.awb}
                    </Link>
                    <span className="ml-2 text-slate-700">{ev.eventType.replaceAll("_", " ")}</span>
                  </div>
                  <span className="shrink-0 text-xs text-slate-400">{formatDateTime(ev.createdAt)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              <h3 className="text-sm font-semibold text-slate-900">Attention Queue</h3>
            </div>
            {attention.length === 0 ? (
              <p className="text-xs text-slate-400">All caught up! No urgent conversations right now.</p>
            ) : (
              <div className="space-y-2">
                {attention.map((c) => (
                  <Link
                    key={c.id}
                    to={`/conversations/${c.id}`}
                    className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs transition hover:border-blue-200 hover:bg-blue-50/40"
                  >
                    <span className="font-semibold text-slate-800">{c.shipment?.awb}</span>
                    <StatusBadge status={c.status} />
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="mb-3 text-sm font-semibold text-slate-900">System Health</h3>
            {health && (
              <div className="space-y-2.5 text-xs">
                {[
                  ["Application", health.application?.status],
                  ["Database", health.database?.status],
                  ["TMS Sandbox", health.tms?.status],
                  ["AI Engine", health.aiProvider?.status],
                ].map(([label, st]) => (
                  <div key={label} className="flex items-center justify-between">
                    <span className="text-slate-600">{label}</span>
                    <StatusBadge status={st} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
