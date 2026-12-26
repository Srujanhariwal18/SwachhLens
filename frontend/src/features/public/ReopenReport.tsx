import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/AuthProvider';
import { getReport } from '@/lib/api';
import { apiClient } from '@/lib/api/client';
import { Button } from '@/shared/ui/Button';
import { Textarea } from '@/shared/ui/Textarea';

export function ReopenReport({ id }: { id: string }) {
  const { user, role } = useAuth();
  const [reason, setReason] = useState('');
  const cache = useQueryClient();
  const { data } = useQuery({
    queryKey: ['report-owner', user?.id, id],
    enabled: role === 'citizen' && !!user,
    queryFn: () => getReport(id),
    retry: false,
  });
  const reopen = useMutation({
    mutationFn: () =>
      apiClient('/reports/' + id + '/reopen', {
        method: 'POST',
        body: JSON.stringify({ reason: reason.trim() }),
      }),
    onSuccess: () => cache.invalidateQueries(),
  });
  if (!user || data?.reporter_id !== user.id || data.status !== 'resolved') return null;
  return (
    <details className="rounded-xl border border-border p-4 text-sm">
      <summary className="cursor-pointer font-semibold">Still seeing waste? Reopen report</summary>
      <form
        className="mt-3 space-y-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (reason.trim() && !reopen.isPending) reopen.mutate();
        }}
      >
        <label htmlFor="reopen-reason">Reason for reopening (public)</label>
        <Textarea
          id="reopen-reason"
          required
          maxLength={500}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
        <Button type="submit" disabled={!reason.trim() || reopen.isPending}>
          Reopen report
        </Button>
        {reopen.error && <p role="alert">{reopen.error.message}</p>}
      </form>
    </details>
  );
}
