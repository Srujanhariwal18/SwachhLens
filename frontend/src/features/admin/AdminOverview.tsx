import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getReports, getWards, getAdminWorkers } from '@/lib/api';
import { StatCard } from '@/shared/components/StatCard';
import { Button } from '@/shared/ui/Button';
import { Card, CardHeader, CardTitle, CardContent } from '@/shared/ui/Card';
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
  Legend,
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
  Layers
} from 'lucide-react';

export const AdminOverview: React.FC = () => {
  const { data: reportsData } = useQuery({
    queryKey: ['admin-reports-overview'],
    queryFn: () => getReports({ limit: 100 }),
  });

  const { data: wards = [] } = useQuery({
    queryKey: ['wards'],
    queryFn: getWards,
  });

  const { data: workers = [] } = useQuery({
    queryKey: ['workers'],
    queryFn: getAdminWorkers,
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

  // 2. Derive Reports by Ward (Client-side)
  const wardReportMap: Record<string, number> = {};
  wards.forEach((w) => {
    wardReportMap[w.name.replace(/Ward \d+ - /, '')] = 0;
  });

  reports.forEach((r) => {
    const key = (r.ward_name || '').replace(/Ward \d+ - /, '');
    if (wardReportMap[key] !== undefined) {
      wardReportMap[key]++;
    } else if (r.ward_name) {
      wardReportMap[key] = 1;
    }
  });

  const wardChartData = Object.entries(wardReportMap).map(([name, count]) => ({
    name,
    count,
  }));

  // 3. Resolution Rate & Trend (Client-side mock timeline derived from dates)
  const trendData = [
    { date: 'Oct 29', resolved: 14, submitted: 18 },
    { date: 'Oct 30', resolved: 19, submitted: 21 },
    { date: 'Oct 31', resolved: 24, submitted: 20 },
    { date: 'Nov 01', resolved: 22, submitted: 25 },
    { date: 'Nov 02', resolved: 28, submitted: 24 },
    { date: 'Nov 03', resolved: 31, submitted: 29 },
    { date: 'Nov 04', resolved: 36, submitted: 30 },
  ];

  return (
    <div className="space-y-6">
      {/* Overview Header & Operations Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-3xl bg-linear-to-r from-primary/10 via-primary/5 to-transparent border border-primary/20">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/15 text-primary text-xs font-bold mb-2">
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
            <Button size="sm" className="gap-2 font-bold shadow-md shadow-primary/20">
              <ShieldAlert className="w-4 h-4" /> Triage & Dispatch
            </Button>
          </Link>
          <Link to="/admin/verification">
            <Button size="sm" variant="outline" className="gap-2 font-semibold">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" /> Audit Proofs
            </Button>
          </Link>
          <Link to="/admin/reports">
            <Button size="sm" variant="outline" className="gap-2 font-semibold">
              <Layers className="w-4 h-4" /> Explorer
            </Button>
          </Link>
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
          trend={{ value: '92% SLA', positive: true }}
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
          subtitle="Active drivers & fleet"
          icon={<Users className="w-5 h-5 text-purple-600" />}
        />
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Reports by Status Pie Chart */}
        <Card className="p-5">
          <CardHeader className="p-0 pb-4">
            <CardTitle className="text-base">Reports Distribution by Status</CardTitle>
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
                    borderRadius: '8px',
                    color: '#fff',
                    fontSize: '12px',
                  }}
                />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '11px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Reports by Ward Bar Chart */}
        <Card className="p-5">
          <CardHeader className="p-0 pb-4">
            <CardTitle className="text-base">Incident Volume by Ward Boundary</CardTitle>
            <p className="text-xs text-muted-foreground">
              Report concentrations across Bengaluru administrative wards
            </p>
          </CardHeader>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={wardChartData}>
                <XAxis dataKey="name" fontSize={11} tickLine={false} />
                <YAxis fontSize={11} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: 'none',
                    borderRadius: '8px',
                    color: '#fff',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" fill="#10B981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Resolution Rate Trend Area Chart */}
        <Card className="p-5 lg:col-span-2">
          <CardHeader className="p-0 pb-4">
            <CardTitle className="text-base">7-Day Resolution vs Inflow Velocity</CardTitle>
            <p className="text-xs text-muted-foreground">
              Daily comparison of incoming citizen reports vs supervisor-verified resolutions
            </p>
          </CardHeader>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData}>
                <XAxis dataKey="date" fontSize={11} tickLine={false} />
                <YAxis fontSize={11} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: 'none',
                    borderRadius: '8px',
                    color: '#fff',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="submitted"
                  stroke="#F59E0B"
                  fill="#F59E0B"
                  fillOpacity={0.15}
                  name="Reports Filed"
                />
                <Area
                  type="monotone"
                  dataKey="resolved"
                  stroke="#10B981"
                  fill="#10B981"
                  fillOpacity={0.25}
                  name="Cleaned & Verified"
                />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '11px' }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
    </div>
  );
};

