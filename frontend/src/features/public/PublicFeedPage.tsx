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
  Filter,
  CheckCircle2,
  Clock,
  ArrowRight,
  PlusCircle,
  MapPin,
  Scale,
  Sparkles,
  RefreshCw,
  SlidersHorizontal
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
    <div className="max-w-6xl mx-auto py-6 sm:py-8 space-y-8 animate-in fade-in duration-300">
      {/* Top Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-linear-to-b from-primary/15 via-primary/5 to-transparent border border-primary/20 p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-bold mb-2.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Transparent Bengaluru Civic Operations</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground font-display">
              Public Live Complaints & Cleanups Feed
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1 max-w-2xl leading-relaxed">
              Inspect all municipal waste complaints, active collection dispatches, and photographic
              cleanliness proofs verified by the Head of Operations.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              className="gap-1.5 text-xs font-bold rounded-xl cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} /> Refresh Feed
            </Button>
            <Link to="/report">
              <Button size="sm" className="gap-2 font-bold shadow-md shadow-emerald-600/20 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl px-4 py-2 cursor-pointer">
                <PlusCircle className="w-4 h-4" /> Report Waste
              </Button>
            </Link>
          </div>
        </div>

        {/* Filter Controls Bar */}
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search ticket, landmark, or street..."
              className="pl-10 text-xs bg-card rounded-xl h-10 border-border/80"
            />
          </div>

          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="text-xs bg-card rounded-xl h-10 border-border/80"
          >
            <option value="all">All Operational Statuses</option>
            <option value="submitted">Submitted</option>
            <option value="verified">Verified by Operations</option>
            <option value="assigned">Driver Dispatched</option>
            <option value="in_progress">Collection In Progress</option>
            <option value="resolved">Cleaned & Resolved</option>
            <option value="rejected">Rejected</option>
          </Select>

          <Select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="text-xs bg-card rounded-xl h-10 border-border/80"
          >
            <option value="all">All Waste Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </div>

        {/* Quick Status Chips */}
        <div className="mt-4 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-[11px] text-muted-foreground font-medium mr-1">Quick Filters:</span>
          {[
            { id: 'all', label: 'All Items' },
            { id: 'resolved', label: 'Cleaned & Proof Verified' },
            { id: 'in_progress', label: 'In Progress' },
            { id: 'assigned', label: 'Driver Dispatched' },
          ].map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => {
                setStatusFilter(chip.id);
                setPage(1);
              }}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                statusFilter === chip.id
                  ? 'bg-emerald-600 text-white font-bold shadow-xs'
                  : 'bg-secondary/80 text-muted-foreground hover:text-foreground hover:bg-secondary'
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      {/* Grid of Complaints */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-80 rounded-2xl bg-card border border-border animate-pulse" />
          ))}
        </div>
      ) : reports.length === 0 ? (
        <Card className="p-12 text-center border-dashed border-border/80">
          <div className="w-14 h-14 rounded-2xl bg-secondary mx-auto flex items-center justify-center mb-3 text-muted-foreground">
            <SlidersHorizontal className="w-7 h-7" />
          </div>
          <h3 className="text-base font-bold text-foreground">No Complaints Found</h3>
          <p className="text-xs text-muted-foreground mt-1 mb-5">
            Try adjusting your search criteria or filter selections to view complaints.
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
            Clear All Filters
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {reports.map((report) => (
            <Card
              key={report.id}
              className="overflow-hidden flex flex-col justify-between hover:border-primary/50 transition-all duration-200 group"
            >
              <div>
                {/* Photo Header */}
                <div className="relative h-44 w-full bg-muted overflow-hidden">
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
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute top-2.5 left-2.5">
                    <StatusBadge status={report.status} />
                  </div>
                  {report.status === 'resolved' && (
                    <div className="absolute bottom-2.5 right-2.5 px-2 py-1 rounded-md bg-emerald-600/90 text-white font-mono text-[10px] font-bold flex items-center gap-1 shadow-sm backdrop-blur-xs">
                      <CheckCircle2 className="w-3 h-3" /> Proof Verified
                    </div>
                  )}
                </div>

                {/* Card Content */}
                <div className="p-4 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-bold text-foreground">
                      {report.report_number}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      {formatDate(report.created_at)}
                    </span>
                  </div>

                  <h3 className="font-bold text-sm text-foreground line-clamp-1">
                    {report.address_description || 'Civic Incident'}
                  </h3>

                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1 truncate">
                      <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
                      {report.address_description || 'Bengaluru Municipal Operational Sector'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 pt-1 text-xs">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: report.category_color }}
                    />
                    <span className="text-muted-foreground font-medium truncate">
                      {report.category_name}
                    </span>
                  </div>

                  {report.proof_weight_kg && (
                    <div className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded">
                      <Scale className="w-3 h-3" /> {report.proof_weight_kg} kg collected
                    </div>
                  )}
                </div>
              </div>

              {/* Card Footer */}
              <div className="p-4 pt-0">
                <Link to={`/track/${report.report_number}`}>
                  <Button variant="outline" size="sm" className="w-full gap-1.5 text-xs font-semibold group-hover:border-primary/60">
                    Track Progress <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Pagination Controls */}
      {pagination && pagination.total_pages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-4">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="text-xs"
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
            className="text-xs"
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
};
