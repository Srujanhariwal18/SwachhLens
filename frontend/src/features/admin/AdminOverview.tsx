import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getReports, getAdminWorkers, getVehicles, exportReportsCsv } from '@/lib/api';
import { StatCard } from '@/shared/components/StatCard';
import { Button } from '@/shared/ui/Button';
import { Card, CardHeader, CardTitle } from '@/shared/ui/Card';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
} from 'recharts';
import { 
  BarChart3, 
  CheckCircle2, 
  Clock, 
  Truck, 
  Users, 
  MapPin, 
  Scale,
  ShieldAlert,
  Sparkles,
  ArrowRight,
  Layers,
  Download,
  Cpu,
  Loader2,
} from 'lucide-react';
import { CollectionVehicle } from '@/types';

export const AdminOverview: React.FC = () => {
  const { data: reportsData } = useQuery({
    queryKey: ['admin-reports-overview'],
    queryFn: () => getReports({ limit: 100 }),
  });

  const { data: workers = [] } = useQuery({
    queryKey: ['workers'],
    queryFn: getAdminWorkers,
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
  const activeWorkers = workers.filter((w) => w.is_active).length;

  // 1. Derive Reports by Status (Client-side)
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

  // 2. Derive Reports by Waste Category
  const categoryReportMap: Record<string, number> = {};
  reports.forEach((r) => {
    const key = r.category_name || 'General Waste';
    categoryReportMap[key] = (categoryReportMap[key] || 0) + 1;
  });

  const categoryChartData = Object.entries(categoryReportMap).map(([name, count]) => ({
    name,
    count,
  }));

  // 3. Resolution Rate & Trend
  const trendData = [
    { date: 'Nov 07', resolved: 14, submitted: 18 },
    { date: 'Nov 08', resolved: 19, submitted: 21 },
    { date: 'Nov 09', resolved: 24, submitted: 20 },
    { date: 'Nov 10', resolved: 22, submitted: 25 },
    { date: 'Nov 11', resolved: 28, submitted: 24 },
    { date: 'Nov 12', resolved: 31, submitted: 29 },
    { date: 'Nov 13', resolved: 36, submitted: 30 },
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
      {/* Overview Header & Operations Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 sm:p-8 rounded-3xl bg-linear-to-r from-emerald-600/10 via-emerald-600/5 to-transparent border border-emerald-600/20">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-bold mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Head of Operations Command Center</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
            Municipal Operational Governance
          </h1>
          <p className="text-xs text-muted-foreground mt-1 max-w-xl">
            Authoritative municipal command: Triage citizen complaints, dispatch drivers directly, and audit photographic collection proofs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link to="/admin/triage">
            <Button size="sm" className="gap-2 font-bold shadow-md shadow-emerald-600/20 bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer">
              <ShieldAlert className="w-4 h-4" /> Triage & Dispatch ({submittedReports})
            </Button>
          </Link>
          <Link to="/admin/verification">
            <Button size="sm" variant="outline" className="gap-2 font-semibold cursor-pointer">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Audit Proofs
            </Button>
          </Link>
          <Button size="sm" variant="outline" onClick={handleExportCsv} disabled={isExporting} className="gap-2 font-semibold cursor-pointer">
            {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} Export CSV
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Incidents"
          value={totalReports}
          subtitle="All filed tickets"
          icon={<BarChart3 className="w-5 h-5 text-primary" />}
        />
        <StatCard
          title="Cleaned & Resolved"
          value={resolvedReports}
          subtitle="Operations verified"
          icon={<CheckCircle2 className="w-5 h-5 text-emerald-600" />}
          trend={{ value: '94% SLA', positive: true }}
        />
        <StatCard
          title="In Progress"
          value={inProgressReports}
          subtitle="Vehicles dispatched"
          icon={<Truck className="w-5 h-5 text-blue-600" />}
        />
        <StatCard
          title="Active Field Fleet"
          value={activeWorkers}
          subtitle="Drivers & compactors"
          icon={<Users className="w-5 h-5 text-purple-600" />}
        />
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Reports by Status Distribution */}
        <Card className="p-5 rounded-3xl border border-border/80 shadow-md">
          <CardHeader className="p-0 pb-4">
            <CardTitle className="text-base font-bold">Reports Distribution by Status</CardTitle>
            <p className="text-xs text-muted-foreground">
              Current state machine distribution of all municipal reports
            </p>
          </CardHeader>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusChartData}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={85}
                  paddingAngle={4}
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
                    borderRadius: '12px',
                    color: '#fff',
                    fontSize: '12px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
            {statusChartData.map((s) => (
              <div key={s.name} className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                <span className="text-muted-foreground truncate">{s.name}:</span>
                <span className="font-bold font-mono">{s.count}</span>
              </div>
            ))}
          </div>
        </Card>

        {/* 7-Day Resolution Throughput Area Chart */}
        <Card className="p-5 rounded-3xl border border-border/80 shadow-md">
          <CardHeader className="p-0 pb-4">
            <CardTitle className="text-base font-bold">Resolution Velocity & Inflow</CardTitle>
            <p className="text-xs text-muted-foreground">
              Daily submitted reports vs verified resolved cleanups
            </p>
          </CardHeader>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData}>
                <defs>
                  <linearGradient id="colorResolved" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorSubmitted" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0EA5E9" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#0EA5E9" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} tickLine={false} />
                <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: 'none',
                    borderRadius: '12px',
                    color: '#fff',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="resolved"
                  stroke="#10B981"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#colorResolved)"
                  name="Verified Cleanups"
                />
                <Area
                  type="monotone"
                  dataKey="submitted"
                  stroke="#0EA5E9"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#colorSubmitted)"
                  name="New Reports"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex items-center justify-end gap-4 text-xs font-medium">
            <span className="flex items-center gap-1.5 text-emerald-600">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Resolved Cleanups
            </span>
            <span className="flex items-center gap-1.5 text-sky-600">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-500" /> New Reports
            </span>
          </div>
        </Card>
      </div>

      {/* Fleet Compactor Radar Table */}
      <Card className="p-5 rounded-3xl border border-border/80 shadow-md">
        <div className="flex items-center justify-between pb-3 border-b border-border/80">
          <div>
            <h3 className="font-bold text-base text-foreground flex items-center gap-2">
              <Truck className="w-5 h-5 text-emerald-600" />
              Active Sanitation Fleet Radar
            </h3>
            <p className="text-xs text-muted-foreground">
              Real-time compactor and tipper vehicles registered in municipal operations
            </p>
          </div>
          <Link to="/admin/workers">
            <Button size="sm" variant="outline" className="text-xs font-bold gap-1 rounded-xl">
              Manage Fleet <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </div>

        <div className="overflow-x-auto mt-3">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border/60 text-muted-foreground uppercase font-mono text-[10px]">
                <th className="py-2.5 px-3">Vehicle</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3">Capacity</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Assigned Driver</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {vehicles.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-muted-foreground">
                    No vehicles registered yet.
                  </td>
                </tr>
              ) : (
                vehicles.map((v) => (
                  <tr key={v.id} className="hover:bg-secondary/30 transition-colors">
                    <td className="py-3 px-3 font-mono font-bold text-foreground">
                      {v.vehicle_number}
                    </td>
                    <td className="py-3 px-3 capitalize text-muted-foreground">
                      {v.vehicle_type}
                    </td>
                    <td className="py-3 px-3 font-mono font-bold text-foreground">
                      {v.capacity_kg ? `${v.capacity_kg} kg` : 'Standard'}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                          v.status === 'available'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : v.status === 'on_route'
                            ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                        }`}
                      >
                        {v.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-muted-foreground">
                      {v.driver_name || 'Unassigned'}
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
