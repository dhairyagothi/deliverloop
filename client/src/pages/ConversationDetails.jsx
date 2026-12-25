import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ShieldAlert, Send, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { conversationService } from "../services/conversationService";
import MessageBubble from "../components/conversations/MessageBubble";
import StatusBadge from "../components/ui/StatusBadge";
import ConfirmModal from "../components/ui/Modal";
import { formatDateTime, formatReason } from "../utils/format";

export default function ConversationDetails() {
  const { id } = useParams();
  const [conv, setConv] = useState(null);
  const [loading, setLoading] = useState(true);
  const [replyText, setReplyText] = useState("");
  const [reason, setReason] = useState("Manual operator assistance");
  const [confirmTakeover, setConfirmTakeover] = useState(false);
  const [confirmRelease, setConfirmRelease] = useState(false);
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      const res = await conversationService.getById(id);
      setConv(res.conversation);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [id]);

  async function handleTakeover() {
    setBusy(true);
    try {
      await conversationService.takeover(id, reason);
      toast.info("Conversation assigned to operator. AI responses paused.");
      setConfirmTakeover(false);
      await load();
    } catch (e) {
      toast.error(e.response?.data?.error || "Unable to take over conversation.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRelease() {
    setBusy(true);
    try {
      await conversationService.release(id);
      toast.success("Control returned to DeliverLoop AI.");
      setConfirmRelease(false);
      await load();
    } catch (e) {
      toast.error(e.response?.data?.error || "Unable to release conversation.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSendOperator(e) {
    e.preventDefault();
    if (!replyText.trim()) return;
    try {
      await conversationService.sendOperatorMessage(id, replyText.trim());
      setReplyText("");
      await load();
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to send operator message.");
    }
  }

  if (loading) return <div className="p-4 text-sm text-slate-500">Loading conversation...</div>;
  if (!conv) return <div className="p-4 text-sm text-red-600">Conversation not found.</div>;

  const latestOutcome = conv.outcomes?.[0];
  const isHuman = conv.controlMode === "HUMAN";
  const isTerminal = ["RESOLVED", "CLOSED", "OPTED_OUT"].includes(conv.status);

  return (
    <div>
      <ConfirmModal
        open={confirmTakeover}
        title="Take over conversation?"
        description="Automated AI responses and follow-up reminders will be paused while you control this conversation."
        confirmLabel="Confirm Takeover"
        variant="purple"
        busy={busy}
        onConfirm={handleTakeover}
        onCancel={() => setConfirmTakeover(false)}
      />
      <ConfirmModal
        open={confirmRelease}
        title="Release conversation to AI?"
        description="Control will return to DeliverLoop AI because this conversation is still eligible for automation."
        confirmLabel="Release Control"
        busy={busy}
        onConfirm={handleRelease}
        onCancel={() => setConfirmRelease(false)}
      />

      <Link to="/conversations" className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to conversations
      </Link>

      <div className="mt-3 grid gap-5 lg:grid-cols-12">
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Shipment</p>
            <Link to={`/shipments/${encodeURIComponent(conv.shipment?.awb || "")}`} className="mt-1 block text-lg font-bold text-blue-600 hover:underline">
              {conv.shipment?.awb}
            </Link>
            <p className="text-xs text-slate-500">{conv.shipment?.brand} · {conv.shipment?.city}</p>
          </div>
          <div className="space-y-2.5 border-t border-slate-100 pt-3 text-xs">
            <div className="flex items-center justify-between"><span className="text-slate-500">Status</span><StatusBadge status={conv.status} /></div>
            <div className="flex items-center justify-between"><span className="text-slate-500">Control</span><span className="font-semibold text-slate-800">{conv.controlMode}</span></div>
            <div className="flex items-center justify-between"><span className="text-slate-500">Language</span><span className="font-medium">{conv.language || "—"}</span></div>
            <div className="flex items-center justify-between"><span className="text-slate-500">NDR Reason</span><span className="font-medium">{formatReason(conv.shipment?.latestNdrReason)}</span></div>
            <div className="flex items-center justify-between"><span className="text-slate-500">Reminders</span><span className="font-medium">{conv.reminderCount} / 1</span></div>
            <div className="flex items-center justify-between"><span className="text-slate-500">Started</span><span className="text-slate-600">{formatDateTime(conv.startedAt)}</span></div>
          </div>
        </div>

        <div className="flex h-[70vh] flex-col rounded-xl border border-slate-200 bg-white shadow-sm lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
            <h2 className="text-sm font-semibold text-slate-900">Conversation Transcript</h2>
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${isHuman ? "bg-purple-100 text-purple-700" : "bg-blue-50 text-blue-700"}`}>
              {isHuman ? "Operator Active" : "AI Active"}
            </span>
          </div>
          <div className="flex-1 overflow-y-auto p-4">
            {(conv.messages || []).map((m) => (
              <MessageBubble key={m.id} message={m} />
            ))}
          </div>
          {isHuman && (
            <form onSubmit={handleSendOperator} className="flex gap-2 border-t border-slate-100 p-3">
              <input
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Type operator message..."
                className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                <Send className="h-4 w-4" /> Send
              </button>
            </form>
          )}
        </div>

        <div className="space-y-4 lg:col-span-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-900">AI Extracted Outcome</h3>
            {latestOutcome ? (
              <div className="mt-3 space-y-2 text-xs">
                <div className="flex items-center justify-between"><span className="text-slate-500">Intent</span><span className="font-semibold text-slate-900">{latestOutcome.intent}</span></div>
                <div className="flex items-center justify-between"><span className="text-slate-500">Status</span><StatusBadge status={latestOutcome.status} /></div>
                {latestOutcome.structuredData && (
                  <pre className="mt-2 max-h-40 overflow-auto rounded-lg bg-slate-50 p-2 text-[11px] text-slate-700">
                    {JSON.stringify(latestOutcome.structuredData, null, 2)}
                  </pre>
                )}
              </div>
            ) : (
              <p className="mt-2 text-xs text-slate-400">No structured outcome extracted yet.</p>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <ShieldAlert className={`h-4 w-4 ${isHuman ? "text-purple-600" : "text-blue-600"}`} />
              <h3 className="text-sm font-semibold text-slate-900">Conversation Control</h3>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {isHuman
                ? "AI is paused. Operator owns this conversation."
                : "DeliverLoop AI is actively managing this conversation."}
            </p>

            {!isHuman && !isTerminal && (
              <div className="mt-3 space-y-2">
                <input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                  placeholder="Reason for takeover"
                />
                <button
                  onClick={() => setConfirmTakeover(true)}
                  className="w-full rounded-lg bg-purple-600 px-4 py-2 text-sm font-medium text-white hover:bg-purple-700"
                >
                  Take Over Conversation
                </button>
              </div>
            )}

            {isHuman && (
              <button
                onClick={() => setConfirmRelease(true)}
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-4 w-4" /> Release Control to AI
              </button>
            )}

            {isTerminal && (
              <p className="mt-3 rounded-lg bg-slate-50 p-2 text-xs text-slate-500">
                Terminal state ({conv.status}): automation cannot be resumed.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
