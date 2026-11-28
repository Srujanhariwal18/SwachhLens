import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getReports, getVehicles, exportReportsCsv } from '@/lib/api';
import { StatCard } from '@/shared/components/StatCard';
import { Button } from '@/shared/ui/Button';
import { Card, CardHeader, CardTitle } from '@/shared/ui/Card';
import { Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import {
  BarChart3,
  CheckCircle2,
  Truck,
  Users,
  ShieldAlert,
  Download,
  Loader2,
  ArrowRight,
} from 'lucide-react';
import { CollectionVehicle } from '@/types';

export const AdminOverview: React.FC = () => {
  const { data: reportsData } = useQuery({
    queryKey: ['admin-reports-overview'],
    queryFn: () => getReports({ limit: 100 }),
  });

  const { data: vehicles = [] } = useQuery<CollectionVehicle[]>({
    queryKey: ['vehicles-overview'],
    queryFn: getVehicles,
  });

  const reports = reportsData?.items || [];
  const totalReports = reports.length;
  const resolvedReports = reports.filter((r) => r.status === 'resolved').length;
  const inProgressReports = reports.filter(
    (r) => r.status === 'in_progress' || r.status === 'assigned'
  ).length;
  const submittedReports = reports.filter((r) => r.status === 'submitted').length;
  const activeVehicles = vehicles.filter((v) => v.status === 'on_route').length;

  const statusCounts: Record<string, number> = {
    submitted: 0,
    verified: 0,
    assigned: 0,
    in_progress: 0,
    resolved: 0,
    rejected: 0,
  };

  reports.forEach((r) => {
    if (statusCounts[r.status] !== undefined) {
      statusCounts[r.status]++;
    }
  });

  const statusChartData = [
    { name: 'Submitted', count: statusCounts.submitted, color: '#F59E0B' },
    { name: 'Verified', count: statusCounts.verified, color: '#0EA5E9' },
    { name: 'Assigned', count: statusCounts.assigned, color: '#6366F1' },
    { name: 'In Progress', count: statusCounts.in_progress, color: '#2563EB' },
    { name: 'Resolved', count: statusCounts.resolved, color: '#10B981' },
    { name: 'Rejected', count: statusCounts.rejected, color: '#EF4444' },
  ];

  const [isExporting, setIsExporting] = React.useState<boolean>(false);

  const handleExportCsv = async () => {
    try {
      setIsExporting(true);
      const blob = await exportReportsCsv();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cleancity-audit-reports-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Failed to export CSV', err);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Clean Workspace Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-border/60">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            Operations Command
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-foreground font-display">
            Municipal Overview
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Monitor incoming reports, triage status, and fleet availability.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link to="/admin/triage">
            <Button size="sm" className="gap-1.5">
              <ShieldAlert className="w-4 h-4" />
              Triage Queue ({submittedReports})
            </Button>
          </Link>
          <Button
            size="sm"
            variant="outline"
            onClick={handleExportCsv}
            disabled={isExporting}
            className="gap-1.5"
          >
            {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            Export CSV
          </Button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Incidents"
          value={totalReports}
          subtitle="All filed tickets"
          icon={<BarChart3 className="w-4.5 h-4.5" />}
        />
        <StatCard
          title="Resolved"
          value={resolvedReports}
          subtitle="Verified cleanups"
          icon={<CheckCircle2 className="w-4.5 h-4.5 text-emerald-600" />}
        />
        <StatCard
          title="Active Cleanups"
          value={inProgressReports}
          subtitle="Assigned or in progress"
          icon={<Truck className="w-4.5 h-4.5 text-sky-600" />}
        />
        <StatCard
          title="Vehicles On Route"
          value={activeVehicles}
          subtitle={`${vehicles.length} total fleet units`}
          icon={<Users className="w-4.5 h-4.5 text-indigo-600" />}
        />
      </div>

      {/* Status Distribution + Fleet Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-5 p-5 flex flex-col justify-between">
          <CardHeader className="p-0 pb-2">
            <CardTitle className="text-base">Status Breakdown</CardTitle>
            <p className="text-xs text-muted-foreground">
              Distribution across the 6 lifecycle states
            </p>
          </CardHeader>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusChartData}
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={80}
                  paddingAngle={3}
                  dataKey="count"
                >
                  {statusChartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: 'none',
                    borderRadius: '10px',
                    color: '#fff',
                    fontSize: '12px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs pt-2 border-t border-border/60">
            {statusChartData.map((s) => (
              <div key={s.name} className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-muted-foreground truncate">
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                  {s.name}
                </span>
                <span className="font-mono font-semibold text-foreground">{s.count}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="lg:col-span-7 p-5 flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-border/60">
            <div>
              <h3 className="font-bold text-base text-foreground font-display">
                Sanitation Fleet
              </h3>
              <p className="text-xs text-muted-foreground">
                Registered municipal compactor & tipper units
              </p>
            </div>
            <Link
              to="/admin/reports"
              className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1"
            >
              All Reports <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="overflow-x-auto mt-3 flex-1">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border/60 text-muted-foreground uppercase font-mono text-[10px]">
                  <th className="py-2.5 px-3">Vehicle</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Capacity</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {vehicles.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-muted-foreground">
                      No vehicles registered yet.
                    </td>
                  </tr>
                ) : (
                  vehicles.map((v) => (
                    <tr key={v.id} className="hover:bg-secondary/40 transition-colors">
                      <td className="py-3 px-3 font-mono font-semibold text-foreground">
                        {v.vehicle_number}
                      </td>
                      <td className="py-3 px-3 capitalize text-muted-foreground">
                        {v.vehicle_type}
                      </td>
                      <td className="py-3 px-3 font-mono text-foreground">
                        {v.capacity_kg ? `${v.capacity_kg} kg` : 'Standard'}
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide ${
                            v.status === 'available'
                              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                              : v.status === 'on_route'
                              ? 'bg-sky-500/10 text-sky-700 dark:text-sky-300'
                              : 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {v.status.replace('_', ' ')}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
};
