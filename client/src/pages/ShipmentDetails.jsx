import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Copy, MessageSquarePlus } from "lucide-react";
import { toast } from "sonner";
import { shipmentService } from "../services/shipmentService";
import { conversationService } from "../services/conversationService";
import ShipmentTimeline from "../components/shipments/ShipmentTimeline";
import StatusBadge from "../components/ui/StatusBadge";
import { formatDateTime, formatReason } from "../utils/format";

export default function ShipmentDetails() {
  const { awb } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const res = await shipmentService.getByAwb(awb);
      setData(res);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [awb]);

  async function handleStartChat() {
    setStarting(true);
    try {
      const conv = await conversationService.start(awb);
      toast.success("Recovery conversation started");
      navigate(`/conversations/${conv.conversationId}`);
    } catch {
      toast.error("Unable to start conversation");
    } finally {
      setStarting(false);
    }
  }

  function handleCopy() {
    navigator.clipboard?.writeText(awb);
    toast.success(`Copied ${awb}`);
  }

  if (loading) return <div className="p-4 text-sm text-slate-500">Loading shipment details...</div>;
  if (!data?.shipment) return <div className="p-4 text-sm text-red-600">Shipment {awb} not found.</div>;

  const { shipment } = data;
  const actions = shipment.operationalActions || [];
  const timeline = shipment.timelineEvents || [];
  const latestAction = actions[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/shipments" className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to shipments
          </Link>
          <div className="mt-1 flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{shipment.awb}</h1>
            <button
              type="button"
              onClick={handleCopy}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
              aria-label="Copy AWB"
            >
              <Copy className="h-4 w-4" />
            </button>
            <StatusBadge status={shipment.shipmentStatus || "NDR"} />
          </div>
          <p className="text-sm text-slate-500">{shipment.brand} · {formatReason(shipment.latestNdrReason)}</p>
        </div>
        <button
          onClick={handleStartChat}
          disabled={starting}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
        >
          <MessageSquarePlus className="h-4 w-4" />
          {starting ? "Starting..." : "Start Recovery Chat"}
        </button>
      </div>

      {latestAction && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 shadow-sm">
          <div className="text-sm">
            <span className="font-medium text-slate-500">Latest TMS Action:</span>{" "}
            <span className="font-semibold text-slate-900">{latestAction.actionType.replaceAll("_", " ")}</span>
          </div>
          <StatusBadge status={latestAction.status} />
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Shipment Status", shipment.shipmentStatus || "NDR"],
          ["Payment Mode", `${shipment.paymentMode || "COD"}${shipment.codAmount ? ` (₹${shipment.codAmount})` : ""}`],
          ["City / Pincode", `${shipment.city || "—"} ${shipment.pincode || ""}`],
          ["Opt-Out (STOP)", shipment.optedOut ? "YES" : "NO"],
        ].map(([label, val]) => (
          <div key={label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium text-slate-500">{label}</p>
            <p className="mt-1 text-lg font-semibold text-slate-900">{val}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-sm font-semibold text-slate-900">Operational Actions (TMS Write-backs)</h2>
          {actions.length === 0 ? (
            <p className="text-sm text-slate-400">No TMS write-back actions executed yet.</p>
          ) : (
            <div className="space-y-3">
              {actions.map((a) => (
                <div key={a.id} className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-800">{a.actionType}</span>
                    <StatusBadge status={a.status} />
                  </div>
                  <p className="mt-1 truncate font-mono text-[11px] text-slate-500">Key: {a.idempotencyKey}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Retries: {a.retryCount} · {formatDateTime(a.createdAt)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-sm font-semibold text-slate-900">Shipment Timeline</h2>
          <ShipmentTimeline events={timeline} />
        </div>
      </div>
    </div>
  );
}
