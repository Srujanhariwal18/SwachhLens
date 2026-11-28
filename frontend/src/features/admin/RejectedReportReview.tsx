import { useId, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Select } from '@/shared/ui/Select';
import { Textarea } from '@/shared/ui/Textarea';
import { WasteReport } from '@/types';
import { CleanupPhotoCard } from './CleanupPhotoCard';

export function RejectedReportReview({ report, onUpdated }: {
  report: WasteReport;
  onUpdated: (updated: WasteReport) => void;
}) {
  const fieldId = useId();
  const [reason, setReason] = useState(report.rejection_reason ?? '');
  const [decision, setDecision] = useState<'rejected' | 'verified'>('rejected');
  const [photoReady, setPhotoReady] = useState(false);
  const review = useMutation({
    mutationFn: () => apiClient<WasteReport>(`/reports/${report.id}/review`, {
      method: 'PATCH',
      body: JSON.stringify({ status: decision, reason: reason.trim() }),
    }),
    onSuccess: onUpdated,
  });

  return (
    <section aria-labelledby={`${fieldId}-title`} className="space-y-3">
      <div>
        <h3 id={`${fieldId}-title`} className="font-semibold text-foreground">Review rejection</h3>
        <p className="text-xs text-muted-foreground">Update the decision to publish the reason and saved photo on the citizen ticket tracker.</p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <CleanupPhotoCard reportId={report.id} kind="review" onReadyChange={setPhotoReady} />
        <Card className="p-3">
          <form onSubmit={(event) => {
            event.preventDefault();
            if (photoReady && reason.trim() && !review.isPending) review.mutate();
          }} className="space-y-3">
            <label htmlFor={`${fieldId}-decision`} className="block text-xs font-semibold">Decision</label>
            <Select id={`${fieldId}-decision`} value={decision} disabled={review.isPending}
              onChange={(event) => setDecision(event.target.value === 'verified' ? 'verified' : 'rejected')}>
              <option value="rejected">Keep rejected</option>
              <option value="verified">Verify report</option>
            </Select>
            <label htmlFor={`${fieldId}-reason`} className="block text-xs font-semibold">Review reason</label>
            <Textarea id={`${fieldId}-reason`} value={reason} maxLength={1000} required disabled={review.isPending}
              onChange={(event) => setReason(event.target.value)} />
            {review.isError && <p role="alert" className="text-xs text-rose-600">{review.error.message}</p>}
            {review.isSuccess && <p role="status" className="text-xs text-emerald-600">Review saved.</p>}
            <Button type="submit" size="sm" disabled={!photoReady || !reason.trim()} isLoading={review.isPending}>
              Update decision
            </Button>
          </form>
        </Card>
      </div>
    </section>
  );
}
