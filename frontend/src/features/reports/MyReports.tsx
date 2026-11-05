import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getReports, getWards, getCategories } from '@/lib/api';
import { useAuth } from '@/features/auth/AuthProvider';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { EmptyState } from '@/shared/components/EmptyState';
import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Input';
import { Select } from '@/shared/ui/Select';
import { formatDate } from '@/lib/utils';
import { generateWastePhotoSvg } from '@/lib/placeholders';
import { PlusCircle, Search, Filter, FileText, ArrowRight } from 'lucide-react';

export const MyReports: React.FC = () => {
  const { user } = useAuth();
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [wardFilter, setWardFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [page, setPage] = useState<number>(1);

  const { data: wards = [] } = useQuery({ queryKey: ['wards'], queryFn: getWards });
  const { data: categories = [] } = useQuery({ queryKey: ['categories'], queryFn: getCategories });

  const { data, isLoading } = useQuery({
    queryKey: ['my-reports-list', user?.id, statusFilter, wardFilter, page],
    queryFn: () =>
      getReports({
        reporter_id: user?.id,
        status: statusFilter !== 'all' ? statusFilter : undefined,
        ward_id: wardFilter !== 'all' ? wardFilter : undefined,
        page,
        limit: 10,
      }),
    enabled: !!user?.id,
  });

  const reports = data?.items || [];
  const pagination = data?.pagination;

  // Client-side text filter on the page
  const filteredReports = reports.filter((r) => {
    if (categoryFilter !== 'all' && r.category_id !== categoryFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        r.report_number.toLowerCase().includes(q) ||
        r.address_description.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">My Waste Reports</h1>
          <p className="text-xs text-muted-foreground">
            History and live status transitions of all tickets filed under your profile.
          </p>
        </div>
        <Link to="/citizen/report">
          <Button className="gap-2">
            <PlusCircle className="w-4 h-4" /> File New Report
          </Button>
        </Link>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="p-4 rounded-xl border border-border bg-card space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by ticket # or street landmark..."
              className="pl-9"
            />
          </div>
          <div className="grid grid-cols-3 gap-2 sm:w-auto">
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">All Statuses</option>
              <option value="submitted">Submitted</option>
              <option value="verified">Verified</option>
              <option value="assigned">Assigned</option>
              <option value="in_progress">In Progress</option>
              <option value="resolved">Resolved</option>
              <option value="rejected">Rejected</option>
            </Select>

            <Select
              value={wardFilter}
              onChange={(e) => {
                setWardFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">All Wards</option>
              {wards.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </Select>

            <Select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="all">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </div>

      {/* Reports Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-xl bg-card border border-border animate-pulse" />
          ))}
        </div>
      ) : filteredReports.length === 0 ? (
        <EmptyState
          icon={<FileText className="w-8 h-8" />}
          title="No Reports Match Filters"
          description="Try broadening your status or category filters, or submit a new report."
          actionLabel="Clear Filters"
          onAction={() => {
            setStatusFilter('all');
            setWardFilter('all');
            setCategoryFilter('all');
            setSearchQuery('');
          }}
        />
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {filteredReports.map((r) => (
            <Link
              key={r.id}
              to={`/citizen/reports/${r.id}`}
              className="group block p-4 rounded-xl border border-border bg-card hover:border-primary/50 hover:shadow-xs transition-all"
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-start gap-4">
                  <img
                    src={r.photo_url || generateWastePhotoSvg(r.category_name || 'GENERAL', r.report_number || 'CIVIC', r.status || 'submitted')}
                    alt={r.report_number}
                    className="w-16 h-16 rounded-lg object-cover border border-border shrink-0"
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-foreground">
                        {r.report_number}
                      </span>
                      <StatusBadge status={r.status} size="sm" />
                      <span className="text-[11px] font-medium text-muted-foreground">
                        • Priority: <strong className="uppercase text-primary">{r.priority}</strong>
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-foreground mt-1 group-hover:text-primary transition-colors">
                      {r.address_description}
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
                      {r.description}
                    </p>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground mt-2">
                      <span className="flex items-center gap-1">
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: r.category_color }}
                        />
                        {r.category_name}
                      </span>
                      <span>•</span>
                      <span>{r.ward_name}</span>
                      <span>•</span>
                      <span>{formatDate(r.created_at)}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end md:self-center">
                  <span className="text-xs font-semibold text-primary group-hover:translate-x-1 transition-transform">
                    View Details →
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Pagination controls */}
      {pagination && pagination.total_pages > 1 && (
        <div className="flex items-center justify-between pt-4 border-t border-border">
          <span className="text-xs text-muted-foreground">
            Showing Page {pagination.page} of {pagination.total_pages} ({pagination.total} reports)
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= pagination.total_pages}
              onClick={() => setPage(page + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

