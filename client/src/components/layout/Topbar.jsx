import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Menu, Search } from "lucide-react";
import { analyticsService } from "../../services/analyticsService";

const TITLES = {
  "/dashboard": "Operations Overview",
  "/shipments": "Shipments",
  "/conversations": "Conversations",
  "/analytics": "Recovery Analytics",
  "/settings": "Brand Settings",
  "/chat": "Customer Chat Simulator",
};

export default function Topbar({ onMenuClick }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [tmsStatus, setTmsStatus] = useState("checking");

  const baseKey = "/" + location.pathname.split("/")[1];
  const pageTitle = TITLES[baseKey] || "DeliverLoop";

  useEffect(() => {
    analyticsService
      .getSystemHealth()
      .then((h) => setTmsStatus(h?.tms?.status || "configured"))
      .catch(() => setTmsStatus("offline"));
  }, [location.pathname]);

  function handleSearch(e) {
    e.preventDefault();
    const awb = query.trim();
    if (!awb) return;
    setQuery("");
    navigate(`/shipments/${encodeURIComponent(awb)}`);
  }

  const dotColor =
    tmsStatus === "healthy"
      ? "bg-emerald-500"
      : tmsStatus === "offline"
        ? "bg-red-500"
        : "bg-amber-400";

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onMenuClick}
          className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 md:hidden"
          aria-label="Open navigation"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="hidden text-sm sm:flex sm:items-center sm:gap-2">
          <span className="text-slate-400">DeliverLoop</span>
          <span className="text-slate-300">/</span>
          <span className="font-semibold text-slate-900">{pageTitle}</span>
        </div>
        <span className="text-sm font-semibold text-slate-900 sm:hidden">{pageTitle}</span>
      </div>

      <div className="flex items-center gap-3">
        <form onSubmit={handleSearch} className="relative hidden sm:block">
          <Search className="absolute left-3 top-2 h-4 w-4 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to AWB..."
            className="w-48 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-xs text-slate-700 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none lg:w-64"
          />
        </form>

        <div className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600">
          <span className={`h-2 w-2 rounded-full ${dotColor}`} />
          <span className="capitalize">TMS {tmsStatus}</span>
        </div>

        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
          DL
        </div>
      </div>
    </header>
  );
}
