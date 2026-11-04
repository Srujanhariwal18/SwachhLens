import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getReports, getWards } from '@/lib/api';
import { useAuth } from '@/features/auth/AuthProvider';
import { StatCard } from '@/shared/components/StatCard';
import { EmptyState } from '@/shared/components/EmptyState';
import { Button } from '@/shared/ui/Button';
import { Select } from '@/shared/ui/Select';
import { Card } from '@/shared/ui/Card';
import { 
  ShieldAlert, 
  CheckCircle2, 
  Clock, 
  Truck, 
  MapPin, 
  ArrowRight, 
  Layers, 
  FileCheck 
} from 'lucide-react';

export const SupervisorOverview: React.FC = () => {
  const { user, activeWardId, setActiveWardId } = useAuth();

  const { data: wards = [] } = useQuery({
    queryKey: ['wards'],
    queryFn: getWards,
  });

  // Supervisor assigned wards list (e.g. Ward 150 & 151)
  const assignedWards = wards.filter(
    (w) => user?.assigned_ward_ids?.includes(w.id) || w.id === user?.ward_id
  );

  const selectedWardId = activeWardId || assignedWards[0]?.id;

  const { data: reportsData, isLoading } = useQuery({
    queryKey: ['supervisor-reports', selectedWardId],
    queryFn: () => getReports({ ward_id: selectedWardId, limit: 100 }),
    enabled: !!selectedWardId,
  });

  const reports = reportsData?.items || [];
  const submitted = reports.filter((r) => r.status === 'submitted').length;
  const verified = reports.filter((r) => r.status === 'verified').length;
  const inProgress = reports.filter((r) => r.status === 'in_progress' || r.status === 'assigned').length;
  const resolved = reports.filter((r) => r.status === 'resolved').length;
  const rejected = reports.filter((r) => r.status === 'rejected').length;

  if (assignedWards.length === 0) {
    return (
      <EmptyState
        icon={<ShieldAlert className="w-10 h-10 text-rose-500" />}
        title="No Wards Assigned"
        description="Your supervisor account is not currently assigned to any municipal ward boundary. Please contact your system administrator."
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Supervisor Header & Ward Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-2xl bg-linear-to-r from-sky-800 to-indigo-900 text-white shadow-md">
        <div>
          <span className="text-[11px] uppercase font-mono font-bold tracking-wider text-sky-200">
            Municipal Ward Supervision
          </span>
          <h1 className="text-2xl font-bold tracking-tight mt-0.5">
            Supervisor {user?.name}
          </h1>
          <p className="text-xs text-sky-100/90 mt-1">
            Scoped to {assignedWards.length} assigned administrative ward zones in Bengaluru.
          </p>
        </div>

        {/* Ward Boundary Selector */}
        <div className="w-full sm:w-72 bg-white/10 p-2 rounded-xl backdrop-blur-xs">
          <label className="text-[10px] uppercase font-semibold text-sky-200 block mb-1">
            Active Ward Scope
          </label>
          <select
            value={selectedWardId}
            onChange={(e) => setActiveWardId(e.target.value)}
            className="w-full bg-slate-900 text-white border border-sky-400/30 rounded-lg px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-sky-400"
          >
            {assignedWards.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} ({w.zone_name})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* KPI Status Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <StatCard
          title="New Submitted"
          value={submitted}
          subtitle="Awaiting triage"
          className="border-amber-500/30"
        />
        <StatCard
          title="Verified"
          value={verified}
          subtitle="Ready for dispatch"
          className="border-sky-500/30"
        />
        <StatCard
          title="Active Clearing"
          value={inProgress}
          subtitle="On-road & proofing"
          className="border-blue-500/30"
        />
        <StatCard
          title="Resolved"
          value={resolved}
          subtitle="Signed off"
          className="border-emerald-500/30"
        />
        <StatCard
          title="Rejected"
          value={rejected}
          subtitle="Non-conforming"
          className="border-rose-500/30"
        />
      </div>

      {/* Quick Action Navigation Hub */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="p-6 border-l-4 border-l-amber-500 flex flex-col justify-between hover:shadow-md transition-shadow">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="p-2.5 rounded-xl bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                <Clock className="w-5 h-5" />
              </span>
              <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300">
                {submitted} Pending Triage
              </span>
            </div>
            <h3 className="text-lg font-bold text-foreground">Report Verification & Triage</h3>
            <p className="text-xs text-muted-foreground mt-1 mb-4">
              Audit newly submitted citizen reports in your ward. Verify valid waste incidents or reject non-conforming reports with written reasons.
            </p>
          </div>
          <Link to="/supervisor/reports">
            <Button className="w-full gap-2">
              Open Triage Queue <ArrowRight className="w-4 h-4" />
            </Button>
          </Link>
        </Card>

        <Card className="p-6 border-l-4 border-l-purple-500 flex flex-col justify-between hover:shadow-md transition-shadow">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="p-2.5 rounded-xl bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300">
                <FileCheck className="w-5 h-5" />
              </span>
              <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-full bg-purple-100 text-purple-900 dark:bg-purple-950 dark:text-purple-300">
                Audit Proofs
              </span>
            </div>
            <h3 className="text-lg font-bold text-foreground">Collection Proof Verification Queue</h3>
            <p className="text-xs text-muted-foreground mt-1 mb-4">
              Inspect before-and-after photographic evidence and recorded waste weights from drivers. Approve clean clearances or reject with remediation requirements.
            </p>
          </div>
          <Link to="/supervisor/verification">
            <Button className="w-full gap-2 bg-purple-600 hover:bg-purple-700">
              Open Proof Verification Queue <ArrowRight className="w-4 h-4" />
            </Button>
          </Link>
        </Card>
      </div>
    </div>
  );
};

