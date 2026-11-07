import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getReports, getWards, getCategories, exportReportsCsv, updateReportStatus } from '@/lib/api';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { StatusTimeline } from '@/shared/components/StatusTimeline';
import { EmptyState } from '@/shared/components/EmptyState';
import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Input';
import { Select } from '@/shared/ui/Select';
import { Card } from '@/shared/ui/Card';
import { formatDate } from '@/lib/utils';
import { generateWastePhotoSvg, generateProofPhotoSvg } from '@/lib/placeholders';
import { WasteReport } from '@/types';
import { 
  Download, 
  Search, 
  Layers, 
  ExternalLink, 
  Loader2, 
  Eye, 
  X, 
  MapPin, 
  Truck, 
  CheckCircle2, 
  AlertTriangle,
  ShieldCheck
} from 'lucide-react';

export const ReportsExplorer: React.FC = () => {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [wardFilter, setWardFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [selectedReport, setSelectedReport] = useState<WasteReport | null>(null);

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

  const verifyMutation = useMutation({
    mutationFn: (reportId: string) =>
      updateReportStatus(reportId, 'verified', 'Verified on-site by Admin Operations.'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-reports-explorer'] });
      queryClient.invalidateQueries({ queryKey: ['triage-reports'] });
      if (selectedReport) {
        setSelectedReport({ ...selectedReport, status: 'verified' });
      }
    },
  });

  const reports = data?.items || [];
  const pagination = data?.pagination;

  const filteredReports = reports.filter((r) => {
    if (categoryFilter !== 'all' && r.category_id !== categoryFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        (r.report_number && r.report_number.toLowerCase().includes(q)) ||
        (r.address_description && r.address_description.toLowerCase().includes(q)) ||
        (r.driver_name && r.driver_name.toLowerCase().includes(q)) ||
        (r.ward_name && r.ward_name.toLowerCase().includes(q))
      );
    }
    return true;
  });

  // Handle real CSV download from endpoint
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

  const parseCoord = (val: unknown, fallback: number) => {
    if (typeof val === 'number') return val;
    const n = parseFloat(String(val));
    return isNaN(n) ? fallback : n;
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
                            {r.vehicle_registration || 'Fleet Vehicle'}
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
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setSelectedReport(r)}
                          className="h-8 text-xs gap-1 font-semibold hover:bg-secondary"
                        >
                          <Eye className="w-3.5 h-3.5 text-primary" /> Inspect ↗
                        </Button>
                      </div>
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

      {/* Interactive Quick Inspect Modal */}
      {selectedReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-card border border-border rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-border flex items-center justify-between bg-secondary/30">
              <div className="flex items-center gap-3">
                <span className="font-mono font-bold text-base sm:text-lg text-foreground">
                  {selectedReport.report_number}
                </span>
                <StatusBadge status={selectedReport.status} size="sm" />
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedReport(null)}
                className="h-8 w-8 p-0 rounded-full"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto space-y-5 flex-1 text-sm">
              {/* Rejection Alert */}
              {selectedReport.status === 'rejected' && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 dark:bg-rose-950/40 dark:border-rose-900 text-rose-900 dark:text-rose-200 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-xs">Incident Rejected by Supervisor</div>
                    <p className="text-xs mt-0.5 text-rose-800 dark:text-rose-300">
                      {selectedReport.rejection_reason || 'Sub-threshold or private property incident.'}
                    </p>
                  </div>
                </div>
              )}

              {/* Status Timeline */}
              <StatusTimeline
                currentStatus={selectedReport.status}
                rejectionReason={selectedReport.rejection_reason}
              />

              {/* Photos Comparison */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Citizen Photo */}
                <Card className="overflow-hidden">
                  <div className="p-2.5 bg-secondary/50 border-b border-border text-xs font-semibold flex items-center justify-between">
                    <span>Citizen Reported Photo</span>
                    <span className="text-[10px] text-muted-foreground font-mono">Original</span>
                  </div>
                  <img
                    src={selectedReport.photo_url || generateWastePhotoSvg(selectedReport.category_name || 'GENERAL', selectedReport.report_number, selectedReport.status)}
                    alt="Citizen waste report"
                    className="w-full h-44 object-cover"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = generateWastePhotoSvg(selectedReport.category_name || 'GENERAL', selectedReport.report_number, selectedReport.status);
                    }}
                  />
                  <div className="p-2.5 text-xs text-muted-foreground">
                    {selectedReport.description || selectedReport.address_description}
                  </div>
                </Card>

                {/* Driver Proof Photo */}
                {selectedReport.proof_photo_url ? (
                  <Card className="overflow-hidden border-emerald-500/40">
                    <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/40 border-b border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center justify-between">
                      <span className="flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Driver Cleanup Proof
                      </span>
                      <span className="font-mono">{selectedReport.proof_weight_kg || 0} kg</span>
                    </div>
                    <img
                      src={selectedReport.proof_photo_url}
                      alt="Driver cleanup evidence"
                      className="w-full h-44 object-cover"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src = generateProofPhotoSvg(selectedReport.report_number, `${selectedReport.proof_weight_kg || 0} kg collected`);
                      }}
                    />
                    <div className="p-2.5 text-xs text-muted-foreground">
                      {selectedReport.proof_notes || 'Perimeter swept and sanitized by municipal crew.'}
                    </div>
                  </Card>
                ) : (
                  <Card className="p-4 flex flex-col items-center justify-center text-center border-dashed border-border bg-card/40">
                    <Truck className="w-7 h-7 text-muted-foreground mb-1.5" />
                    <div className="text-xs font-semibold text-foreground">Awaiting Driver Cleanup</div>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      Cleanup proof photo & collected weight will appear once driver finishes collection.
                    </p>
                  </Card>
                )}
              </div>

              {/* Incident Metadata & Location */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Card className="p-3.5 space-y-2 text-xs">
                  <div className="font-semibold uppercase tracking-wider text-muted-foreground text-[10px]">
                    Incident Overview
                  </div>
                  <div className="flex justify-between py-1 border-b border-border/50">
                    <span className="text-muted-foreground">Ward:</span>
                    <span className="font-semibold text-foreground">{selectedReport.ward_name}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-border/50">
                    <span className="text-muted-foreground">Category:</span>
                    <span className="font-semibold text-foreground">{selectedReport.category_name}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-border/50">
                    <span className="text-muted-foreground">Priority:</span>
                    <span className="font-bold uppercase text-primary">{selectedReport.priority}</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-muted-foreground">Reported On:</span>
                    <span className="font-mono text-foreground">{formatDate(selectedReport.created_at)}</span>
                  </div>
                </Card>

                <Card className="p-3.5 space-y-2 text-xs">
                  <div className="font-semibold uppercase tracking-wider text-muted-foreground text-[10px]">
                    Location & Fleet Assignment
                  </div>
                  <div className="flex items-start gap-1.5 py-1 border-b border-border/50">
                    <MapPin className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
                    <span className="text-foreground">{selectedReport.address_description}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-border/50 font-mono text-[11px]">
                    <span className="text-muted-foreground">GPS:</span>
                    <span className="text-foreground">
                      {parseCoord(selectedReport.latitude, 12.9716).toFixed(5)}, {parseCoord(selectedReport.longitude, 77.5946).toFixed(5)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-muted-foreground">Assigned Driver:</span>
                    <span className="font-semibold text-foreground">
                      {selectedReport.driver_name || 'Unassigned'}
                    </span>
                  </div>
                </Card>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-border flex items-center justify-between bg-secondary/20">
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${parseCoord(selectedReport.latitude, 12.9716)},${parseCoord(selectedReport.longitude, 77.5946)}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button variant="outline" size="sm" className="gap-1.5 text-xs">
                  <ExternalLink className="w-3.5 h-3.5" /> View on Map
                </Button>
              </a>
              <div className="flex items-center gap-2">
                {selectedReport.status === 'submitted' && (
                  <Button
                    size="sm"
                    variant="default"
                    onClick={() => verifyMutation.mutate(selectedReport.id)}
                    isLoading={verifyMutation.isPending}
                    className="gap-1.5 text-xs bg-sky-600 hover:bg-sky-700 font-bold"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" /> Verify Incident
                  </Button>
                )}
                <Button variant="outline" size="sm" onClick={() => setSelectedReport(null)}>
                  Close
                </Button>
                <Link to={`/admin/reports/${selectedReport.id}`}>
                  <Button size="sm" className="gap-1.5 text-xs bg-emerald-700 hover:bg-emerald-800">
                    Open Dedicated Page <ExternalLink className="w-3.5 h-3.5" />
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
