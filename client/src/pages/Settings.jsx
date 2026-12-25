import { useEffect, useState } from "react";
import { analyticsService } from "../services/analyticsService";

const ALL_LANGS = ["ENGLISH", "HINDI", "HINGLISH", "TAMIL"];
const ALL_ACTIONS = ["RESCHEDULE_DELIVERY", "ADDRESS_UPDATE", "SWITCH_TO_PREPAID", "CUSTOMER_REFUSAL"];

export default function Settings() {
  const [form, setForm] = useState(null);
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    analyticsService.getSettings().then((res) => setForm(res.settings));
  }, []);

  if (!form) return <div className="p-8 text-sm text-slate-500">Loading settings...</div>;

  function toggleItem(key, item) {
    const current = Array.isArray(form[key]) ? form[key] : [];
    const next = current.includes(item) ? current.filter((x) => x !== item) : [...current, item];
    setForm({ ...form, [key]: next });
  }

  async function handleSave(e) {
    e.preventDefault();
    const res = await analyticsService.saveSettings(form);
    setForm(res.settings);
    setSavedMsg("Settings saved.");
    setTimeout(() => setSavedMsg(""), 3000);
  }

  return (
    <div className="max-w-2xl space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Brand Settings</h1>
        <p className="mt-1 text-sm text-slate-500">Configure tone, supported languages, and allowed automated actions.</p>
      </div>

      <form onSubmit={handleSave} className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div>
          <label className="text-xs font-semibold uppercase text-slate-500">Brand Name</label>
          <input
            value={form.brandName}
            onChange={(e) => setForm({ ...form, brandName: e.target.value })}
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="text-xs font-semibold uppercase text-slate-500">Tone</label>
          <select
            value={form.tone}
            onChange={(e) => setForm({ ...form, tone: e.target.value })}
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          >
            <option value="FRIENDLY">Friendly</option>
            <option value="FORMAL">Formal</option>
          </select>
        </div>

        <div>
          <label className="text-xs font-semibold uppercase text-slate-500">Supported Languages</label>
          <div className="mt-2 flex flex-wrap gap-2">
            {ALL_LANGS.map((l) => (
              <button
                type="button"
                key={l}
                onClick={() => toggleItem("supportedLanguages", l)}
                className={`rounded-full px-3 py-1 text-xs font-medium ${
                  form.supportedLanguages?.includes(l)
                    ? "bg-blue-600 text-white"
                    : "border border-slate-200 text-slate-600"
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold uppercase text-slate-500">Permitted Actions</label>
          <div className="mt-2 flex flex-wrap gap-2">
            {ALL_ACTIONS.map((a) => (
              <button
                type="button"
                key={a}
                onClick={() => toggleItem("allowedActions", a)}
                className={`rounded-full px-3 py-1 text-xs font-medium ${
                  form.allowedActions?.includes(a)
                    ? "bg-emerald-600 text-white"
                    : "border border-slate-200 text-slate-600"
                }`}
              >
                {a.replaceAll("_", " ")}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 pt-4 text-sm">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={Boolean(form.remindersEnabled)}
              onChange={(e) => setForm({ ...form, remindersEnabled: e.target.checked })}
            />
            Enable single follow-up reminder (max 1 per policy)
          </label>
        </div>

        <div className="flex items-center gap-3">
          <button type="submit" className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700">
            Save Settings
          </button>
          {savedMsg && <span className="text-xs font-medium text-emerald-600">{savedMsg}</span>}
        </div>
      </form>
    </div>
  );
}
