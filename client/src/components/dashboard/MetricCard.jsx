export default function MetricCard({ title, value, description, icon: Icon, accent = "text-blue-600" }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{title}</p>
        {Icon && <Icon className={`h-5 w-5 ${accent}`} />}
      </div>
      <h2 className="mt-3 text-3xl font-bold text-slate-900">{value}</h2>
      {description && <p className="mt-2 text-xs text-slate-500">{description}</p>}
    </div>
  );
}
