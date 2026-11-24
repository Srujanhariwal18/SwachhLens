import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getPendingVerifications, approveVerification, rejectVerification } from '@/lib/api';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Dialog } from '@/shared/ui/Dialog';
import { Textarea } from '@/shared/ui/Textarea';
import { formatDate } from '@/lib/utils';
import { generateWastePhotoSvg, generateProofPhotoSvg } from '@/lib/placeholders';
import { 
  CheckCircle2, 
  XCircle, 
  Clock, 
  Scale, 
  MapPin, 
  ShieldCheck, 
  AlertTriangle, 
  RefreshCw, 
  Camera,
  RotateCcw
} from 'lucide-react';
import { CollectionRecord } from '@/types';

export const VerificationQueue: React.FC = () => {
  const queryClient = useQueryClient();
  const [selectedRecord, setSelectedRecord] = useState<CollectionRecord | null>(null);
  const [rejectionModalOpen, setRejectionModalOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [approvalNotes, setApprovalNotes] = useState('');
  const [actionError, setActionError] = useState('');

  const { data: records = [], isLoading, refetch, isFetching } = useQuery<CollectionRecord[]>({
    queryKey: ['pending-verifications'],
    queryFn: () => getPendingVerifications(),
  });

  const approveMutation = useMutation({
    mutationFn: (recordId: string) => approveVerification(recordId, approvalNotes || 'Collection verified and approved.'),
    onSuccess: () => {
      setActionError('');
      setSelectedRecord(null);
      setApprovalNotes('');
      queryClient.invalidateQueries({ queryKey: ['pending-verifications'] });
      queryClient.invalidateQueries({ queryKey: ['admin-reports-overview'] });
    },
    onError: (err: any) => {
      setActionError(err.message || 'Failed to approve verification.');
    },
  });

  const rejectMutation = useMutation({
    mutationFn: (recordId: string) => {
      if (!rejectionReason.trim()) throw new Error('Please provide a rework / rejection note.');
      return rejectVerification(recordId, rejectionReason.trim());
    },
    onSuccess: () => {
      setActionError('');
      setRejectionModalOpen(false);
      setSelectedRecord(null);
      setRejectionReason('');
      queryClient.invalidateQueries({ queryKey: ['pending-verifications'] });
      queryClient.invalidateQueries({ queryKey: ['admin-reports-overview'] });
    },
    onError: (err: any) => {
      setActionError(err.message || 'Failed to reject verification.');
    },
  });

  return (
    <div className="max-w-6xl mx-auto py-6 space-y-6 animate-in fade-in duration-200">
      {/* Header Banner */}
      <div className="p-6 sm:p-8 rounded-3xl bg-linear-to-r from-emerald-600/10 via-emerald-600/5 to-transparent border border-emerald-600/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-bold mb-2">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Photographic Evidence Quality Desk</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
            Collection Verification & Quality Audit
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1 max-w-xl">
            Inspect driver before/after collection proof photos and recorded waste tonnage before marking the municipal ticket resolved.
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

      {/* Verification Queue */}
      <div className="space-y-6">
        {isLoading ? (
          <div className="space-y-4">
            {[1, 2].map((i) => (
              <div key={i} className="h-64 rounded-3xl bg-card border border-border/80 animate-pulse" />
            ))}
          </div>
        ) : records.length === 0 ? (
          <Card className="py-16 text-center rounded-3xl border border-border/80">
            <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto mb-2 opacity-80" />
            <h3 className="font-bold text-base text-foreground">Audit Desk Clear</h3>
            <p className="text-xs text-muted-foreground max-w-sm mx-auto mt-1">
              All submitted driver collection proofs have been verified and approved.
            </p>
          </Card>
        ) : (
          records.map((record) => (
            <Card
              key={record.id}
              className="p-6 rounded-3xl border border-border/80 hover:border-emerald-500/50 hover:shadow-lg transition-all space-y-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-border/60">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-foreground">
                      {record.report_number || record.assignment_code}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                      Awaiting Quality Audit
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-foreground mt-0.5">
                    {record.address_description || 'Municipal Site'}
                  </h3>
                </div>

                <div className="flex items-center gap-3 text-xs text-muted-foreground font-mono">
                  <span className="flex items-center gap-1">
                    <Scale className="w-3.5 h-3.5 text-emerald-600" />
                    <strong>{record.weight_collected_kg ? `${record.weight_collected_kg} kg` : 'Recorded'}</strong>
                  </span>
                  <span>Driver: {record.driver_name || 'Fleet Operator'}</span>
                </div>
              </div>

              {/* Side-by-Side Photographic Proof */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-foreground flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> 1. Citizen Initial Photo
                    </span>
                    <span className="text-[10px] font-mono text-muted-foreground">Original Complaint</span>
                  </div>
                  <div className="relative rounded-2xl overflow-hidden border border-border/80">
                    <img
                      src={record.before_photo_url || record.initial_photo_url || generateWastePhotoSvg('General', record.report_number || 'VERIFY', 'submitted')}
                      alt="Initial waste report"
                      className="w-full h-48 object-cover"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src = generateWastePhotoSvg('General', record.report_number || 'VERIFY', 'submitted');
                      }}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> 2. Driver Cleaned Proof Photo
                    </span>
                    <span className="text-[10px] font-mono text-emerald-600 font-bold">Driver Submission</span>
                  </div>
                  <div className="relative rounded-2xl overflow-hidden border border-emerald-500/40">
                    <img
                      src={record.after_photo_url || generateProofPhotoSvg(record.report_number || 'CLEANUP', `${record.weight_collected_kg || 120} kg collected`)}
                      alt="Driver after photo"
                      className="w-full h-48 object-cover"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src = generateProofPhotoSvg(record.report_number || 'CLEANUP', `${record.weight_collected_kg || 120} kg collected`);
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Driver Notes Quote */}
              {record.driver_notes && (
                <div className="p-3 rounded-2xl bg-secondary/50 text-xs text-muted-foreground">
                  <strong className="text-foreground">Driver Log:</strong> {record.driver_notes}
                </div>
              )}

              {/* Actions */}
              <div className="flex items-center justify-between pt-2">
                <span className="text-[11px] font-mono text-muted-foreground">
                  Collected {formatDate(record.collected_at)}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setSelectedRecord(record);
                      setRejectionModalOpen(true);
                    }}
                    className="border-rose-300 text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-bold gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Request Rework
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => approveMutation.mutate(record.id)}
                    isLoading={approveMutation.isPending}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-1.5 shadow-md shadow-emerald-600/20 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Approve & Resolve Ticket
                  </Button>
                </div>
              </div>
            </Card>
          ))
        )}
      </div>

      {/* Rework Request Modal */}
      {rejectionModalOpen && selectedRecord && (
        <Dialog
          open={rejectionModalOpen}
          onOpenChange={(open) => !open && setRejectionModalOpen(false)}
          title={`Request Rework for ${selectedRecord.report_number || selectedRecord.assignment_code}`}
          description="Explain specifically what remained uncleaned so the driver can return and remediate."
        >
          <div className="space-y-4 pt-2">
            <div>
              <label className="text-xs font-bold text-foreground block mb-1">
                Remediation Notes for Driver *
              </label>
              <Textarea
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="e.g. Corner bins still have spilled debris, please sweep 5 meters further right and re-upload photo."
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
                onClick={() => rejectMutation.mutate(selectedRecord.id)}
                isLoading={rejectMutation.isPending}
                className="bg-rose-600 hover:bg-rose-700 text-white font-bold"
              >
                Send Rework Notice
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
};

