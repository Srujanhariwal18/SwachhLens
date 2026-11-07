import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getPendingVerifications, approveVerification, rejectVerification, getWards } from '@/lib/api';
import { useAuth } from '@/features/auth/AuthProvider';
import { EmptyState } from '@/shared/components/EmptyState';
import { Dialog } from '@/shared/ui/Dialog';
import { Button } from '@/shared/ui/Button';
import { Textarea } from '@/shared/ui/Textarea';
import { Card } from '@/shared/ui/Card';
import { formatDate } from '@/lib/utils';
import { generateWastePhotoSvg, generateProofPhotoSvg } from '@/lib/placeholders';
import { CollectionRecord } from '@/types';
import { 
  CheckCircle2, 
  XCircle, 
  Camera, 
  Scale, 
  Truck, 
  MapPin, 
  ShieldCheck, 
  AlertTriangle 
} from 'lucide-react';

export const VerificationQueue: React.FC = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [selectedRecord, setSelectedRecord] = useState<CollectionRecord | null>(null);
  const [showRejectModal, setShowRejectModal] = useState<boolean>(false);
  const [rejectionReason, setRejectionReason] = useState<string>('');
  const [supervisorNotes, setSupervisorNotes] = useState<string>('');

  const { data: records = [], isLoading } = useQuery({
    queryKey: ['pending-verifications', user?.role, user?.assigned_ward_ids],
    queryFn: () => {
      if (user?.role === 'admin') {
        return getPendingVerifications();
      }
      return getPendingVerifications(
        user?.assigned_ward_ids && user.assigned_ward_ids.length > 0
          ? user.assigned_ward_ids
          : undefined
      );
    },
  });

  const approveMutation = useMutation({
    mutationFn: (recordId: string) =>
      approveVerification(recordId, supervisorNotes || 'Verified clean and resolved by Head of Operations.'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pending-verifications'] });
      queryClient.invalidateQueries({ queryKey: ['supervisor-reports'] });
      queryClient.invalidateQueries({ queryKey: ['triage-reports'] });
      queryClient.invalidateQueries({ queryKey: ['admin-reports-overview'] });
      setSelectedRecord(null);
    },
  });

  const rejectMutation = useMutation({
    mutationFn: () => {
      if (!selectedRecord) throw new Error('No record selected');
      return rejectVerification(selectedRecord.id, rejectionReason);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pending-verifications'] });
      queryClient.invalidateQueries({ queryKey: ['supervisor-reports'] });
      queryClient.invalidateQueries({ queryKey: ['triage-reports'] });
      setShowRejectModal(false);
      setRejectionReason('');
      setSelectedRecord(null);
    },
  });

  const openRejectDialog = (rec: CollectionRecord) => {
    setSelectedRecord(rec);
    setRejectionReason('Incomplete perimeter cleanup: refuse residue still visible along sidewalk.');
    setShowRejectModal(true);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Driver Proof Verification Queue
        </h1>
        <p className="text-xs text-muted-foreground">
          Direct verification by Head of Operations: Compare field driver cleanup photographs and recorded waste tonnage against citizen reports. Grant final resolution sign-off or reject with mandatory remediation notes.
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-64 rounded-2xl bg-card border border-border animate-pulse" />
          ))}
        </div>
      ) : records.length === 0 ? (
        <EmptyState
          icon={<ShieldCheck className="w-10 h-10 text-emerald-600" />}
          title="All Driver Proofs Verified"
          description="There are no pending collection proof submissions awaiting Head of Operations audit."
        />
      ) : (
        <div className="space-y-6">
          {records.map((rec) => (
            <Card key={rec.id} className="p-5 sm:p-6 border-2 border-primary/20 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-border">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-foreground">
                      Ticket Ref: {rec.report_number}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-900 dark:bg-purple-950 dark:text-purple-300 text-xs font-semibold">
                      Proof Uploaded
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1">
                    <span className="font-semibold text-foreground">{rec.ward_name}</span>
                    <span>•</span>
                    <span>{rec.address_description}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1 font-mono font-bold text-foreground">
                    <Scale className="w-3.5 h-3.5 text-primary" /> {rec.collected_weight_kg || (rec as any).weight_collected_kg || 0} kg
                  </span>
                  <span>•</span>
                  <span>Driver: <strong className="text-foreground">{rec.driver_name || 'Assigned Driver'}</strong></span>
                </div>
              </div>

              {/* Side-by-Side Photographic Proof Comparison */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Left: Original Before Photo */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-amber-700 dark:text-amber-400 font-bold flex items-center gap-1">
                      📸 BEFORE: Original Reported Issue
                    </span>
                    <span className="text-[10px] text-muted-foreground">Citizen Evidence</span>
                  </div>
                  <div className="rounded-xl overflow-hidden border border-border bg-black/5">
                    <img
                      src={rec.initial_photo_url || rec.before_photo_url || generateWastePhotoSvg('GENERAL', rec.report_number || 'REPORT', 'Submitted')}
                      alt="Initial report photo"
                      className="w-full h-64 object-cover"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src = generateWastePhotoSvg('GENERAL', rec.report_number || 'REPORT', 'Submitted');
                      }}
                    />
                  </div>
                </div>

                {/* Right: Driver After Proof Photo */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-emerald-700 dark:text-emerald-400 font-bold flex items-center gap-1">
                      ✨ AFTER: Driver Collection Proof
                    </span>
                    <span className="text-[10px] text-muted-foreground">Clean Perimeter</span>
                  </div>
                  <div className="rounded-xl overflow-hidden border-2 border-emerald-500/50 bg-black/5">
                    <img
                      src={rec.after_photo_url || generateProofPhotoSvg(rec.report_number || 'PROOF', `${rec.collected_weight_kg || (rec as any).weight_collected_kg || 0} kg cleared`)}
                      alt="Driver after proof"
                      className="w-full h-64 object-cover"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src = generateProofPhotoSvg(rec.report_number || 'PROOF', `${rec.collected_weight_kg || (rec as any).weight_collected_kg || 0} kg cleared`);
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Driver Clearance Notes */}
              <div className="p-3 rounded-xl bg-secondary/50 border border-border text-xs">
                <span className="font-semibold text-foreground block mb-0.5">Driver Submission Notes:</span>
                <p className="text-muted-foreground">
                  {rec.driver_notes || 'Cleaned area and swept pavement.'}
                </p>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex flex-col sm:flex-row items-center justify-end gap-3">
                <Button
                  variant="destructive"
                  size="default"
                  onClick={() => openRejectDialog(rec)}
                  className="w-full sm:w-auto gap-1.5"
                >
                  <XCircle className="w-4 h-4" /> Reject Proof (Require Retry)
                </Button>
                <Button
                  variant="default"
                  size="default"
                  onClick={() => approveMutation.mutate(rec.id)}
                  isLoading={approveMutation.isPending}
                  className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 font-bold gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" /> Sign Off & Resolve Ticket
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Reject Proof Dialog (Mandatory Reason Required) */}
      <Dialog
        open={showRejectModal}
        onOpenChange={setShowRejectModal}
        title="Reject Collection Proof"
        description="The assignment will be reopened and returned to the driver for remediation."
      >
        <div className="space-y-4 pt-2">
          <div>
            <label className="text-xs font-semibold text-foreground mb-1 block">
              Mandatory Rejection Explanation for Driver
            </label>
            <Textarea
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="e.g. Curb debris still left behind; area needs thorough broom sweep."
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
              Confirm Rejection & Reopen
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
};

