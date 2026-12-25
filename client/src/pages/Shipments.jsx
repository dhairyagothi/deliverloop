import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Search, RefreshCw } from "lucide-react";
import { shipmentService } from "../services/shipmentService";
import { formatDateTime, formatReason, statusBadgeClass } from "../utils/format";

const REASONS = [
  "CUSTOMER_NOT_REACHABLE",
  "ADDRESS_ISSUE",
  "FUTURE_DELIVERY_REQUESTED",
  "CUSTOMER_REFUSED",
  "COD_NOT_READY",
];

export default function Shipments() {
  const [shipments, setShipments] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState("");
  const [reason, setReason] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const res = await shipmentService.getAll({
        page,
        limit: 15,
        ...(q.trim() ? { q: q.trim() } : {}),
        ...(reason ? { reason } : {}),
        ...(status ? { status } : {}),
      });
      setShipments(res.data || []);
      setTotal(res.total || 0);
      setTotalPages(Math.max(1, res.totalPages || 1));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [page, reason, status]);

  async function handleSync() {
    setSyncing(true);
    try {
      await shipmentService.syncNdr(1);
      await load();
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className="space-y-5 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Shipments</h1>
          <p className="mt-1 text-sm text-slate-500">{total} unique NDR shipments tracked in database.</p>
        </div>
        <button
          onClick={handleSync}
          disabled={syncing}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
          {syncing ? "Syncing TMS..." : "Sync NDR Page"}
        </button>
      </div>

      <div className="flex flex-wrap gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && (setPage(1), load())}
            placeholder="Search AWB and press Enter..."
            className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>
        <select
          value={reason}
          onChange={(e) => { setReason(e.target.value); setPage(1); }}
          className="rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
        >
          <option value="">All NDR Reasons</option>
          {REASONS.map((r) => (
            <option key={r} value={r}>{formatReason(r)}</option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => { setStatus(e.target.value); setPage(1); }}
          className="rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
        >
          <option value="">All Statuses</option>
          <option value="NDR">NDR</option>
          <option value="REATTEMPT_SCHEDULED">Reattempt Scheduled</option>
          <option value="DELIVERED">Delivered</option>
          <option value="RTO">RTO</option>
        </select>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">AWB</th>
              <th className="px-4 py-3">Brand</th>
              <th className="px-4 py-3">NDR Reason</th>
              <th className="px-4 py-3">Payment</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Conversation</th>
              <th className="px-4 py-3">Updated</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={8} className="p-8 text-center text-slate-400">Loading shipments...</td></tr>
            ) : shipments.length === 0 ? (
              <tr><td colSpan={8} className="p-8 text-center text-slate-400">No shipments found.</td></tr>
            ) : (
              shipments.map((s) => {
                const latestConv = s.conversations?.[0];
                return (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-900">{s.awb}</td>
                    <td className="px-4 py-3 text-slate-600">{s.brand || "—"}</td>
                    <td className="px-4 py-3 text-slate-700">{formatReason(s.latestNdrReason)}</td>
                    <td className="px-4 py-3 text-slate-600">{s.paymentMode || "—"}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ${statusBadgeClass(s.shipmentStatus)}`}>
                        {s.shipmentStatus || "NDR"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {latestConv ? (
                        <Link
                          to={`/conversations/${latestConv.id}`}
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ${statusBadgeClass(latestConv.status)}`}
                        >
                          {latestConv.status}
                        </Link>
                      ) : (
                        <span className="text-xs text-slate-400">Not started</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(s.updatedAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        to={`/shipments/${encodeURIComponent(s.awb)}`}
                        className="font-medium text-blue-600 hover:underline"
                      >
                        View
                      </Link>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-sm text-slate-600">
        <span>Page {page} of {totalPages}</span>
        <div className="flex gap-2">
          <button
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 disabled:opacity-40"
          >
            Previous
          </button>
          <button
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
