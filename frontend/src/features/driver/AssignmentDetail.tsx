import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getAssignment, startAssignment, completeAssignment, reportAssignmentIssue } from '@/lib/api';
import { useAuth } from '@/features/auth/AuthProvider';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { MapView } from '@/shared/components/MapView';
import { ImageUploader } from '@/shared/components/ImageUploader';
import { Dialog } from '@/shared/ui/Dialog';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Input } from '@/shared/ui/Input';
import { Textarea } from '@/shared/ui/Textarea';
import { Select } from '@/shared/ui/Select';
import { 
  ArrowLeft, 
  MapPin, 
  Truck, 
  Navigation, 
  CheckCircle2, 
  Camera, 
  AlertTriangle, 
  Scale, 
  FileText,
  Wrench,
  Ban,
  ShieldAlert,
  Sparkles,
  Check,
  AlertCircle
} from 'lucide-react';
import { generateProofPhotoSvg, generateWastePhotoSvg } from '@/lib/placeholders';

export const AssignmentDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // Completion Proof Modal State
  const [showProofModal, setShowProofModal] = useState<boolean>(false);
  const [proofPhoto, setProofPhoto] = useState<string>('');
  const [weightKg, setWeightKg] = useState<string>('240');
  const [proofNotes, setProofNotes] = useState<string>('Perimeter swept clean and bins disinfected.');

  // Blocker / Unable to Complete Modal State
  const [showIssueModal, setShowIssueModal] = useState<boolean>(false);
  const [issueType, setIssueType] = useState<string>('vehicle_breakdown');
  const [issueReason, setIssueReason] = useState<string>('');
  const [issuePhoto, setIssuePhoto] = useState<string>('');
  const [actionError, setActionError] = useState<string>('');
  const [issueSuccessMsg, setIssueSuccessMsg] = useState<string>('');

  const { data: asg, isLoading, error } = useQuery({
    queryKey: ['driver-assignment', id],
    queryFn: () => getAssignment(id!),
    enabled: !!id,
  });

  const startMutation = useMutation({
    mutationFn: () => startAssignment(asg!.id),
    onSuccess: () => {
      setActionError('');
      queryClient.invalidateQueries({ queryKey: ['driver-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['driver-assignment', id] });
    },
    onError: (err: any) => {
      setActionError(err.message || 'Failed to start stop. Check if another stop is already in progress.');
    },
  });

  const completeMutation = useMutation({
    mutationFn: async () => {
      // Auto-start assignment if currently assigned to avoid 409 status mismatch
      if (asg!.status === 'assigned') {
        await startAssignment(asg!.id);
      }
      return completeAssignment(asg!.id, {
        after_photo_url: proofPhoto || generateProofPhotoSvg(asg!.report_number || 'CIVIC', proofNotes),
        weight_collected_kg: Number(weightKg) || 150,
        driver_notes: proofNotes,
      });
    },
    onSuccess: () => {
      setActionError('');
      queryClient.invalidateQueries({ queryKey: ['driver-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['driver-assignment', id] });
      setShowProofModal(false);
    },
    onError: (err: any) => {
      setActionError(err.message || 'Failed to submit proof. Please verify inputs.');
    },
  });

  const issueMutation = useMutation({
    mutationFn: () =>
      reportAssignmentIssue(asg!.id, {
        issue_type: issueType,
        reason: issueReason,
        photo_url: issuePhoto || undefined,
      }),
    onSuccess: (res) => {
      setActionError('');
      setIssueSuccessMsg(res.message || 'Work not completed report submitted to Head of Operations.');
      setShowIssueModal(false);
      queryClient.invalidateQueries({ queryKey: ['driver-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['driver-assignment', id] });
    },
    onError: (err: any) => {
      setActionError(err.message || 'Failed to submit blocker report.');
    },
  });

  if (isLoading) {
    return (
      <div className="max-w-2xl mx-auto py-8 space-y-4">
        <div className="h-8 w-40 bg-card border border-border rounded-lg animate-pulse" />
        <div className="h-80 bg-card border border-border rounded-2xl animate-pulse" />
      </div>
    );
  }

  if (error || !asg) {
    return (
      <div className="max-w-md mx-auto py-16 text-center">
        <AlertTriangle className="w-12 h-12 text-rose-500 mx-auto mb-3" />
        <h2 className="text-xl font-bold text-foreground">Stop Not Found</h2>
        <p className="text-sm text-muted-foreground mt-1 mb-6">
          This assignment does not exist or you do not have permission to view it.
        </p>
        <Button onClick={() => navigate('/driver')}>Back to Route Feed</Button>
      </div>
    );
  }

  const safeLat = typeof asg.latitude === 'number' && !isNaN(asg.latitude)
    ? asg.latitude
    : (parseFloat(String(asg.latitude)) || 12.9716);
  const safeLng = typeof asg.longitude === 'number' && !isNaN(asg.longitude)
    ? asg.longitude
    : (parseFloat(String(asg.longitude)) || 77.5946);

  const initialPhotoUrl = asg.initial_photo_url ||
    (asg as any).photo_url ||
    asg.report?.photo_url ||
    generateWastePhotoSvg(asg.category_name || 'General', asg.report_number || 'Stop', asg.status);

  const mapMarker = [
    {
      id: asg.id,
      latitude: safeLat,
      longitude: safeLng,
      title: asg.address_description || 'Waste Incident Location',
      category: asg.category_name || 'General',
      color: asg.category_color || '#10b981',
      status: asg.status,
    },
  ];

  const isCompletedOrVerified = asg.status === 'completed' || asg.status === 'verified';
  const isCancelled = asg.status === 'cancelled';

  return (
    <div className="max-w-2xl mx-auto py-2 space-y-5 animate-in fade-in duration-200">
      {/* Top Bar Navigation */}
      <div className="flex items-center justify-between">
        <Button
          variant="outline"
          size="sm"
          onClick={() => navigate('/driver')}
          className="gap-1.5"
        >
          <ArrowLeft className="w-4 h-4" /> Route Feed
        </Button>
        <div className="flex items-center gap-2">
          <StatusBadge status={asg.status} size="lg" />
        </div>
      </div>

      {/* Action Error Banner */}
      {actionError && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{actionError}</span>
          </div>
          <button onClick={() => setActionError('')} className="text-xs font-bold hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Blocker Success Banner */}
      {issueSuccessMsg && (
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-200 text-xs flex items-start gap-2.5">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">{issueSuccessMsg}</div>
            <p className="mt-0.5 text-muted-foreground">
              Admin has been alerted and the incident has been returned to the operations queue.
            </p>
          </div>
        </div>
      )}

      {/* Cancelled / Blocker Encountered State */}
      {isCancelled && (
        <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-400 dark:bg-amber-950/40 dark:border-amber-800 text-amber-900 dark:text-amber-200 shadow-sm">
          <div className="flex items-start gap-3">
            <Ban className="w-6 h-6 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-base font-bold">WORK NOT COMPLETED: Operational Blocker Reported</h3>
              <p className="text-xs font-semibold mt-1 text-amber-800 dark:text-amber-300">
                {asg.notes || 'Driver reported an obstruction or vehicle breakdown preventing pickup.'}
              </p>
              <p className="text-xs text-muted-foreground mt-2">
                This stop was cancelled and returned to Head of Operations for fleet re-dispatch.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Rejection Alert Header if remediating */}
      {asg.rejection_reason && !isCancelled && (
        <div className="p-4 rounded-2xl bg-rose-50 border-2 border-rose-400 dark:bg-rose-950/40 dark:border-rose-800 text-rose-900 dark:text-rose-200 shadow-sm">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-6 h-6 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-base font-bold">REMEDIATION REQUIRED: Head of Operations Rejected Previous Proof</h3>
              <p className="text-xs font-semibold mt-1 text-rose-800 dark:text-rose-300">
                Reason given: "{asg.rejection_reason}"
              </p>
              <p className="text-xs text-rose-700 dark:text-rose-400 mt-2">
                Please re-clean the perimeter curb and submit a new, clear proof photograph directly to Operations.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Stop Address Card */}
      <Card className="p-5 space-y-3">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs font-bold text-muted-foreground">
            Ticket: {asg.report_number || asg.assignment_code}
          </span>
          <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            Admin Direct Dispatch
          </span>
        </div>
        <h1 className="text-xl font-extrabold text-foreground tracking-tight">
          {asg.address_description || 'Municipal Site'}
        </h1>
        <div className="flex items-center gap-2">
          <span
            className="w-3 h-3 rounded-full"
            style={{ backgroundColor: asg.category_color || '#10b981' }}
          />
          <span className="text-sm font-semibold text-foreground">
            {asg.category_name || 'General Mixed Waste'}
          </span>
        </div>

        {/* Google Maps External Navigation Button (Crucial for drivers on road) */}
        <div className="pt-2">
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${safeLat},${safeLng}`}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full"
          >
            <Button
              variant="outline"
              size="lg"
              className="w-full border-blue-400 text-blue-700 hover:bg-blue-50 dark:hover:bg-blue-950/30 gap-2 font-bold"
            >
              <Navigation className="w-5 h-5 text-blue-600" />
              Open Turn-by-Turn Navigation
            </Button>
          </a>
        </div>
      </Card>

      {/* Map View */}
      <MapView
        center={[safeLat, safeLng]}
        zoom={16}
        markers={mapMarker}
        className="h-60 w-full rounded-2xl shadow-sm"
      />

      {/* Reported Citizen Photo */}
      <Card className="overflow-hidden">
        <div className="p-3 bg-secondary/50 border-b border-border text-xs font-semibold flex items-center justify-between">
          <span>Original Waste Incident Photo (Citizen Submission)</span>
          <span className="font-mono text-muted-foreground text-[10px]">Reference</span>
        </div>
        <img
          src={initialPhotoUrl}
          alt="Initial waste report"
          className="w-full h-56 object-cover"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).src = generateWastePhotoSvg('General', asg.report_number || 'CIVIC', asg.status);
          }}
        />
        {asg.notes && (
          <div className="p-3 text-xs text-muted-foreground bg-secondary/30 border-t border-border/60">
            <strong>Notes / Instructions:</strong> {asg.notes}
          </div>
        )}
      </Card>

      {/* Completed Stop State Display */}
      {isCompletedOrVerified && (
        <Card className="p-5 border-emerald-500/40 bg-emerald-50/20 dark:bg-emerald-950/20 text-center space-y-3">
          <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
          <div>
            <h3 className="text-lg font-bold text-foreground">
              {asg.status === 'verified' ? 'Proof Verified & Resolved' : 'Collection Proof Uploaded'}
            </h3>
            <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
              {asg.status === 'verified'
                ? 'Head of Operations has audited your proof photos and marked this ticket successfully resolved.'
                : 'Your cleanup proof and recorded weight have been submitted directly to the Head of Operations for audit and approval.'}
            </p>
          </div>

          {(asg.collection_record?.after_photo_url || (asg as any).after_photo_url) && (
            <div className="pt-2 max-w-xs mx-auto text-left">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase block mb-1">
                Your Submitted Proof:
              </span>
              <img
                src={asg.collection_record?.after_photo_url || (asg as any).after_photo_url}
                alt="Submitted cleanup proof"
                className="w-full h-36 object-cover rounded-xl border border-emerald-500/40"
              />
            </div>
          )}
        </Card>
      )}

      {/* Primary Action Buttons (Fixed on mobile / large touch target) */}
      {!isCompletedOrVerified && !isCancelled && (
        <div className="sticky bottom-16 lg:bottom-4 z-30 pt-2 bg-background/90 backdrop-blur-xs space-y-2">
          {asg.status === 'assigned' && (
            <Button
              size="lg"
              className="w-full h-14 text-base font-bold shadow-lg gap-2 bg-blue-600 hover:bg-blue-700"
              onClick={() => startMutation.mutate()}
              isLoading={startMutation.isPending}
            >
              <Truck className="w-5 h-5" /> Start Collection Stop
            </Button>
          )}

          {asg.status === 'in_progress' && (
            <Button
              size="lg"
              className="w-full h-14 text-base font-bold shadow-lg gap-2 bg-emerald-600 hover:bg-emerald-700"
              onClick={() => setShowProofModal(true)}
            >
              <Camera className="w-5 h-5" /> Submit Collection Proof
            </Button>
          )}

          {/* Report Blocker / Vehicle Breakdown / Unable to Complete Button */}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowIssueModal(true)}
            className="w-full border-amber-500/40 text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/30 gap-2 font-bold text-xs"
          >
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            Report Problem / Unable to Complete (Breakdown, Blocked Road, Public Issue)
          </Button>
        </div>
      )}

      {/* Submit Proof Modal */}
      <Dialog
        open={showProofModal}
        onOpenChange={setShowProofModal}
        title="Submit Collection Evidence"
        description="Upload photo proof of cleared site and record collected waste tonnage."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            completeMutation.mutate();
          }}
          className="space-y-4 pt-2"
        >
          <ImageUploader
            value={proofPhoto}
            onChange={setProofPhoto}
            label="After Cleanup Proof Photo"
          />

          <div>
            <label className="text-xs font-semibold text-foreground mb-1 flex items-center gap-1.5">
              <Scale className="w-3.5 h-3.5 text-primary" /> Collected Waste Weight (kg)
            </label>
            <Input
              type="number"
              min="1"
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
              placeholder="e.g. 240"
              required
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-foreground mb-1 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-primary" /> Driver Clearance Notes
            </label>
            <Textarea
              value={proofNotes}
              onChange={(e) => setProofNotes(e.target.value)}
              placeholder="Describe perimeter condition, disinfection applied, etc."
              rows={3}
            />
          </div>

          <div className="pt-2 flex gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowProofModal(false)}
              className="w-full"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              isLoading={completeMutation.isPending}
              className="w-full bg-emerald-600 hover:bg-emerald-700 font-bold"
            >
              Submit Proof
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Report Operational Blocker / Unable to Complete Modal */}
      <Dialog
        open={showIssueModal}
        onOpenChange={setShowIssueModal}
        title="Report Blocker / Unable to Complete"
        description="If work cannot be completed due to vehicle breakdown, blocked roadways (festivals/maintenance), or public resistance, submit this report to Head of Operations."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            issueMutation.mutate();
          }}
          className="space-y-4 pt-2"
        >
          <div>
            <label className="text-xs font-semibold text-foreground mb-1 block">
              Blocker Category *
            </label>
            <Select
              value={issueType}
              onChange={(e) => setIssueType(e.target.value)}
            >
              <option value="vehicle_breakdown">🚛 Vehicle Breakdown (Engine/Flat Tire/Compactor Failure)</option>
              <option value="road_blocked">🚧 Road Blocked (Maintenance / Construction / Festival / Procession)</option>
              <option value="public_conflict">⚠️ Public Conflict (Crowd Hostility / Safety Risk / Resistance)</option>
              <option value="site_inaccessible">🔒 Site Inaccessible (Locked Gate / No Permission to Enter)</option>
              <option value="other">❓ Other Operational Impediment</option>
            </Select>
          </div>

          <div>
            <label className="text-xs font-semibold text-foreground mb-1 block">
              Detailed Reason & Current Situation *
            </label>
            <Textarea
              value={issueReason}
              onChange={(e) => setIssueReason(e.target.value)}
              placeholder="Explain exactly what happened (e.g. Main street closed for Temple festival procession until 8 PM; or Truck KA-01-E-2002 hydraulic pump failed)..."
              rows={4}
              required
            />
          </div>

          <ImageUploader
            value={issuePhoto}
            onChange={setIssuePhoto}
            label="Obstruction / Breakdown Photo Proof (Optional)"
          />

          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-200 text-xs">
            <span className="font-bold">Operational Impact:</span> Submitting will notify the Head of Operations immediately.
            {issueType === 'vehicle_breakdown'
              ? ' Your vehicle will be marked for Maintenance and the ticket returned for fleet reassignment.'
              : ' This stop will be rescheduled and your vehicle will remain available for your next stops.'}
          </div>

          <div className="pt-2 flex gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowIssueModal(false)}
              className="w-full"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!issueReason.trim()}
              isLoading={issueMutation.isPending}
              className="w-full bg-rose-600 hover:bg-rose-700 font-bold text-white"
            >
              Submit Blocker to Admin
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
};
