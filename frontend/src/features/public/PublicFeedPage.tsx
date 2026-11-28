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
import { generateWastePhotoSvg } from '@/lib/placeholders';
import {
  Search,
  CheckCircle2,
  ArrowRight,
  PlusCircle,
  MapPin,
  Scale,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react';

export const PublicFeedPage: React.FC = () => {
  const [page, setPage] = useState<number>(1);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [search, setSearch] = useState<string>('');

  const { data: categories = [] } = useQuery({ queryKey: ['categories'], queryFn: getCategories });

  const {
    data: feedData,
    isLoading,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ['public-reports-feed', page, statusFilter, categoryFilter, search],
    queryFn: () =>
      getPublicReportsFeed({
        page,
        limit: 12,
        status: statusFilter !== 'all' ? statusFilter : undefined,
        category_id: categoryFilter !== 'all' ? categoryFilter : undefined,
        search: search.trim() || undefined,
      }),
  });

  const reports = feedData?.items || [];
  const pagination = feedData?.pagination;

  return (
    <div className="max-w-6xl mx-auto py-4 sm:py-6 space-y-6 animate-in fade-in duration-200">
      {/* Clean Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-border/60">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            Public Transparency
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-foreground font-display">
            Live Complaints Feed
          </h1>
          <p className="mt-1 text-sm text-muted-foreground max-w-xl">
            Browse active municipal waste reports, ongoing cleanups, and verified resolutions.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            className="gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Link to="/report">
            <Button size="sm" className="gap-1.5">
              <PlusCircle className="w-4 h-4" />
              Report Issue
            </Button>
          </Link>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search ticket, landmark, or street..."
              className="pl-10"
            />
          </div>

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

        {/* Quick Status Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all', label: 'All' },
            { id: 'resolved', label: 'Resolved' },
            { id: 'in_progress', label: 'In Progress' },
            { id: 'verified', label: 'Verified' },
            { id: 'submitted', label: 'Submitted' },
          ].map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => {
                setStatusFilter(chip.id);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                statusFilter === chip.id
                  ? 'bg-primary text-primary-foreground font-semibold'
                  : 'bg-secondary/70 text-muted-foreground hover:text-foreground hover:bg-secondary'
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      {/* Reports Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-80 rounded-2xl bg-card border border-border animate-pulse" />
          ))}
        </div>
      ) : reports.length === 0 ? (
        <Card className="p-12 text-center border-dashed">
          <div className="w-12 h-12 rounded-2xl bg-secondary mx-auto flex items-center justify-center mb-3 text-muted-foreground">
            <SlidersHorizontal className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-foreground">No complaints found</h3>
          <p className="text-xs text-muted-foreground mt-1 mb-5">
            Try adjusting your search or clearing the active filters.
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setStatusFilter('all');
              setCategoryFilter('all');
              setSearch('');
            }}
          >
            Clear Filters
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {reports.map((report) => (
            <Card
              key={report.id}
              className="overflow-hidden flex flex-col justify-between hover:border-primary/40 hover:shadow-md transition-all duration-200 group"
            >
              <div>
                <div className="relative h-44 w-full bg-secondary overflow-hidden">
                  <img
                    src={
                      report.photo_url ||
                      generateWastePhotoSvg(
                        report.category_name || 'GENERAL',
                        report.report_number || 'CIVIC',
                        report.status || 'submitted'
                      )
                    }
                    alt={report.address_description || 'Waste issue'}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = generateWastePhotoSvg(
                        report.category_name || 'GENERAL',
                        report.report_number || 'CIVIC',
                        report.status || 'submitted'
                      );
                    }}
                  />
                  <div className="absolute top-3 left-3">
                    <StatusBadge status={report.status} size="sm" />
                  </div>
                  {report.status === 'resolved' && (
                    <div className="absolute bottom-2.5 right-2.5 px-2 py-1 rounded-lg bg-emerald-600/90 text-white font-mono text-[10px] font-semibold flex items-center gap-1 backdrop-blur-xs">
                      <CheckCircle2 className="w-3 h-3" /> Resolved
                    </div>
                  )}
                </div>

                <div className="p-4 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-semibold text-foreground">
                      {report.report_number}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      {formatDate(report.created_at)}
                    </span>
                  </div>

                  <h3 className="font-bold text-sm text-foreground line-clamp-1">
                    {report.address_description || 'Civic Incident'}
                  </h3>

                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground truncate">
                    <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
                    <span className="truncate">{report.address_description || 'Bengaluru'}</span>
                  </div>

                  <div className="flex items-center justify-between pt-1 text-xs">
                    <span className="flex items-center gap-1.5 text-muted-foreground font-medium truncate">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: report.category_color || '#059669' }}
                      />
                      {report.category_name}
                    </span>

                    {report.proof_weight_kg && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
                        <Scale className="w-3 h-3" /> {report.proof_weight_kg} kg
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="p-4 pt-0">
                <Link to={`/track/${encodeURIComponent(report.report_number)}`}>
                  <Button variant="outline" size="sm" className="w-full gap-1.5">
                    Track Progress <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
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
