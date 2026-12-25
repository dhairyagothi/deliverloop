import { formatTime } from "../../utils/format";

export default function MessageBubble({ message }) {
  const isCustomer = message.sender === "CUSTOMER";
  const isOperator = message.sender === "OPERATOR";
  const alignment = isCustomer ? "justify-end" : "justify-start";
  const background = isCustomer
    ? "bg-emerald-100 text-slate-900"
    : isOperator
      ? "bg-blue-100 text-slate-900"
      : "bg-slate-100 text-slate-900";
  const label = isCustomer ? "Customer" : isOperator ? "Operator" : "DeliverLoop AI";

  return (
    <div className={`flex ${alignment} mb-3`}>
      <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 shadow-sm ${background}`}>
        <div className="mb-1 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
          <span>{label}</span>
          {message.detectedLanguage && <span>· {message.detectedLanguage}</span>}
        </div>
        <p className="whitespace-pre-wrap text-sm leading-relaxed">{message.text}</p>
        <p className="mt-1 text-right text-[10px] text-slate-500">{formatTime(message.createdAt)}</p>
      </div>
    </div>
  );
}
