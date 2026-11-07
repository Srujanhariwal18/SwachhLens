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
import { StatusTimeline } from '@/shared/components/StatusTimeline';
import { EmptyState } from '@/shared/components/EmptyState';
import { Dialog } from '@/shared/ui/Dialog';
import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Input';
import { Textarea } from '@/shared/ui/Textarea';
import { Select } from '@/shared/ui/Select';
import { Card } from '@/shared/ui/Card';
import { formatDate } from '@/lib/utils';
import { generateWastePhotoSvg } from '@/lib/placeholders';
import { WasteReport, Worker } from '@/types';
import { 
  ShieldCheck, 
  XCircle, 
  UserPlus, 
  Clock, 
  AlertTriangle, 
  MapPin, 
  CheckCircle2, 
  Truck,
  Eye,
  ExternalLink,
  X,
  Layers,
  ArrowRight
} from 'lucide-react';

export const ReportTriage: React.FC = () => {
  const { user, activeWardId, setActiveWardId } = useAuth();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<'submitted' | 'verified' | 'all'>('submitted');
  const [selectedReport, setSelectedReport] = useState<WasteReport | null>(null);

  // Inspect Incident Before Verifying State
  const [inspectingReport, setInspectingReport] = useState<WasteReport | null>(null);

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
  
  const currentWardId = activeWardId || (user?.role === 'admin' ? 'all' : assignedWards[0]?.id);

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
    queryFn: () => getReports({ 
      ward_id: currentWardId && currentWardId !== 'all' ? currentWardId : undefined, 
      limit: 100 
    }),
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
    onSuccess: (updatedReport) => {
      queryClient.invalidateQueries({ queryKey: ['triage-reports'] });
      queryClient.invalidateQueries({ queryKey: ['supervisor-reports'] });
      queryClient.invalidateQueries({ queryKey: ['admin-reports-explorer'] });
      // If we are currently inspecting this report, update or close inspection modal
      if (inspectingReport) {
        setInspectingReport(null);
      }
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
      queryClient.invalidateQueries({ queryKey: ['admin-reports-explorer'] });
      setShowRejectModal(false);
      setRejectionReason('');
      setSelectedReport(null);
      if (inspectingReport) setInspectingReport(null);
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
      queryClient.invalidateQueries({ queryKey: ['admin-reports-explorer'] });
      setShowAssignModal(false);
      setSelectedReport(null);
      if (inspectingReport) setInspectingReport(null);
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

  const parseCoord = (val: unknown, fallback: number) => {
    if (typeof val === 'number') return val;
    const n = parseFloat(String(val));
    return isNaN(n) ? fallback : n;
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
            Head of Operations triage: Inspect incident photos and locations before verification, authorize municipal cleanup, and dispatch directly to sanitation drivers.
          </p>
        </div>

        {/* Ward Scope Selector */}
        <div className="w-full sm:w-64">
          <Select
            value={currentWardId}
            onChange={(e) => setActiveWardId(e.target.value)}
          >
            {user?.role === 'admin' && (
              <option value="all">All Wards (City-Wide Operations)</option>
            )}
            {assignedWards.map((w) => (
              <option key={w.id} value={w.id}>
                Ward {w.ward_number} - {w.name}
              </option>
            ))}
          </Select>
        </div>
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
            <Card key={r.id} className="p-4 sm:p-5 hover:border-primary/40 transition-colors">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div 
                    onClick={() => setInspectingReport(r)}
                    className="cursor-pointer relative group shrink-0"
                    title="Click to inspect photo and incident"
                  >
                    <img
                      src={r.photo_url || generateWastePhotoSvg(r.category_name || 'GENERAL', r.report_number, r.status)}
                      alt={r.report_number}
                      className="w-20 h-20 rounded-xl object-cover border border-border group-hover:opacity-90 transition-opacity"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src = generateWastePhotoSvg(r.category_name || 'GENERAL', r.report_number, r.status);
                      }}
                    />
                    <div className="absolute inset-0 bg-black/40 rounded-xl opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                      <Eye className="w-5 h-5 text-white" />
                    </div>
                  </div>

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
                      {r.description || 'Public waste report submitted by citizen.'}
                    </p>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground mt-2">
                      <span className="flex items-center gap-1 font-medium">
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: r.category_color || '#10b981' }}
                        />
                        {r.category_name || 'General Waste'}
                      </span>
                      <span>•</span>
                      <span>Ward: {r.ward_name || 'Bangalore'}</span>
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
                  {/* Inspect & View Button (Always available for full review) */}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setInspectingReport(r)}
                    className="gap-1.5 text-xs font-semibold"
                  >
                    <Eye className="w-3.5 h-3.5 text-primary" /> Inspect Incident
                  </Button>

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
                        isLoading={verifyMutation.isPending && verifyMutation.variables === r.id}
                        className="gap-1.5 text-xs bg-sky-600 hover:bg-sky-700 font-bold"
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

      {/* Incident Inspection & Verification Modal */}
      {inspectingReport && (
        <Dialog
          open={!!inspectingReport}
          onOpenChange={(open) => {
            if (!open) setInspectingReport(null);
          }}
          title={`Incident Inspection: ${inspectingReport.report_number}`}
          description="Review photographic evidence, GPS location, and incident severity before authorizing municipal verification."
        >
          <div className="space-y-4 pt-2">
            {/* Status and Priority Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-secondary/40 border border-border">
              <div className="flex items-center gap-2">
                <StatusBadge status={inspectingReport.status} size="sm" />
                <span className="text-xs font-bold uppercase text-primary tracking-wide">
                  Priority: {inspectingReport.priority}
                </span>
              </div>
              <span className="text-xs text-muted-foreground font-mono">
                Reported {formatDate(inspectingReport.created_at)}
              </span>
            </div>

            {/* Photo & Incident Details */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Incident Photographic Evidence */}
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-foreground flex items-center justify-between">
                  <span>Photographic Evidence</span>
                  <span className="text-[10px] text-muted-foreground">Geotagged</span>
                </div>
                <div className="rounded-xl overflow-hidden border border-border bg-black/10 aspect-video md:aspect-square flex items-center justify-center">
                  <img
                    src={inspectingReport.photo_url || generateWastePhotoSvg(inspectingReport.category_name || 'GENERAL', inspectingReport.report_number, inspectingReport.status)}
                    alt={inspectingReport.report_number}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = generateWastePhotoSvg(inspectingReport.category_name || 'GENERAL', inspectingReport.report_number, inspectingReport.status);
                    }}
                  />
                </div>
              </div>

              {/* Spatial Location & Incident Description */}
              <div className="space-y-3 flex flex-col justify-between text-xs">
                <Card className="p-3.5 space-y-2">
                  <div className="font-semibold uppercase tracking-wider text-muted-foreground text-[10px]">
                    Location & Ward Scoping
                  </div>
                  <div className="flex items-start gap-1.5 text-foreground font-medium">
                    <MapPin className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                    <span>{inspectingReport.address_description}</span>
                  </div>
                  <div className="text-muted-foreground">
                    <strong>Ward:</strong> {inspectingReport.ward_name || 'Municipal Ward'}
                  </div>
                  <div className="font-mono text-muted-foreground text-[11px]">
                    GPS: {parseCoord(inspectingReport.latitude, 12.9716).toFixed(5)}, {parseCoord(inspectingReport.longitude, 77.5946).toFixed(5)}
                  </div>
                  <div className="pt-1">
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${parseCoord(inspectingReport.latitude, 12.9716)},${parseCoord(inspectingReport.longitude, 77.5946)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Button variant="outline" size="sm" className="h-7 text-[11px] gap-1">
                        <ExternalLink className="w-3 h-3" /> Open in Google Maps
                      </Button>
                    </a>
                  </div>
                </Card>

                <Card className="p-3.5 space-y-1.5">
                  <div className="font-semibold uppercase tracking-wider text-muted-foreground text-[10px]">
                    Report Description
                  </div>
                  <p className="text-foreground text-xs leading-relaxed">
                    {inspectingReport.description || 'No additional citizen notes provided.'}
                  </p>
                  <div className="flex items-center gap-2 pt-1 text-[11px] text-muted-foreground">
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: inspectingReport.category_color || '#10b981' }}
                    />
                    <span>Category: <strong>{inspectingReport.category_name || 'General Waste'}</strong></span>
                  </div>
                </Card>
              </div>
            </div>

            {/* Status Timeline */}
            <StatusTimeline
              currentStatus={inspectingReport.status}
              rejectionReason={inspectingReport.rejection_reason}
            />

            {/* Inspection Actions Footer */}
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-border">
              <Button
                variant="outline"
                size="default"
                onClick={() => setInspectingReport(null)}
                className="w-full sm:w-auto"
              >
                Close Inspection
              </Button>

              <div className="flex flex-wrap items-center justify-end gap-2 w-full sm:w-auto">
                {inspectingReport.status === 'submitted' && (
                  <>
                    <Button
                      variant="destructive"
                      size="default"
                      onClick={() => openRejectDialog(inspectingReport)}
                      className="gap-1.5 text-xs font-semibold"
                    >
                      <XCircle className="w-4 h-4" /> Reject Incident
                    </Button>
                    <Button
                      variant="default"
                      size="default"
                      onClick={() => verifyMutation.mutate(inspectingReport.id)}
                      isLoading={verifyMutation.isPending}
                      className="gap-1.5 text-xs bg-sky-600 hover:bg-sky-700 font-bold"
                    >
                      <ShieldCheck className="w-4 h-4" /> Verify Incident
                    </Button>
                    <Button
                      variant="default"
                      size="default"
                      onClick={async () => {
                        await verifyMutation.mutateAsync(inspectingReport.id);
                        openAssignDialog(inspectingReport);
                      }}
                      isLoading={verifyMutation.isPending}
                      className="gap-1.5 text-xs bg-emerald-700 hover:bg-emerald-800 font-bold"
                    >
                      <ArrowRight className="w-4 h-4" /> Verify & Dispatch Driver
                    </Button>
                  </>
                )}

                {inspectingReport.status === 'verified' && (
                  <Button
                    size="default"
                    onClick={() => openAssignDialog(inspectingReport)}
                    className="gap-1.5 text-xs bg-indigo-600 hover:bg-indigo-700 font-bold"
                  >
                    <UserPlus className="w-4 h-4" /> Assign Driver Dispatch
                  </Button>
                )}
              </div>
            </div>
          </div>
        </Dialog>
      )}

      {/* Reject Reason Modal (Enforces written justification) */}
      <Dialog
        open={showRejectModal}
        onOpenChange={setShowRejectModal}
        title="Reject Waste Report"
        description="A written rejection reason is mandatory. The citizen tracker will be updated."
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
              className="w-full font-bold"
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
