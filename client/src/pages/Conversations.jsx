import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { conversationService } from "../services/conversationService";
import { formatDateTime, formatReason, statusBadgeClass } from "../utils/format";

const FILTERS = ["", "ACTIVE", "WAITING_FOR_CUSTOMER", "RESOLVED", "ESCALATED", "HUMAN_TAKEOVER", "OPTED_OUT"];

export default function Conversations() {
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const res = await conversationService.getAll(status ? { status } : {});
      setItems(res.data || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, [status]);

  return (
    <div className="space-y-5 p-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Conversations</h1>
        <p className="mt-1 text-sm text-slate-500">Monitor AI conversations and take over escalated cases.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f || "ALL"}
            onClick={() => setStatus(f)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
              status === f
                ? "bg-blue-600 text-white"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            {f ? f.replaceAll("_", " ") : "All"}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">AWB</th>
              <th className="px-4 py-3">NDR Reason</th>
              <th className="px-4 py-3">Language</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Control</th>
              <th className="px-4 py-3">Messages</th>
              <th className="px-4 py-3">Updated</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={8} className="p-8 text-center text-slate-400">Loading conversations...</td></tr>
            ) : items.length === 0 ? (
              <tr><td colSpan={8} className="p-8 text-center text-slate-400">No conversations found.</td></tr>
            ) : (
              items.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-900">{c.shipment?.awb}</td>
                  <td className="px-4 py-3 text-slate-700">{formatReason(c.shipment?.latestNdrReason)}</td>
                  <td className="px-4 py-3 text-slate-600">{c.language || "—"}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ${statusBadgeClass(c.status)}`}>
                      {c.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${c.controlMode === "HUMAN" ? "bg-purple-100 text-purple-700" : "bg-blue-50 text-blue-700"}`}>
                      {c.controlMode}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{c._count?.messages ?? 0}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(c.lastMessageAt)}</td>
                  <td className="px-4 py-3 text-right">
                    <Link to={`/conversations/${c.id}`} className="font-medium text-blue-600 hover:underline">
                      Open
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
