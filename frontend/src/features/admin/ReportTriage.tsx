import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Clock, RefreshCw, ShieldAlert, XCircle } from 'lucide-react';
import { getReports, updateReportStatus } from '@/lib/api';
import { formatDate } from '@/lib/utils';
import { WasteReport } from '@/types';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Dialog } from '@/shared/ui/Dialog';
import { Textarea } from '@/shared/ui/Textarea';

export const ReportTriage: React.FC = () => {
  const queryClient = useQueryClient();
  const [selectedReport, setSelectedReport] = useState<WasteReport | null>(null);
  const [reason, setReason] = useState('');
  const [mode, setMode] = useState<'verify' | 'reject'>('verify');

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['admin-triage-reports'],
    queryFn: () => getReports({ limit: 50 }),
  });
  const reports = (data?.items || []).filter((report) => report.status === 'submitted');

  const mutation = useMutation({
    mutationFn: () => {
      if (!selectedReport) throw new Error('Select a report first.');
      if (mode === 'reject' && !reason.trim()) throw new Error('A rejection reason is required.');
      return updateReportStatus(selectedReport.id, mode === 'verify' ? 'verified' : 'rejected', reason.trim() || undefined);
    },
    onSuccess: () => {
      setSelectedReport(null);
      setReason('');
      queryClient.invalidateQueries({ queryKey: ['admin-triage-reports'] });
      queryClient.invalidateQueries({ queryKey: ['admin-reports-overview'] });
    },
  });

  return (
    <div className="max-w-6xl mx-auto py-6 space-y-6">
      <div className="p-6 sm:p-8 rounded-3xl bg-linear-to-r from-emerald-600/10 via-emerald-600/5 to-transparent border border-emerald-600/20 flex items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-700 text-xs font-bold mb-2"><ShieldAlert className="w-3.5 h-3.5" />Administrative review</div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Citizen report triage</h1>
          <p className="text-sm text-muted-foreground mt-1">Verify valid reports or reject incomplete submissions before municipal action.</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()} className="gap-1.5"><RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />Refresh</Button>
      </div>

      {isLoading ? <Card className="p-8 text-sm text-muted-foreground">Loading report queue…</Card> : reports.length === 0 ? (
        <Card className="py-16 text-center"><CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto mb-2" /><h2 className="font-bold">Triage queue clear</h2></Card>
      ) : reports.map((report) => (
        <Card key={report.id} className="p-5 flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
          <div>
            <p className="font-mono text-xs font-bold">{report.report_number}</p>
            <h2 className="font-bold mt-1">{report.address_description}</h2>
            <p className="text-sm text-muted-foreground mt-1">{report.description}</p>
            <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1"><Clock className="w-3 h-3" />{formatDate(report.created_at)}</p>
          </div>
          <div className="flex gap-2 shrink-0">
            <Button size="sm" onClick={() => { setSelectedReport(report); setMode('verify'); }} className="gap-1.5"><CheckCircle2 className="w-4 h-4" />Verify</Button>
            <Button size="sm" variant="outline" onClick={() => { setSelectedReport(report); setMode('reject'); }} className="gap-1.5 text-rose-600"><XCircle className="w-4 h-4" />Reject</Button>
          </div>
        </Card>
      ))}

      {selectedReport && <Dialog open onOpenChange={(open) => !open && setSelectedReport(null)} title={`${mode === 'verify' ? 'Verify' : 'Reject'} ${selectedReport.report_number}`} description={mode === 'verify' ? 'This makes the report available for municipal handling.' : 'Explain why this report cannot be accepted.'}>
        <div className="space-y-4 pt-2">
          <Textarea value={reason} onChange={(event) => setReason(event.target.value)} placeholder={mode === 'verify' ? 'Optional administrative note' : 'Rejection reason (required)'} rows={3} />
          {mutation.error && <p className="text-xs text-rose-600">{(mutation.error as Error).message}</p>}
          <div className="flex justify-end gap-2"><Button variant="outline" size="sm" onClick={() => setSelectedReport(null)}>Cancel</Button><Button size="sm" onClick={() => mutation.mutate()} isLoading={mutation.isPending}>{mode === 'verify' ? 'Verify report' : 'Reject report'}</Button></div>
        </div>
      </Dialog>}
    </div>
  );
};
