import { CityIllustration } from '@/shared/components/CityIllustration';
import { WorkerTasks } from '../admin/FieldWork';
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getPublicReportsFeed, getCategories } from '@/lib/api';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Input';
import { Select } from '@/shared/ui/Select';
import { Card } from '@/shared/ui/Card';
import { formatDate } from '@/lib/utils';
import type { WasteReport } from '@/types';
import {
  Search,
  Recycle,
  Trash2,
  TicketCheck,
  Leaf,
  HardHat,
  TriangleAlert,
  ArrowRight,
  PlusCircle,
  MapPin,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react';

function ReportPhoto({ report }: { report: WasteReport }) {
  const [failed, setFailed] = useState<string>();
  if (report.photo_url && report.photo_url !== failed) {
    return (
      <img
        src={report.photo_url}
        loading="lazy"
        alt={report.address_description || 'Waste issue'}
        className="w-full h-full object-cover motion-safe:group-hover:scale-[1.035] transition-transform duration-300"
        onError={() => setFailed(report.photo_url ?? undefined)}
      />
    );
  }

  const category = report.category_name || '';
  const Icon = /recycl|plastic/i.test(category)
    ? Recycle
    : /construction|debris/i.test(category)
      ? HardHat
      : /hazard|electronic/i.test(category)
        ? TriangleAlert
        : /organic|food/i.test(category)
          ? Leaf
          : Trash2;
  return (
    <div
      className="feed-placeholder"
      style={{ '--tint': report.category_color || '#059669' } as React.CSSProperties}
    >
      <span>
        <Icon size={36} aria-hidden="true" />
      </span>
      Photo unavailable
    </div>
  );
}

export const PublicFeedPage: React.FC = () => {
  const [page, setPage] = useState<number>(1);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [search, setSearch] = useState<string>('');

  const [query, setQuery] = useState('');
  React.useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const { data: categories = [] } = useQuery({ queryKey: ['categories'], queryFn: getCategories });

  const {
    data: feedData,
    isLoading,
    isError,
    refetch,
    isFetching,
  } = useQuery({
    enabled: query === search.trim(),
    queryKey: ['public-reports-feed', page, statusFilter, categoryFilter, query],
    queryFn: () =>
      getPublicReportsFeed({
        page,
        limit: 12,
        status: statusFilter !== 'all' ? statusFilter : undefined,
        category_id: categoryFilter !== 'all' ? categoryFilter : undefined,
        search: query || undefined,
      }),
  });

  function clearFilters() {
    setStatusFilter('all');
    setCategoryFilter('all');
    setSearch('');
    setQuery('');
    setPage(1);
  }

  const reports = feedData?.items || [];
  const pagination = feedData?.pagination;

  return (
    <div className="ops-overview citizen-feed max-w-6xl mx-auto space-y-6">
      <section className="ops-hero">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest">
            <MapPin aria-hidden="true" size={15} /> Bengaluru
          </p>
          <h1 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight font-display">
            Neighborhood reports
          </h1>
          <p className="mt-2 text-base">Report waste, follow cleanups and find a bin nearby.</p>
          <nav className="ops-actions" aria-label="Citizen shortcuts">
            <Link className="ops-queue" to="/report">
              <PlusCircle aria-hidden="true" size={17} /> Report issue
            </Link>
            <Link to="/track">
              <TicketCheck aria-hidden="true" size={17} /> Track ticket
            </Link>
            <Link to="/bins">
              <Trash2 aria-hidden="true" size={17} /> Smart bins
            </Link>
            <Link to="/categories">
              <Recycle aria-hidden="true" size={17} /> Waste guide
            </Link>
          </nav>
        </div>
        <CityIllustration />
      </section>
      <WorkerTasks />

      {/* Filters Toolbar */}
      <section className="feed-panel rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-display font-bold">
            <SlidersHorizontal aria-hidden="true" size={17} className="text-primary" /> Reports
            {pagination && (
              <span className="rounded-full bg-secondary px-2 py-1 text-xs tabular-nums">
                {pagination.total}
              </span>
            )}
          </h2>
          <div className="flex items-center gap-3">
            {(statusFilter !== 'all' || categoryFilter !== 'all' || search) && (
              <button
                className="text-xs font-semibold underline underline-offset-4"
                onClick={clearFilters}
              >
                Clear filters
              </button>
            )}
            <Button
              variant="outline"
              size="sm"
              disabled={isFetching || query !== search.trim()}
              onClick={() => refetch()}
              className="gap-1.5"
            >
              <RefreshCw
                aria-hidden="true"
                size={15}
                className={isFetching ? 'animate-spin' : ''}
              />{' '}
              Refresh
            </Button>
          </div>
        </div>
        <div className="feed-fields grid gap-3">
          <div>
            <label htmlFor="feed-search">Search reports</label>
            <div className="relative">
              <Search
                aria-hidden="true"
                className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              />
              <Input
                id="feed-search"
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Ticket, landmark or street"
                className="pl-10"
              />
            </div>
          </div>
          <div>
            <label htmlFor="feed-status">Status</label>
            <Select
              id="feed-status"
              aria-label="Filter by status"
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
          </div>
          <div>
            <label htmlFor="feed-category">Waste type</label>
            <Select
              id="feed-category"
              aria-label="Filter by waste type"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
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
      </section>

      <p role="status" aria-atomic="true" className="sr-only">
        {query !== search.trim() || isFetching
          ? 'Updating reports'
          : pagination && !isError
            ? `${pagination.total} matching ${pagination.total === 1 ? 'report' : 'reports'}, page ${page}`
            : ''}
      </p>
      {isLoading || query !== search.trim() ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-80 rounded-2xl bg-card border border-border animate-pulse" />
          ))}
        </div>
      ) : isError ? (
        <Card className="p-8 text-center" role="status">
          Reports could not be loaded. Use Refresh to try again.
        </Card>
      ) : reports.length === 0 ? (
        <Card className="p-12 text-center border-dashed">
          <div className="w-12 h-12 rounded-2xl bg-secondary mx-auto flex items-center justify-center mb-3 text-muted-foreground">
            <SlidersHorizontal aria-hidden="true" className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-foreground">No complaints found</h3>
          <p className="text-xs text-muted-foreground mt-1 mb-5">
            Try adjusting your search or clearing the active filters.
          </p>
          <Button variant="outline" size="sm" onClick={clearFilters}>
            Clear Filters
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {reports.map((report) => (
            <Card
              key={report.id}
              className="feed-panel feed-report overflow-hidden flex flex-col justify-between group"
            >
              <div>
                <div className="relative h-44 w-full bg-secondary overflow-hidden">
                  <ReportPhoto report={report} />
                  <div className="absolute top-3 left-3">
                    <StatusBadge status={report.status} size="sm" />
                  </div>
                </div>

                <div className="p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-1.5 font-semibold truncate">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: report.category_color || '#059669' }}
                      />
                      {report.category_name || 'General waste'}
                    </span>
                    <span className="text-muted-foreground shrink-0">
                      {formatDate(report.created_at)}
                    </span>
                  </div>
                  <h3 className="flex items-start gap-1.5 font-bold text-sm">
                    <MapPin aria-hidden="true" size={16} className="mt-0.5 text-primary shrink-0" />
                    <span className="line-clamp-2 break-words">
                      {report.address_description || 'Bengaluru'}
                    </span>
                  </h3>
                  <p className="break-all font-mono text-xs text-muted-foreground">
                    {report.report_number}
                  </p>
                </div>
              </div>

              <div className="p-4 pt-0">
                <Link
                  className="feed-track"
                  to={`/track/${encodeURIComponent(report.report_number)}`}
                  aria-label={`Track progress for ${report.report_number}`}
                >
                  Track progress <ArrowRight aria-hidden="true" size={16} />
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Pagination */}
      {pagination && pagination.total_pages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
          >
            Previous
          </Button>
          <span className="text-xs font-mono text-muted-foreground">
            Page <strong className="text-foreground">{page}</strong> of{' '}
            <strong className="text-foreground">{pagination.total_pages}</strong>
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage((p) => Math.min(pagination.total_pages, p + 1))}
            disabled={page >= pagination.total_pages}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
};
