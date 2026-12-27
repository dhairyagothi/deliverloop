import { useRef, useState } from "react";
import { Check, Clock3, Send, ShieldCheck, Truck } from "lucide-react";
import { conversationService } from "../services/conversationService";
import MessageBubble from "../components/conversations/MessageBubble";

const SLOTS = [
  { id: "SLOT_MORNING", label: "Morning" },
  { id: "SLOT_AFTERNOON", label: "Afternoon" },
  { id: "SLOT_EVENING", label: "Evening" },
];

function getEligibleDates() {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const [year, month, day] = [values.year, values.month, values.day].map(Number);
  const today = new Date(Date.UTC(year, month - 1, day));

  return [0, 1, 2, 3]
    .map((offset) => {
      const date = new Date(today);
      date.setUTCDate(date.getUTCDate() + offset);
      if (date.getUTCDay() === 0) return null;
      const value = date.toISOString().slice(0, 10);
      const label =
        offset === 0
          ? "Today"
          : new Intl.DateTimeFormat("en-IN", {
              timeZone: "Asia/Kolkata",
              weekday: "long",
              day: "numeric",
              month: "short",
            }).format(date);
      return { id: `DATE_${offset}`, date: value, label };
    })
    .filter(Boolean);
}

function QuickReplies({ options, onSelect, active, busy }) {
  if (!options?.length) return null;
  return (
    <div className="ml-2 mt-2 flex max-w-[90%] flex-wrap gap-2" aria-label="Quick replies">
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          disabled={busy || option.disabled}
          aria-pressed={active === option.id}
          onClick={() => onSelect(option.id)}
          className={`rounded-full border px-3.5 py-2 text-sm font-medium transition ${
            active === option.id
              ? "border-emerald-600 bg-emerald-600 text-white"
              : "border-emerald-200 bg-white text-emerald-900 hover:border-emerald-400 hover:bg-emerald-50"
          } disabled:cursor-not-allowed disabled:opacity-40`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function DeliveryDatePicker({ onSelect, active, busy }) {
  return (
    <QuickReplies
      options={getEligibleDates().map((date) => ({ ...date, label: date.label }))}
      onSelect={onSelect}
      active={active}
      busy={busy}
    />
  );
}

function DeliverySlotPicker({ onSelect, active, busy }) {
  return <QuickReplies options={SLOTS} onSelect={onSelect} active={active} busy={busy} />;
}

function AddressForm({ onSubmit, busy }) {
  const [fields, setFields] = useState({ line1: "", landmark: "", city: "", pincode: "" });
  const update = (name) => (event) =>
    setFields((current) => ({ ...current, [name]: event.target.value }));

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(fields);
      }}
      className="ml-2 mt-3 grid max-w-[min(100%,28rem)] gap-3 rounded-2xl border border-emerald-100 bg-white p-4 shadow-sm"
    >
      <p className="text-sm font-semibold text-slate-800">Where should we deliver?</p>
      <label className="grid gap-1 text-xs font-medium text-slate-600">
        House / Flat / Street
        <input required minLength={3} maxLength={200} value={fields.line1} onChange={update("line1")} className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500" />
      </label>
      <label className="grid gap-1 text-xs font-medium text-slate-600">
        Landmark
        <input required minLength={2} maxLength={150} value={fields.landmark} onChange={update("landmark")} className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500" />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="grid gap-1 text-xs font-medium text-slate-600">
          City
          <input required minLength={2} maxLength={100} value={fields.city} onChange={update("city")} className="min-w-0 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500" />
        </label>
        <label className="grid gap-1 text-xs font-medium text-slate-600">
          Pincode
          <input required inputMode="numeric" pattern="[1-9][0-9]{5}" maxLength={6} value={fields.pincode} onChange={update("pincode")} className="min-w-0 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500" />
        </label>
      </div>
      <button disabled={busy} className="rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
        Preview address
      </button>
    </form>
  );
}

function ConfirmationCard({
  confirmation,
  onConfirm,
  onEditDate,
  onEditTime,
  onCancel,
  busy,
  confirmDisabled,
}) {
  const address = confirmation.address;
  const isReschedule = confirmation.intent === "RESCHEDULE_DELIVERY";
  return (
    <section className="ml-2 mt-3 max-w-[min(100%,28rem)] rounded-2xl border border-emerald-200 bg-white p-4 shadow-md" aria-label="Confirm your request">
      <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
        <ShieldCheck className="h-5 w-5 text-emerald-600" />
        Confirm your delivery request
      </div>
      {isReschedule ? (
        <div className="my-4 grid grid-cols-2 gap-3 rounded-xl bg-emerald-50 p-3">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Date</p>
            <p className="mt-1 text-sm font-semibold text-slate-900">{confirmation.date || "Select a date"}</p>
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Time</p>
            <p className="mt-1 text-sm font-semibold capitalize text-slate-900">{confirmation.slot || "Select a time"}</p>
          </div>
        </div>
      ) : address ? (
        <div className="my-4 rounded-xl bg-emerald-50 p-3 text-sm text-slate-700">
          <p className="font-semibold">{address.line1}</p>
          <p>{address.landmark}, {address.city} · {address.pincode}</p>
        </div>
      ) : (
        <p className="my-4 rounded-xl bg-emerald-50 p-3 text-sm text-slate-700">
          {confirmation.intent === "SWITCH_TO_PREPAID"
            ? "Switch this order to prepaid online payment?"
            : "Return this order as requested?"}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy || confirmDisabled} onClick={onConfirm} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
          <Check className="h-4 w-4" /> Confirm
        </button>
        {isReschedule && (
          <>
            <button type="button" disabled={busy} onClick={onEditDate} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50">Edit date</button>
            <button type="button" disabled={busy} onClick={onEditTime} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50">Edit time</button>
          </>
        )}
        <button type="button" disabled={busy} onClick={onCancel} className="rounded-lg px-3 py-2 text-sm font-medium text-slate-500 hover:bg-slate-100 disabled:opacity-50">Cancel</button>
      </div>
    </section>
  );
}

function ActionStatusCard({ status, detail }) {
  const config = {
    PENDING: { label: "Action pending", icon: Clock3, color: "border-amber-200 bg-amber-50 text-amber-900" },
    SUCCEEDED: { label: "Delivery action verified", icon: Check, color: "border-emerald-200 bg-emerald-50 text-emerald-900" },
    FAILED: { label: "Action failed", icon: ShieldCheck, color: "border-red-200 bg-red-50 text-red-900" },
    RECONCILIATION_REQUIRED: { label: "Checking action status", icon: Clock3, color: "border-amber-200 bg-amber-50 text-amber-900" },
    OPTED_OUT: { label: "Opt-out recorded", icon: Check, color: "border-slate-200 bg-white text-slate-700" },
  }[status];
  if (!config) return null;
  const Icon = config.icon;
  return (
    <div className={`ml-2 mt-3 flex max-w-[min(100%,28rem)] items-start gap-2 rounded-xl border p-3 text-sm ${config.color}`} role="status">
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div><p className="font-semibold">{config.label}</p>{detail && <p className="mt-0.5 text-xs opacity-80">{detail}</p>}</div>
    </div>
  );
}

function ChatInput({ onSubmit, onStop, visible, busy }) {
  const [value, setValue] = useState("");
  return (
    <div className="flex items-center gap-2 border-t border-slate-200 bg-white p-3">
      {visible && (
        <form
          className="flex min-w-0 flex-1 gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (!value.trim()) return;
            onSubmit(value.trim());
            setValue("");
          }}
        >
          <input
            value={value}
            onChange={(event) => setValue(event.target.value)}
            disabled={busy}
            placeholder="Add a message in any language…"
            aria-label="Your message"
            className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
          />
          <button type="submit" disabled={busy || !value.trim()} aria-label="Send message" className="inline-flex items-center justify-center rounded-xl bg-emerald-600 px-3 text-white hover:bg-emerald-700 disabled:opacity-50">
            <Send className="h-4 w-4" />
          </button>
        </form>
      )}
      <button type="button" onClick={onStop} disabled={busy} className="ml-auto shrink-0 rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-50">
        STOP
      </button>
    </div>
  );
}

function getRootOptions(reason, availableActions) {
  const option = (id, label, action) => ({
    id,
    label,
    disabled: !availableActions.includes(action),
  });
  const somethingElse = { id: "OTHER", label: "Something else" };
  if (reason === "ADDRESS_ISSUE" || reason === "WRONG_ADDRESS") {
    return [
      option("UPDATE_ADDRESS", "Update delivery address", "ADDRESS_UPDATE"),
      somethingElse,
    ];
  }
  if (reason === "COD_NOT_READY") {
    return [
      option("SWITCH_PREPAID", "Switch to prepaid", "SWITCH_TO_PREPAID"),
      option("COD_RESCHEDULE", "Choose another delivery slot", "RESCHEDULE_DELIVERY"),
      somethingElse,
    ];
  }
  if (reason === "CUSTOMER_REFUSED" || reason === "NOT_ORDERED") {
    return [
      option("RECEIVE_ORDER", "I still want my order", "RESCHEDULE_DELIVERY"),
      option("RETURN_ORDER", "Return my order", "CUSTOMER_REFUSAL"),
      somethingElse,
    ];
  }
  return [
    option("RESCHEDULE", "Reschedule delivery", "RESCHEDULE_DELIVERY"),
    option("RETURN_ORDER", "Return order", "CUSTOMER_REFUSAL"),
    { id: "OTHER", label: "Something else" },
  ];
}

function makeRequestId() {
  return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export default function CustomerChat() {
  const [awb, setAwb] = useState("");
  const [language, setLanguage] = useState("ENGLISH");
  const [conversationId, setConversationId] = useState(null);
  const [ndrReason, setNdrReason] = useState("");
  const [availableActions, setAvailableActions] = useState([]);
  const [messages, setMessages] = useState([]);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [step, setStep] = useState("root");
  const [showText, setShowText] = useState(false);
  const [activeOption, setActiveOption] = useState("");
  const [confirmation, setConfirmation] = useState(null);
  const [actionStatus, setActionStatus] = useState(null);
  const requestIds = useRef(new Map());

  function appendCustomer(text) {
    setMessages((current) => [
      ...current,
      { id: `customer-${Date.now()}`, sender: "CUSTOMER", text, createdAt: new Date().toISOString() },
    ]);
  }

  function acceptResponse(result, selectedAddress = null) {
    setStatus(result.status || status);
    const replies = (result.messages || []).map((message, index) => ({
      id: `agent-${Date.now()}-${index}`,
      sender: "AGENT",
      text: message.text,
      createdAt: new Date().toISOString(),
    }));
    setMessages((current) => [...current, ...replies]);

    if (result.outcomeStatus === "AWAITING_CONFIRMATION") {
      setConfirmation((previous) => ({
        intent: result.outcome?.intent || previous?.intent,
        date: result.outcome?.entities?.preferredDate || previous?.date || "",
        slot: result.outcome?.entities?.preferredSlot || previous?.slot || "",
        address: selectedAddress || previous?.address || null,
      }));
      setActionStatus(null);
      setStep("");
    } else if (result.outcomeStatus === "COLLECTING" || result.status === "ACTIVE") {
      setConfirmation(null);
      setActionStatus(null);
    } else if (result.actionExecution) {
      setConfirmation(null);
      setActionStatus(result.actionExecution.status);
    } else if (result.status === "PENDING_ACTION") {
      setConfirmation(null);
      setActionStatus("PENDING");
    } else if (result.status === "OPTED_OUT") {
      setConfirmation(null);
      setActionStatus("OPTED_OUT");
      setStep("");
    } else if (result.status === "ESCALATED") {
      setConfirmation(null);
      setActionStatus("FAILED");
      setStep("");
    } else if (result.cancelled || result.outcomeStatus === "CANCELLED") {
      setConfirmation(null);
      setActionStatus(null);
      setStep("root");
    }
  }

  async function handleStart(event) {
    event.preventDefault();
    if (!awb.trim()) return;
    setError("");
    setBusy(true);
    try {
      const result = await conversationService.start(awb.trim(), language);
      setConversationId(result.conversationId);
      setNdrReason(String(result.ndrReason || "").toUpperCase());
      setAvailableActions(result.availableActions || []);
      setStatus(result.status || "");
      setMessages((result.messages || []).map((message, index) => ({
        id: `opening-${index}`,
        sender: "AGENT",
        text: message.text,
        detectedLanguage: result.language,
        createdAt: new Date().toISOString(),
      })));
      setStep("root");
      setShowText(false);
      setConfirmation(null);
      setActionStatus(null);
    } catch (err) {
      setError(err.response?.data?.error || "AWB not found in local DB. Sync NDRs first.");
    } finally {
      setBusy(false);
    }
  }

  async function handleQuickReply(optionId, address = null) {
    if (!conversationId || busy) return;
    setBusy(true);
    setError("");
    setActiveOption(optionId);
    const requestKey = `${optionId}:${address ? JSON.stringify(address) : ""}`;
    const requestId = requestIds.current.get(requestKey) || makeRequestId();
    requestIds.current.set(requestKey, requestId);

    const optionLabels = {
      RESCHEDULE: "Reschedule delivery",
      RETURN_ORDER: "Return my order",
      RECEIVE_ORDER: "I still want my order",
      UPDATE_ADDRESS: "Update delivery address",
      SWITCH_PREPAID: "Switch to prepaid",
      COD_RESCHEDULE: "Choose another delivery slot",
      STOP: "STOP",
      CANCEL: "Cancel this request",
      CONFIRM: "Yes, confirm",
    };
    const date = optionId.startsWith("DATE_")
      ? getEligibleDates().find((item) => item.id === optionId)
      : null;
    const slot = SLOTS.find((item) => item.id === optionId);
    appendCustomer(address ? `Updated address: ${address.line1}, ${address.landmark}, ${address.city} ${address.pincode}` : date?.label || slot?.label || optionLabels[optionId] || optionId);

    try {
      const result = await conversationService.sendQuickReply(
        conversationId,
        optionId,
        requestId,
        address
      );
      requestIds.current.delete(requestKey);
      acceptResponse(result, address);
      if (["RESCHEDULE", "COD_RESCHEDULE", "RECEIVE_ORDER"].includes(optionId)) {
        setStep("date");
      } else if (optionId === "UPDATE_ADDRESS") {
        setStep("address");
      } else if (optionId.startsWith("DATE_")) {
        setStep("slot");
        setConfirmation((current) => ({ ...(current || {}), date: date?.date || "" }));
      } else if (slot) {
        setConfirmation((current) => ({ ...(current || {}), slot: slot.label }));
      } else if (optionId === "OTHER") {
        setShowText(true);
      } else if (optionId === "CANCEL") {
        setStep("root");
      } else if (optionId === "STOP") {
        setStep("");
      }
    } catch (err) {
      setError(err.response?.data?.error || "Couldn't submit that choice. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSendText(text) {
    if (!conversationId || busy) return;
    setBusy(true);
    setError("");
    appendCustomer(text);
    try {
      const result = await conversationService.sendCustomerMessage(conversationId, text);
      acceptResponse(result);
      if (result.status === "OPTED_OUT") setStep("");
      else setShowText(false);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to send message.");
    } finally {
      setBusy(false);
    }
  }

  function resetChat() {
    setConversationId(null);
    setMessages([]);
    setNdrReason("");
    setAvailableActions([]);
    setConfirmation(null);
    setActionStatus(null);
    setStep("root");
    setShowText(false);
    setError("");
    requestIds.current.clear();
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-3 py-5 sm:px-6 sm:py-8">
      <div className="mb-5">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700">Customer experience preview</p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">Delivery support, made simple</h1>
        <p className="mt-2 text-sm text-slate-500">Choose an option to resolve a delivery issue. No routine typing required.</p>
      </div>

      {!conversationId ? (
        <form onSubmit={handleStart} className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <label className="grid gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Shipment AWB
            <input required value={awb} onChange={(event) => setAwb(event.target.value)} placeholder="e.g. DLVFBD8100000" className="rounded-xl border border-slate-200 px-3 py-3 text-sm font-normal normal-case tracking-normal text-slate-900 outline-none focus:border-emerald-500" />
          </label>
          <label className="grid gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Language
            <select value={language} onChange={(event) => setLanguage(event.target.value)} className="rounded-xl border border-slate-200 px-3 py-3 text-sm font-normal normal-case tracking-normal text-slate-900 outline-none focus:border-emerald-500">
              <option value="ENGLISH">English</option>
              <option value="HINDI">Hindi</option>
              <option value="HINGLISH">Hinglish</option>
              <option value="TAMIL">Tamil</option>
            </select>
          </label>
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          <button type="submit" disabled={busy} className="rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
            {busy ? "Starting…" : "Start delivery chat"}
          </button>
        </form>
      ) : (
        <div className="flex h-[min(78vh,850px)] min-h-[32rem] flex-col overflow-hidden rounded-2xl border border-emerald-100 bg-white shadow-xl shadow-slate-200/60">
          <header className="flex items-center justify-between bg-emerald-800 px-4 py-3 text-white sm:px-5">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-600"><Truck className="h-5 w-5" /></div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">DeliverLoop Support</p>
                <p className="truncate text-xs text-emerald-100">{awb} · {status.replaceAll("_", " ").toLowerCase()}</p>
              </div>
            </div>
            <button type="button" onClick={resetChat} className="shrink-0 rounded-lg px-3 py-2 text-xs font-medium text-emerald-50 hover:bg-emerald-700">New chat</button>
          </header>
          <main className="flex-1 overflow-y-auto bg-[#f5faf7] px-3 py-5 sm:px-5" aria-live="polite">
            <div className="mx-auto max-w-xl">
              {messages.map((message) => <MessageBubble key={message.id} message={message} />)}
              {busy && <div className="ml-2 mt-1 inline-flex items-center gap-2 rounded-full bg-white px-3 py-2 text-xs text-slate-500 shadow-sm"><span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" /> Processing your choice…</div>}
              {error && <p role="alert" className="ml-2 mt-2 text-sm text-red-600">{error}</p>}

              {confirmation && !actionStatus && (
                <ConfirmationCard
                  confirmation={confirmation}
                  busy={busy}
                  confirmDisabled={
                    !availableActions.includes({
                      RESCHEDULE_DELIVERY: "RESCHEDULE_DELIVERY",
                      ADDRESS_UPDATE: "ADDRESS_UPDATE",
                      SWITCH_TO_PREPAID: "SWITCH_TO_PREPAID",
                      CUSTOMER_REFUSAL: "CUSTOMER_REFUSAL",
                    }[confirmation.intent])
                  }
                  onConfirm={() => handleQuickReply("CONFIRM")}
                  onEditDate={() => { setConfirmation(null); setStep("date"); }}
                  onEditTime={() => { setConfirmation(null); setStep("slot"); }}
                  onCancel={() => handleQuickReply("CANCEL")}
                />
              )}
              {actionStatus && (
                <ActionStatusCard
                  status={actionStatus}
                  detail={actionStatus === "PENDING" ? "We have not yet received TMS verification." : undefined}
                />
              )}

              {!confirmation && !actionStatus && step === "root" && (
                <>
                  <p className="ml-2 mt-3 text-xs font-medium text-slate-500">Choose what you would like to do</p>
                  <QuickReplies
                    options={getRootOptions(ndrReason, availableActions)}
                    onSelect={(optionId) => optionId === "OTHER" ? setShowText(true) : handleQuickReply(optionId)}
                    active={activeOption}
                    busy={busy}
                  />
                </>
              )}
              {!confirmation && !actionStatus && step === "date" && (
                <>
                  <p className="ml-2 mt-3 text-xs font-medium text-slate-500">Choose a delivery date</p>
                  <DeliveryDatePicker
                    onSelect={handleQuickReply}
                    active={activeOption}
                    busy={busy || !availableActions.includes("RESCHEDULE_DELIVERY")}
                  />
                </>
              )}
              {!confirmation && !actionStatus && step === "slot" && (
                <>
                  <p className="ml-2 mt-3 text-xs font-medium text-slate-500">Choose a delivery time</p>
                  <DeliverySlotPicker
                    onSelect={handleQuickReply}
                    active={activeOption}
                    busy={busy || !availableActions.includes("RESCHEDULE_DELIVERY")}
                  />
                </>
              )}
              {!confirmation && !actionStatus && step === "address" && (
                <AddressForm
                  onSubmit={(address) => handleQuickReply("ADDRESS_FORM", address)}
                  busy={busy || !availableActions.includes("ADDRESS_UPDATE")}
                />
              )}
              {busy && <span className="sr-only">The assistant is processing the request</span>}
            </div>
          </main>
          <ChatInput
            onSubmit={handleSendText}
            onStop={() => handleQuickReply("STOP")}
            visible={showText}
            busy={busy}
          />
        </div>
      )}
    </div>
  );
}
