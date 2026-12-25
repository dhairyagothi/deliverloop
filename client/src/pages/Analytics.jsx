import { useEffect, useState } from "react";
import { analyticsService } from "../services/analyticsService";
import RecoveryChart from "../components/dashboard/RecoveryChart";
import NdrBreakdown from "../components/dashboard/NdrBreakdown";
import MetricCard from "../components/dashboard/MetricCard";

export default function Analytics() {
  const [overview, setOverview] = useState(null);
  const [breakdown, setBreakdown] = useState([]);
  const [trends, setTrends] = useState([]);

  useEffect(() => {
    Promise.all([
      analyticsService.getOverview(),
      analyticsService.getNdrBreakdown(),
      analyticsService.getRecoveryTrends(),
    ]).then(([ov, bd, tr]) => {
      setOverview(ov);
      setBreakdown(bd.data || []);
      setTrends(tr.data || []);
    });
  }, []);

  if (!overview) return <div className="p-8 text-sm text-slate-500">Loading analytics...</div>;

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Recovery Analytics</h1>
        <p className="mt-1 text-sm text-slate-500">
          Accepted re-attempts are reported separately from confirmed rescues (verified deliveries).
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard title="Contact Rate" value={`${overview.contactRate}%`} description={`${overview.contacted} / ${overview.totalNdrs} shipments`} />
        <MetricCard title="Resolution Rate" value={`${overview.resolutionRate}%`} description={`${overview.resolved} resolved`} />
        <MetricCard title="Accepted Recovery Rate" value={`${overview.recoveryRate}%`} description={`${overview.acceptedRecoveryActions} TMS actions succeeded`} />
        <MetricCard title="Confirmed Rescues" value={overview.confirmedRescues} description="Verified DELIVERED after NDR" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <RecoveryChart data={trends} />
        <NdrBreakdown data={breakdown} />
      </div>
    </div>
  );
}
