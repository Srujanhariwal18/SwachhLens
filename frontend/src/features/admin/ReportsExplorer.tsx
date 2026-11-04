import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getReports, getWards, getCategories, exportReportsCsv } from '@/lib/api';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { EmptyState } from '@/shared/components/EmptyState';
import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Input';
import { Select } from '@/shared/ui/Select';
import { Card } from '@/shared/ui/Card';
import { formatDate } from '@/lib/utils';
import { Download, Search, Filter, Layers, ExternalLink, Loader2 } from 'lucide-react';

export const ReportsExplorer: React.FC = () => {
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [wardFilter, setWardFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  const { data: wards = [] } = useQuery({ queryKey: ['wards'], queryFn: getWards });
  const { data: categories = [] } = useQuery({ queryKey: ['categories'], queryFn: getCategories });

  const { data, isLoading } = useQuery({
    queryKey: ['admin-reports-explorer', statusFilter, wardFilter, page],
    queryFn: () =>
      getReports({
        status: statusFilter !== 'all' ? statusFilter : undefined,
        ward_id: wardFilter !== 'all' ? wardFilter : undefined,
        page,
        limit: 20,
      }),
  });

  const reports = data?.items || [];
  const pagination = data?.pagination;

  const filteredReports = reports.filter((r) => {
    if (categoryFilter !== 'all' && r.category_id !== categoryFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        r.report_number.toLowerCase().includes(q) ||
        r.address_description.toLowerCase().includes(q) ||
        (r.driver_name && r.driver_name.toLowerCase().includes(q))
      );
    }
    return true;
  });

  // Handle real CSV download from MSW endpoint
  const handleExportCsv = async () => {
    try {
      setIsExporting(true);
      const blob = await exportReportsCsv();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bbmp-waste-reports-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err) {
      console.error('Failed to export CSV', err);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Export CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Municipal Waste Reports Explorer
          </h1>
          <p className="text-xs text-muted-foreground">
            Audit system-wide incident state transitions, driver assignments, and export compliance CSVs.
          </p>
        </div>
        <Button
          onClick={handleExportCsv}
          disabled={isExporting}
          className="gap-2 bg-emerald-700 hover:bg-emerald-800 font-bold"
        >
          {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
          Export Verified CSV
        </Button>
      </div>

      {/* Filter & Search Bar */}
      <Card className="p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by ticket #, location landmark, or driver..."
              className="pl-9"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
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
      </Card>

      {/* Reports Table */}
      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-12 bg-secondary/50 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : filteredReports.length === 0 ? (
          <EmptyState
            icon={<Layers className="w-8 h-8" />}
            title="No Incidents Match Search"
            description="Adjust your filters or query to review other tickets."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-secondary/60 border-b border-border text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="py-3 px-4">Ticket</th>
                  <th className="py-3 px-4">Ward</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Driver / Fleet</th>
                  <th className="py-3 px-4">Reported</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredReports.map((r) => (
                  <tr key={r.id} className="hover:bg-secondary/30 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-mono text-xs font-bold text-foreground">
                        {r.report_number}
                      </div>
                      <div className="text-xs text-muted-foreground line-clamp-1 max-w-[200px]">
                        {r.address_description}
                      </div>
                    </td>

                    <td className="py-3 px-4 text-xs font-medium text-foreground">
                      {r.ward_name}
                    </td>

                    <td className="py-3 px-4 text-xs">
                      <span className="flex items-center gap-1.5 font-medium">
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: r.category_color }}
                        />
                        {r.category_name}
                      </span>
                    </td>

                    <td className="py-3 px-4">
                      <StatusBadge status={r.status} size="sm" />
                    </td>

                    <td className="py-3 px-4 text-xs">
                      {r.driver_name ? (
                        <div>
                          <div className="font-semibold text-foreground">{r.driver_name}</div>
                          <div className="text-[10px] font-mono text-muted-foreground">
                            {r.vehicle_registration || 'Vehicle'}
                          </div>
                        </div>
                      ) : (
                        <span className="text-muted-foreground italic">Unassigned</span>
                      )}
                    </td>

                    <td className="py-3 px-4 text-xs text-muted-foreground font-mono">
                      {formatDate(r.created_at)}
                    </td>

                    <td className="py-3 px-4 text-right">
                      <Link to={`/citizen/reports/${r.id}`}>
                        <Button variant="ghost" size="sm" className="h-8 text-xs gap-1">
                          Inspect <ExternalLink className="w-3 h-3" />
                        </Button>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Pagination */}
      {pagination && pagination.total_pages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <span className="text-xs text-muted-foreground">
            Page {pagination.page} of {pagination.total_pages} ({pagination.total} records)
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

