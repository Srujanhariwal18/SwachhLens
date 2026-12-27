import { CityIllustration } from '@/shared/components/CityIllustration';
import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getReports, getVehicles, exportReportsCsv, getOverviewAnalytics } from '@/lib/api';
import { StatCard } from '@/shared/components/StatCard';
import { Button } from '@/shared/ui/Button';
import { Card, CardHeader, CardTitle } from '@/shared/ui/Card';
import {
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import {
  BarChart3,
  CheckCircle2,
  Truck,
  ShieldAlert,
  Download,
  Loader2,
  ArrowRight,
  Clock,
  XCircle,
  Compass,
  Printer,
  Percent,
} from 'lucide-react';
import { CollectionVehicle } from '@/types';

export const AdminOverview: React.FC = () => {
  const [isExporting, setIsExporting] = useState(false);

  const { data: analytics } = useQuery({
    queryKey: ['admin-analytics-overview'],
    queryFn: getOverviewAnalytics,
    retry: false,
  });

  const { data: reportsData } = useQuery({
    queryKey: ['admin-reports-overview'],
    queryFn: () => getReports({ limit: 100 }),
  });

  const { data: vehicles = [] } = useQuery<CollectionVehicle[]>({
    queryKey: ['vehicles-overview'],
    queryFn: getVehicles,
  });

  const reports = reportsData?.items || [];
  const serverTotal = reportsData?.pagination?.total ?? reports.length;
  const pageCount = reports.length;

  const statusCounts = useMemo(() => {
    const counts = {
      submitted: 0,
      verified: 0,
      assigned: 0,
      in_progress: 0,
      resolved: 0,
      rejected: 0,
    };
    reports.forEach((r) => {
      if (counts[r.status] !== undefined) counts[r.status]++;
    });
    return counts;
  }, [reports]);

  const categorySeries = useMemo(() => {
    const map = new Map<string, { name: string; count: number; color: string }>();
    reports.forEach((r) => {
      const name = r.category_name || 'General';
      const entry = map.get(name) || { name, count: 0, color: r.category_color || '#10B981' };
      entry.count++;
      map.set(name, entry);
    });
    return Array.from(map.values());
  }, [reports]);

  const awaitingReviewCount = reports.filter((r) => r.awaiting_review).length;
  const totalReports = analytics?.reports_summary?.total ?? serverTotal;
  const resolvedReports = analytics?.reports_summary?.resolved ?? statusCounts.resolved;
  const resolutionRate =
    analytics?.reports_summary?.resolution_rate_percent ??
    (pageCount > 0 ? Number(((statusCounts.resolved / pageCount) * 100).toFixed(1)) : 0);
  const activeVehicles = vehicles.filter((v) => v.status === 'on_route').length;
  const availableVehicles = vehicles.filter((v) => v.status === 'available').length;

  const statusChartData = [
    { name: 'Submitted', count: analytics?.reports_summary?.submitted ?? statusCounts.submitted, color: '#F59E0B' },
    { name: 'Accepted', count: analytics?.reports_summary?.verified ?? statusCounts.verified, color: '#3B82F6' },
    { name: 'Assigned', count: analytics?.reports_summary?.assigned ?? statusCounts.assigned, color: '#6366F1' },
    { name: 'In Progress', count: analytics?.reports_summary?.in_progress ?? statusCounts.in_progress, color: '#8B5CF6' },
    { name: 'Resolved', count: resolvedReports, color: '#16A34A' },
    { name: 'Rejected', count: analytics?.reports_summary?.rejected ?? statusCounts.rejected, color: '#EF4444' },
  ];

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
      toast.success('CSV report exported.');
    } catch {
      toast.error('Failed to export CSV.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="ops-overview space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <section className="ops-hero">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest">Municipal operations</p>
          <h1 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight font-display">Collection overview</h1>
          <p className="mt-2 text-sm">Manage reports, review cleanup photos and track the fleet.</p>
          <div className="ops-actions no-print">
            <Link to="/admin/triage" className="ops-queue">
              <ShieldAlert size={17} /> Triage queue ({statusChartData[0].count})
            </Link>
            <Link to="/admin/city"><Compass size={17} /> 3D City View</Link>
            <Button size="sm" variant="outline" onClick={() => window.print()}>
              <Printer size={16} /> Print / PDF
            </Button>
            <Button size="sm" variant="outline" onClick={handleExportCsv} disabled={isExporting}>
              {isExporting ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
              Export CSV
            </Button>
          </div>
        </div>
        <CityIllustration />
      </section>

      {/* KPI Cards */}
      <div className="ops-metrics grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        <StatCard
          title="Total Reports"
          value={totalReports}
          subtitle="Across all statuses"
          icon={<BarChart3 className="w-4 h-4" />}
        />
        <StatCard
          title="Submitted"
          value={statusChartData[0].count}
          subtitle="Awaiting triage"
          icon={<Clock className="w-4 h-4 text-amber-500" />}
        />
        <StatCard
          title="Awaiting Review"
          value={awaitingReviewCount}
          subtitle="Photo checks in latest reports"
          icon={<ShieldAlert className="w-4 h-4 text-blue-500" />}
        />
        <StatCard
          title="Resolved Cleanups"
          value={resolvedReports}
          subtitle="Verified complete"
          icon={<CheckCircle2 className="w-4 h-4 text-emerald-500" />}
        />
        <StatCard
          title="Active Cleanups"
          value={statusChartData[2].count + statusChartData[3].count}
          subtitle="Assigned or underway"
          icon={<Truck className="w-4 h-4 text-indigo-500" />}
        />
        <StatCard
          title="Rejected"
          value={statusChartData[5].count}
          subtitle="Declined tickets"
          icon={<XCircle className="w-4 h-4 text-rose-500" />}
        />
        <StatCard
          title="Resolution Rate"
          value={`${resolutionRate}%`}
          subtitle="Resolved / total"
          icon={<Percent className="w-4 h-4 text-primary" />}
        />
        <StatCard
          title="Fleet Status"
          value={`${activeVehicles} / ${vehicles.length}`}
          subtitle={`${availableVehicles} available`}
          icon={<Truck className="w-4 h-4 text-sky-500" />}
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-5 min-w-0 p-5 flex flex-col justify-between">
          <CardHeader className="p-0 pb-2">
            <CardTitle className="text-base">Status Breakdown</CardTitle>
            <p className="text-xs text-muted-foreground">
              Accepted reports are ready for collection.
            </p>
          </CardHeader>

          <div className="relative h-56 w-full">
            <div className="absolute inset-0 grid place-content-center text-center pointer-events-none">
              <strong className="text-xl">{resolutionRate}%</strong>
              <span className="text-xs text-muted-foreground">Resolved</span>
            </div>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  isAnimationActive={false}
                  data={statusChartData.filter((d) => d.count > 0)}
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={80}
                  paddingAngle={3}
                  dataKey="count"
                >
                  {statusChartData
                    .filter((d) => d.count > 0)
                    .map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} stroke="transparent" />
                    ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0C261D',
                    border: '1px solid rgba(209,250,229,0.2)',
                    borderRadius: '10px',
                    color: '#F1F5F9',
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

        <Card className="lg:col-span-7 min-w-0 p-5 flex flex-col">
          <CardHeader className="p-0 pb-3">
            <CardTitle className="text-base">Category Distribution</CardTitle>
            <p className="text-xs text-muted-foreground">
              Based on the latest {pageCount} reports
            </p>
          </CardHeader>
          <div className="h-64 w-full flex-1">
            {categorySeries.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
                No category data recorded yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categorySeries} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0C261D',
                      border: '1px solid rgba(209,250,229,0.2)',
                      borderRadius: '10px',
                      color: '#F1F5F9',
                      fontSize: '12px',
                    }}
                  />
                  <Bar isAnimationActive={false} dataKey="count" name="Reports" radius={[6, 6, 0, 0]}>
                    {categorySeries.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
      </div>

      {/* Fleet Table */}
      <Card className="p-5 flex flex-col">
        <div className="flex items-center justify-between pb-3 border-b border-border/60">
          <div>
            <h3 className="font-bold text-base text-foreground font-display">Sanitation Fleet</h3>
            <p className="text-xs text-muted-foreground">Live registered municipal collection vehicles</p>
          </div>
          <Link to="/admin/reports" className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1">
            Reports Explorer <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="overflow-x-auto mt-3">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border/60 text-muted-foreground uppercase font-mono text-[10px]">
                <th className="py-2.5 px-3">Vehicle</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {vehicles.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-8 text-center text-muted-foreground">
                    No vehicles registered yet.
                  </td>
                </tr>
              ) : (
                vehicles.map((v) => (
                  <tr key={v.id} className="hover:bg-secondary/40 transition-colors">
                    <td className="py-3 px-3 font-mono font-semibold text-foreground">{v.vehicle_number}</td>
                    <td className="py-3 px-3 capitalize text-muted-foreground">{v.vehicle_type}</td>
                    <td className="py-3 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide ${
                          v.status === 'available'
                            ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                            : v.status === 'on_route'
                            ? 'bg-sky-500/12 text-sky-700 dark:text-sky-300'
                            : 'bg-amber-500/12 text-amber-700 dark:text-amber-300'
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
  );
};
