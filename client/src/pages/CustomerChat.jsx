import { useState } from "react";
import { Send, Truck } from "lucide-react";
import { conversationService } from "../services/conversationService";
import MessageBubble from "../components/conversations/MessageBubble";

export default function CustomerChat() {
  const [awb, setAwb] = useState("");
  const [language, setLanguage] = useState("ENGLISH");
  const [conversationId, setConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleStart(e) {
    e.preventDefault();
    if (!awb.trim()) return;
    setError("");
    setBusy(true);
    try {
      const res = await conversationService.start(awb.trim(), language);
      setConversationId(res.conversationId);
      setStatus(res.status);
      setMessages(
        (res.messages || []).map((m, i) => ({
          id: `open-${i}`,
          sender: "AGENT",
          text: m.text,
          detectedLanguage: res.language,
          createdAt: new Date().toISOString(),
        }))
      );
    } catch (err) {
      setError(err.response?.data?.error || "AWB not found in local DB. Sync NDRs first.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSend(e) {
    e.preventDefault();
    if (!text.trim() || !conversationId) return;
    const msg = text.trim();
    setText("");
    setBusy(true);
    setMessages((prev) => [
      ...prev,
      { id: `c-${Date.now()}`, sender: "CUSTOMER", text: msg, createdAt: new Date().toISOString() },
    ]);
    try {
      const res = await conversationService.sendCustomerMessage(conversationId, msg);
      setStatus(res.status || status);
      const replies = (res.messages || []).map((m, i) => ({
        id: `a-${Date.now()}-${i}`,
        sender: "AGENT",
        text: m.text,
        detectedLanguage: res.outcome?.language,
        createdAt: new Date().toISOString(),
      }));
      setMessages((prev) => [...prev, ...replies]);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to send message.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl p-6">
      <h1 className="text-2xl font-bold text-slate-900">Customer Chat Simulator</h1>
      <p className="mt-1 text-sm text-slate-500">
        Test DeliverLoop AI in English, Hindi, Hinglish, or Tamil using any synced AWB.
      </p>

      {!conversationId ? (
        <form onSubmit={handleStart} className="mt-5 space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div>
            <label className="text-xs font-semibold uppercase text-slate-500">Shipment AWB</label>
            <input
              value={awb}
              onChange={(e) => setAwb(e.target.value)}
              placeholder="e.g. DLVFBD8100000"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-slate-500">Opening Language</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="ENGLISH">English</option>
              <option value="HINDI">Hindi</option>
              <option value="HINGLISH">Hinglish</option>
              <option value="TAMIL">Tamil</option>
            </select>
          </div>
          {error && <p className="text-xs text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-emerald-600 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {busy ? "Starting..." : "Start WhatsApp-Style Chat"}
          </button>
        </form>
      ) : (
        <div className="mt-5 flex h-[70vh] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between bg-slate-900 px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500">
                <Truck className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold">DeliverLoop Assistant</p>
                <p className="text-[11px] text-slate-300">{awb} · {status}</p>
              </div>
            </div>
            <button
              onClick={() => { setConversationId(null); setMessages([]); }}
              className="text-xs text-slate-300 hover:text-white"
            >
              New Chat
            </button>
          </div>
          <div className="flex-1 overflow-y-auto bg-slate-50 p-4">
            {messages.map((m) => (
              <MessageBubble key={m.id} message={m} />
            ))}
          </div>
          <form onSubmit={handleSend} className="flex gap-2 border-t border-slate-200 bg-white p-3">
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Try: Kal shaam ko delivery kar dena."
              className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              <Send className="h-4 w-4" /> Send
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
