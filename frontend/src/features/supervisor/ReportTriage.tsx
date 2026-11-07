import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { 
  getReports, 
  updateReportStatus, 
  assignDriver, 
  getAdminWorkers, 
  getWards 
} from '@/lib/api';
import { useAuth } from '@/features/auth/AuthProvider';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { EmptyState } from '@/shared/components/EmptyState';
import { Dialog } from '@/shared/ui/Dialog';
import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Input';
import { Textarea } from '@/shared/ui/Textarea';
import { Select } from '@/shared/ui/Select';
import { Card } from '@/shared/ui/Card';
import { formatDate } from '@/lib/utils';
import { WasteReport, Worker } from '@/types';
import { 
  ShieldCheck, 
  XCircle, 
  UserPlus, 
  Clock, 
  AlertTriangle, 
  MapPin, 
  CheckCircle2, 
  Truck 
} from 'lucide-react';

export const ReportTriage: React.FC = () => {
  const { user, activeWardId, setActiveWardId } = useAuth();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<'submitted' | 'verified' | 'all'>('submitted');
  const [selectedReport, setSelectedReport] = useState<WasteReport | null>(null);

  // Reject Modal State
  const [showRejectModal, setShowRejectModal] = useState<boolean>(false);
  const [rejectionReason, setRejectionReason] = useState<string>('');

  // Dispatch / Assign Driver Modal State
  const [showAssignModal, setShowAssignModal] = useState<boolean>(false);
  const [selectedDriverId, setSelectedDriverId] = useState<string>('');
  const [scheduledDate, setScheduledDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [dispatchNotes, setDispatchNotes] = useState<string>('Standard morning compactor pickup.');

  const { data: wards = [] } = useQuery({ queryKey: ['wards'], queryFn: getWards });
  const assignedWards =
    user?.role === 'admin'
      ? wards
      : wards.filter(
          (w) => user?.assigned_ward_ids?.includes(w.id) || w.id === user?.ward_id
        );
  const currentWardId = activeWardId || assignedWards[0]?.id;

  const { data: workers = [] } = useQuery({
    queryKey: ['workers'],
    queryFn: getAdminWorkers,
  });

  const drivers = workers.filter((w) => w.role === 'driver' && w.is_active);

  React.useEffect(() => {
    if (drivers.length > 0 && (!selectedDriverId || !drivers.some((d) => d.id === selectedDriverId))) {
      const match = drivers.find((d) => d.ward_id === currentWardId) || drivers[0];
      setSelectedDriverId(match.id);
    }
  }, [drivers, currentWardId, selectedDriverId]);

  const { data: reportsData, isLoading } = useQuery({
    queryKey: ['triage-reports', currentWardId],
    queryFn: () => getReports({ ward_id: currentWardId, limit: 100 }),
    enabled: !!currentWardId,
  });

  const reports = reportsData?.items || [];
  const submittedReports = reports.filter((r) => r.status === 'submitted');
  const verifiedReports = reports.filter((r) => r.status === 'verified');

  const displayedReports =
    activeTab === 'submitted'
      ? submittedReports
      : activeTab === 'verified'
      ? verifiedReports
      : reports;

  // Mutations
  const verifyMutation = useMutation({
    mutationFn: (reportId: string) =>
      updateReportStatus(reportId, 'verified', 'Verified on-site by supervisor. Ready for dispatch.'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['triage-reports'] });
      queryClient.invalidateQueries({ queryKey: ['supervisor-reports'] });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: () => {
      if (!selectedReport) throw new Error('No report selected');
      return updateReportStatus(selectedReport.id, 'rejected', rejectionReason);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['triage-reports'] });
      queryClient.invalidateQueries({ queryKey: ['supervisor-reports'] });
      setShowRejectModal(false);
      setRejectionReason('');
      setSelectedReport(null);
    },
  });

  const dispatchMutation = useMutation({
    mutationFn: () => {
      if (!selectedReport || !selectedDriverId) throw new Error('Driver and report required');
      return assignDriver(selectedReport.id, selectedDriverId, scheduledDate, dispatchNotes);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['triage-reports'] });
      queryClient.invalidateQueries({ queryKey: ['supervisor-reports'] });
      queryClient.invalidateQueries({ queryKey: ['driver-dashboard'] });
      setShowAssignModal(false);
      setSelectedReport(null);
    },
  });

  const openRejectDialog = (r: WasteReport) => {
    setSelectedReport(r);
    setRejectionReason('Private property clearance: non-conforming municipal report.');
    setShowRejectModal(true);
  };

  const openAssignDialog = (r: WasteReport) => {
    setSelectedReport(r);
    if (drivers.length > 0 && !selectedDriverId) {
      setSelectedDriverId(drivers[0].id);
    }
    setShowAssignModal(true);
  };

  return (
    <div className="space-y-6">
      {/* Header & Ward Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Municipal Report Triage & Driver Dispatch
          </h1>
          <p className="text-xs text-muted-foreground">
            Head of Operations triage: Verify citizen reports, authorize municipal cleanup, and dispatch directly to sanitation drivers.
          </p>
        </div>

        {/* Ward Scope Selector */}
        {assignedWards.length > 1 && (
          <div className="w-full sm:w-64">
            <Select
              value={currentWardId}
              onChange={(e) => setActiveWardId(e.target.value)}
            >
              {assignedWards.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </Select>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-border pb-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('submitted')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
            activeTab === 'submitted'
              ? 'bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-950 dark:text-amber-200'
              : 'text-muted-foreground hover:bg-secondary'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>Needs Verification ({submittedReports.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('verified')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
            activeTab === 'verified'
              ? 'bg-sky-100 text-sky-900 border border-sky-300 dark:bg-sky-950 dark:text-sky-200'
              : 'text-muted-foreground hover:bg-secondary'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Ready for Driver Dispatch ({verifiedReports.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('all')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
            activeTab === 'all'
              ? 'bg-primary text-primary-foreground'
              : 'text-muted-foreground hover:bg-secondary'
          }`}
        >
          All Ward Reports ({reports.length})
        </button>
      </div>

      {/* Reports List */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-28 rounded-xl bg-card border border-border animate-pulse" />
          ))}
        </div>
      ) : displayedReports.length === 0 ? (
        <EmptyState
          icon={<ShieldCheck className="w-8 h-8 text-primary" />}
          title="Triage Queue Clear"
          description={`No reports found under the "${activeTab}" filter for this ward.`}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {displayedReports.map((r) => (
            <Card key={r.id} className="p-4 sm:p-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-start gap-4">
                  <img
                    src={r.photo_url}
                    alt={r.report_number}
                    className="w-20 h-20 rounded-xl object-cover border border-border shrink-0"
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-foreground">
                        {r.report_number}
                      </span>
                      <StatusBadge status={r.status} size="sm" />
                      <span className="text-[11px] font-semibold text-primary uppercase">
                        Priority: {r.priority}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-foreground mt-1">
                      {r.address_description}
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2 max-w-xl">
                      {r.description}
                    </p>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground mt-2">
                      <span className="flex items-center gap-1 font-medium">
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: r.category_color }}
                        />
                        {r.category_name}
                      </span>
                      <span>•</span>
                      <span>Reporter: {r.reporter_name || 'Resident'}</span>
                      <span>•</span>
                      <span>{formatDate(r.created_at)}</span>
                    </div>

                    {r.rejection_reason && (
                      <div className="mt-2 p-2 rounded-md bg-rose-50 border border-rose-200 dark:bg-rose-950/40 dark:border-rose-900 text-xs text-rose-800 dark:text-rose-300">
                        <strong>Rejection Reason:</strong> {r.rejection_reason}
                      </div>
                    )}
                  </div>
                </div>

                {/* Supervisor Action Buttons */}
                <div className="flex flex-wrap items-center gap-2 self-end md:self-center shrink-0">
                  {/* If submitted: Verify or Reject */}
                  {r.status === 'submitted' && (
                    <>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => openRejectDialog(r)}
                        className="gap-1 text-xs"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </Button>
                      <Button
                        size="sm"
                        variant="default"
                        onClick={() => verifyMutation.mutate(r.id)}
                        isLoading={verifyMutation.isPending}
                        className="gap-1 text-xs bg-sky-600 hover:bg-sky-700"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" /> Verify Incident
                      </Button>
                    </>
                  )}

                  {/* If verified: Assign driver dispatch action */}
                  {r.status === 'verified' && (
                    <Button
                      size="sm"
                      onClick={() => openAssignDialog(r)}
                      className="gap-1.5 text-xs bg-indigo-600 hover:bg-indigo-700 font-bold"
                    >
                      <UserPlus className="w-3.5 h-3.5" /> Assign Driver Dispatch
                    </Button>
                  )}

                  {/* If already assigned / in_progress */}
                  {(r.status === 'assigned' || r.status === 'in_progress') && (
                    <span className="text-xs text-muted-foreground font-mono flex items-center gap-1">
                      <Truck className="w-3.5 h-3.5 text-blue-500" />
                      Assigned: {r.driver_name || 'Driver'}
                    </span>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Reject Reason Modal (Enforces written justification) */}
      <Dialog
        open={showRejectModal}
        onOpenChange={setShowRejectModal}
        title="Reject Waste Report"
        description="A written rejection reason is mandatory. The citizen will be notified."
      >
        <div className="space-y-4 pt-2">
          <div>
            <label className="text-xs font-semibold text-foreground mb-1 block">
              Written Rejection Justification
            </label>
            <Textarea
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="e.g. Waste is within a private commercial premise with independent disposal protocol."
              rows={4}
              required
            />
          </div>

          <div className="flex gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowRejectModal(false)}
              className="w-full"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={!rejectionReason.trim()}
              isLoading={rejectMutation.isPending}
              onClick={() => rejectMutation.mutate()}
              className="w-full"
            >
              Confirm Rejection
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Assign Driver Dispatch Modal */}
      <Dialog
        open={showAssignModal}
        onOpenChange={setShowAssignModal}
        title="Dispatch Driver & Sanitation Vehicle"
        description={`Assign a sanitation vehicle for ${selectedReport?.report_number}.`}
      >
        <div className="space-y-4 pt-2">
          <div>
            <label className="text-xs font-semibold text-foreground mb-1 block">
              Select Fleet Driver
            </label>
            <Select
              value={selectedDriverId}
              onChange={(e) => setSelectedDriverId(e.target.value)}
            >
              {drivers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.full_name} — {d.vehicle_registration || 'Fleet Vehicle'}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label className="text-xs font-semibold text-foreground mb-1 block">
              Scheduled Pickup Date
            </label>
            <Input
              type="date"
              value={scheduledDate}
              onChange={(e) => setScheduledDate(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-foreground mb-1 block">
              Dispatch Instructions
            </label>
            <Textarea
              value={dispatchNotes}
              onChange={(e) => setDispatchNotes(e.target.value)}
              placeholder="Instructions for driver regarding vehicle positioning or access gate."
              rows={3}
            />
          </div>

          <div className="flex gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowAssignModal(false)}
              className="w-full"
            >
              Cancel
            </Button>
            <Button
              type="button"
              isLoading={dispatchMutation.isPending}
              onClick={() => dispatchMutation.mutate()}
              className="w-full bg-indigo-600 hover:bg-indigo-700 font-bold"
            >
              Confirm Dispatch
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
};

