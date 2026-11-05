import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getReports } from '@/lib/api';
import { useAuth } from '@/features/auth/AuthProvider';
import { StatCard } from '@/shared/components/StatCard';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { Button } from '@/shared/ui/Button';
import { Card, CardHeader, CardTitle, CardContent } from '@/shared/ui/Card';
import { EmptyState } from '@/shared/components/EmptyState';
import { generateWastePhotoSvg } from '@/lib/placeholders';
import { formatDate } from '@/lib/utils';
import { PlusCircle, FileText, CheckCircle2, Clock, MapPin, ArrowRight } from 'lucide-react';

export const CitizenHome: React.FC = () => {
  const { user } = useAuth();

  const { data, isLoading } = useQuery({
    queryKey: ['my-reports', user?.id],
    queryFn: () => getReports({ reporter_id: user?.id, limit: 10 }),
    enabled: !!user?.id,
  });

  const reports = data?.items || [];
  const total = reports.length;
  const resolved = reports.filter((r) => r.status === 'resolved').length;
  const inProgress = reports.filter((r) => r.status === 'in_progress' || r.status === 'assigned').length;

  return (
    <div className="space-y-8">
      {/* Welcome & Primary Action Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-6 sm:p-8 rounded-2xl bg-linear-to-r from-emerald-700 to-teal-800 text-white shadow-md">
        <div>
          <span className="text-xs uppercase font-mono tracking-wider text-emerald-200">
            Citizen Civic Portal
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1">
            Welcome back, {user?.name}
          </h1>
          <p className="text-sm text-emerald-100/90 mt-1 max-w-xl">
            Spot waste overflow or illegal dumping in your neighborhood? Submit a geotagged photo for rapid municipal clearance.
          </p>
        </div>
        <Link to="/citizen/report" className="w-full sm:w-auto">
          <Button
            size="lg"
            className="w-full sm:w-auto bg-white text-emerald-900 hover:bg-emerald-50 font-bold shadow-lg gap-2 text-base"
          >
            <PlusCircle className="w-5 h-5 text-emerald-600" />
            Report Waste Issue
          </Button>
        </Link>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="My Total Reports"
          value={total}
          subtitle="All filed incidents"
          icon={<FileText className="w-5 h-5" />}
        />
        <StatCard
          title="In Progress"
          value={inProgress}
          subtitle="Dispatched or cleaning"
          icon={<Clock className="w-5 h-5" />}
        />
        <StatCard
          title="Cleaned & Resolved"
          value={resolved}
          subtitle="Supervisor verified"
          icon={<CheckCircle2 className="w-5 h-5" />}
        />
      </div>

      {/* Recent Reports Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-foreground">Recent Submissions</h2>
            <p className="text-xs text-muted-foreground">Track live municipal progress on your tickets</p>
          </div>
          <Link to="/citizen/reports">
            <Button variant="ghost" size="sm" className="gap-1 text-xs">
              View All <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 gap-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-24 rounded-xl bg-card border border-border animate-pulse" />
            ))}
          </div>
        ) : reports.length === 0 ? (
          <EmptyState
            icon={<FileText className="w-8 h-8" />}
            title="No Reports Filed Yet"
            description="You have not submitted any waste reports. Help keep your neighborhood clean by filing your first report."
            actionLabel="File a Report"
            onAction={() => (window.location.href = '/citizen/report')}
          />
        ) : (
          <div className="grid grid-cols-1 gap-3">
            {reports.slice(0, 5).map((r) => (
              <Link
                key={r.id}
                to={`/citizen/reports/${r.id}`}
                className="group block p-4 rounded-xl border border-border bg-card hover:border-primary/50 hover:shadow-xs transition-all"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <img
                      src={r.photo_url || generateWastePhotoSvg(r.category_name || 'GENERAL', r.report_number || 'CIVIC', r.status || 'submitted')}
                      alt="Thumbnail"
                      className="w-14 h-14 rounded-lg object-cover border border-border shrink-0"
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-foreground">
                          {r.report_number}
                        </span>
                        <StatusBadge status={r.status} size="sm" />
                      </div>
                      <p className="text-sm font-semibold text-foreground mt-1 line-clamp-1 group-hover:text-primary transition-colors">
                        {r.address_description}
                      </p>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1">
                        <span>{r.category_name}</span>
                        <span>•</span>
                        <span>{formatDate(r.created_at)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 self-end sm:self-center">
                    <span className="text-xs font-medium text-primary group-hover:translate-x-0.5 transition-transform">
                      View Status Timeline →
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

