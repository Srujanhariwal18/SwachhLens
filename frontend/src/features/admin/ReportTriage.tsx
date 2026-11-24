import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getReports, getAdminWorkers, assignDriver, updateReportStatus } from '@/lib/api';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Dialog } from '@/shared/ui/Dialog';
import { Input } from '@/shared/ui/Input';
import { Textarea } from '@/shared/ui/Textarea';
import { Select } from '@/shared/ui/Select';
import { formatDate } from '@/lib/utils';
import { generateWastePhotoSvg } from '@/lib/placeholders';
import { 
  ShieldAlert, 
  MapPin, 
  Clock, 
  Truck, 
  CheckCircle2, 
  XCircle, 
  Search, 
  RefreshCw, 
  AlertTriangle,
  ArrowRight,
  Filter
} from 'lucide-react';
import { WasteReport, Worker } from '@/types';

export const ReportTriage: React.FC = () => {
  const queryClient = useQueryClient();
  const [selectedReport, setSelectedReport] = useState<WasteReport | null>(null);
  const [selectedDriverId, setSelectedDriverId] = useState<string>('');
  const [dispatchNotes, setDispatchNotes] = useState<string>('');
  const [rejectionModalOpen, setRejectionModalOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [actionError, setActionError] = useState('');

  // 1. Fetch submitted and verified reports needing action
  const { data: reportsData, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['admin-triage-reports'],
    queryFn: () => getReports({ limit: 50 }),
  });

  // 2. Fetch active drivers for dispatch
  const { data: workers = [] } = useQuery<Worker[]>({
    queryKey: ['workers'],
    queryFn: getAdminWorkers,
  });

  const activeDrivers = workers.filter((w) => w.role === 'driver' && w.is_active);

  const reports = (reportsData?.items || []).filter(
    (r) => r.status === 'submitted' || r.status === 'verified'
  );

  // 3. Dispatch Mutation
  const dispatchMutation = useMutation({
    mutationFn: async () => {
      if (!selectedReport || !selectedDriverId) {
        throw new Error('Please select a driver for dispatch.');
      }
      return assignDriver(selectedReport.id, selectedDriverId, undefined, dispatchNotes);
    },
    onSuccess: () => {
      setActionError('');
      setSelectedReport(null);
      setSelectedDriverId('');
      setDispatchNotes('');
      queryClient.invalidateQueries({ queryKey: ['admin-triage-reports'] });
      queryClient.invalidateQueries({ queryKey: ['admin-reports-overview'] });
    },
    onError: (err: any) => {
      setActionError(err.message || 'Failed to dispatch vehicle.');
    },
  });

  // 4. Reject Mutation
  const rejectMutation = useMutation({
    mutationFn: async () => {
      if (!selectedReport || !rejectionReason.trim()) {
        throw new Error('Please provide a reason for rejecting the report.');
      }
      return updateReportStatus(selectedReport.id, 'rejected', rejectionReason.trim());
    },
    onSuccess: () => {
      setActionError('');
      setRejectionModalOpen(false);
      setSelectedReport(null);
      setRejectionReason('');
      queryClient.invalidateQueries({ queryKey: ['admin-triage-reports'] });
      queryClient.invalidateQueries({ queryKey: ['admin-reports-overview'] });
    },
    onError: (err: any) => {
      setActionError(err.message || 'Failed to reject report.');
    },
  });

  return (
    <div className="max-w-6xl mx-auto py-6 space-y-6 animate-in fade-in duration-200">
      {/* Header Banner */}
      <div className="p-6 sm:p-8 rounded-3xl bg-linear-to-r from-emerald-600/10 via-emerald-600/5 to-transparent border border-emerald-600/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-bold mb-2">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>High-Speed Operational Triage Desk</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
            Citizen Complaints Triage & Fleet Dispatch
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1 max-w-xl">
            Review incoming public waste reports, verify site legitimacy, and assign direct collection compactor routes to available field drivers.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            className="gap-1.5 text-xs font-semibold cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} /> Refresh Queue
          </Button>
        </div>
      </div>

      {actionError && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 dark:bg-rose-950/40 dark:border-rose-900 text-rose-900 dark:text-rose-200 text-xs flex items-center justify-between">
          <span className="flex items-center gap-2 font-medium">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            {actionError}
          </span>
          <button onClick={() => setActionError('')} className="font-bold underline text-xs cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* Triage Queue List */}
      <div className="space-y-4">
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-36 rounded-2xl bg-card border border-border/80 animate-pulse" />
            ))}
          </div>
        ) : reports.length === 0 ? (
          <Card className="py-16 text-center rounded-3xl border border-border/80">
            <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto mb-2 opacity-80" />
            <h3 className="font-bold text-base text-foreground">Triage Queue Clear</h3>
            <p className="text-xs text-muted-foreground max-w-sm mx-auto mt-1">
              All citizen complaints have been verified and dispatched to collection compactors.
            </p>
          </Card>
        ) : (
          reports.map((report) => (
            <Card
              key={report.id}
              className="p-5 rounded-3xl border border-border/80 hover:border-emerald-500/50 hover:shadow-md transition-all flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-4">
                <img
                  src={
                    report.photo_url ||
                    generateWastePhotoSvg(report.category_name || 'General', report.report_number, report.status)
                  }
                  alt="Report evidence"
                  className="w-20 h-20 rounded-2xl object-cover border border-border/80 shrink-0"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = generateWastePhotoSvg('General', report.report_number, report.status);
                  }}
                />
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-foreground">
                      {report.report_number}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        report.priority === 'urgent'
                          ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                          : report.priority === 'high'
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                          : 'bg-secondary text-muted-foreground'
                      }`}
                    >
                      {report.priority} Priority
                    </span>
                    <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                      {report.category_name}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-foreground">
                    {report.address_description}
                  </h3>

                  <p className="text-xs text-muted-foreground line-clamp-1">
                    {report.description}
                  </p>

                  <div className="flex items-center gap-3 text-[11px] text-muted-foreground font-mono pt-1">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatDate(report.created_at)}
                    </span>
                    <span>
                      GPS: {report.latitude.toFixed(4)}° N, {report.longitude.toFixed(4)}° E
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2 self-end md:self-center shrink-0">
                <Button
                  size="sm"
                  onClick={() => {
                    setSelectedReport(report);
                    setSelectedDriverId(activeDrivers[0]?.id || '');
                  }}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-1.5 shadow-md shadow-emerald-600/20 cursor-pointer"
                >
                  <Truck className="w-4 h-4" /> Dispatch Driver
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSelectedReport(report);
                    setRejectionModalOpen(true);
                  }}
                  className="border-border text-muted-foreground hover:text-rose-600 hover:border-rose-400 text-xs cursor-pointer"
                >
                  <XCircle className="w-4 h-4" /> Reject
                </Button>
              </div>
            </Card>
          ))
        )}
      </div>

      {/* Dispatch Modal */}
      {selectedReport && !rejectionModalOpen && (
        <Dialog
          open={!!selectedReport}
          onOpenChange={(open) => !open && setSelectedReport(null)}
          title={`Assign Vehicle to ${selectedReport.report_number}`}
          description={`Direct municipal fleet dispatch to ${selectedReport.address_description}.`}
        >
          <div className="space-y-4 pt-2">
            <div>
              <label className="text-xs font-bold text-foreground block mb-1">
                Select Sanitation Driver & Compactor *
              </label>
              {activeDrivers.length === 0 ? (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 dark:bg-amber-950/40 dark:border-amber-900 text-amber-900 dark:text-amber-200 text-xs">
                  No active drivers registered in the fleet. Please visit{' '}
                  <a href="/admin/workers" className="underline font-bold">
                    Workforce & Fleet
                  </a>{' '}
                  to register or activate a sanitation driver.
                </div>
              ) : (
                <Select
                  value={selectedDriverId}
                  onChange={(e) => setSelectedDriverId(e.target.value)}
                >
                  <option value="" disabled>
                    -- Select a driver --
                  </option>
                  {activeDrivers.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.full_name} ({d.vehicle_registration || 'Fleet Compactor'})
                    </option>
                  ))}
                </Select>
              )}
            </div>

            <div>
              <label className="text-xs font-bold text-foreground block mb-1">
                Instructions for Driver (Optional)
              </label>
              <Textarea
                value={dispatchNotes}
                onChange={(e) => setDispatchNotes(e.target.value)}
                placeholder="e.g. Bring extra heavy tipper, entrance behind market gate."
                rows={3}
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedReport(null)}
                disabled={dispatchMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={() => dispatchMutation.mutate()}
                disabled={!selectedDriverId || dispatchMutation.isPending}
                isLoading={dispatchMutation.isPending}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-1.5 shadow-md"
              >
                Confirm Dispatch
              </Button>
            </div>
          </div>
        </Dialog>
      )}

      {/* Rejection Modal */}
      {rejectionModalOpen && selectedReport && (
        <Dialog
          open={rejectionModalOpen}
          onOpenChange={(open) => {
            if (!open) {
              setRejectionModalOpen(false);
              setSelectedReport(null);
            }
          }}
          title={`Reject Report ${selectedReport.report_number}`}
          description="A mandatory written reason is required when rejecting a citizen complaint."
        >
          <div className="space-y-4 pt-2">
            <div>
              <label className="text-xs font-bold text-foreground block mb-1">
                Written Rejection Reason *
              </label>
              <Textarea
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="e.g. Duplicate report already serviced, private property inaccessible, or invalid photo evidence."
                rows={3}
                required
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setRejectionModalOpen(false)}
                disabled={rejectMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={() => rejectMutation.mutate()}
                isLoading={rejectMutation.isPending}
                className="bg-rose-600 hover:bg-rose-700 text-white font-bold"
              >
                Reject Report
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
};

