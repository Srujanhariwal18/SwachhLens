import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Clock, RefreshCw, XCircle } from 'lucide-react';
import { getReports, updateReportStatus } from '@/lib/api';
import { formatDate } from '@/lib/utils';
import { generateWastePhotoSvg } from '@/lib/placeholders';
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
    queryFn: () => getReports({ limit: 50, status: 'submitted' }),
  });
  const reports = (data?.items || []).filter((report) => report.status === 'submitted');

  const mutation = useMutation({
    mutationFn: () => {
      if (!selectedReport) throw new Error('Select a report first.');
      if (mode === 'reject' && !reason.trim()) throw new Error('A rejection reason is required.');
      return updateReportStatus(
        selectedReport.id,
        mode === 'verify' ? 'verified' : 'rejected',
        reason.trim() || undefined
      );
    },
    onSuccess: () => {
      setSelectedReport(null);
      setReason('');
      queryClient.invalidateQueries({ queryKey: ['admin-triage-reports'] });
      queryClient.invalidateQueries({ queryKey: ['admin-reports-overview'] });
    },
  });

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-in fade-in duration-200">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-border/60">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            Incoming Queue
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-foreground font-display">
            Report Triage
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Highest scores first. Priority contributes up to 40 points, reporters up to 30 (10 reports), and waiting time up to 30 (7 days).
          </p>
        </div>

        <Button variant="outline" size="sm" onClick={() => refetch()} className="gap-1.5 self-start sm:self-auto">
          <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-card border border-border animate-pulse" />
          ))}
        </div>
      ) : reports.length === 0 ? (
        <Card className="py-16 text-center border-dashed">
          <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto mb-2.5" />
          <h2 className="font-bold text-base text-foreground">Triage queue clear</h2>
          <p className="text-xs text-muted-foreground mt-1">
            All incoming reports have been reviewed.
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {reports.map((report) => (
            <Card
              key={report.id}
              className="p-4 sm:p-5 flex flex-col md:flex-row gap-4 items-start md:items-center justify-between hover:border-primary/40 transition-colors"
            >
              <div className="flex items-start gap-4">
                <img
                  src={
                    report.photo_url ||
                    generateWastePhotoSvg(
                      report.category_name || 'General',
                      report.report_number,
                      report.status
                    )
                  }
                  alt={report.address_description}
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover border border-border/70 shrink-0"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = generateWastePhotoSvg(
                      'General',
                      report.report_number,
                      report.status
                    );
                  }}
                />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-foreground">
                      {report.report_number} {report.triage_score != null && ` · ${report.triage_score}/100`}
                    </span>
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-secondary text-muted-foreground">
                      {report.category_name || 'Solid Waste'}
                    </span>
                  </div>
                  <h2 className="font-bold text-sm sm:text-base text-foreground">
                    {report.address_description}
                  </h2>
                  <p className="text-xs text-muted-foreground line-clamp-2">{report.description}</p>
                  <p className="text-[11px] text-muted-foreground pt-0.5 flex items-center gap-1 font-mono">
                    <Clock className="w-3 h-3" />
                    {formatDate(report.created_at)}
                  </p>
                </div>
              </div>

              <div className="flex gap-2 shrink-0 self-end md:self-center">
                <Button
                  size="sm"
                  onClick={() => {
                    setSelectedReport(report);
                    setMode('verify');
                  }}
                  className="gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Verify
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSelectedReport(report);
                    setMode('reject');
                  }}
                  className="gap-1.5 text-rose-600 hover:text-rose-700 hover:border-rose-300"
                >
                  <XCircle className="w-4 h-4" />
                  Reject
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {selectedReport && (
        <Dialog
          open
          onOpenChange={(open) => !open && setSelectedReport(null)}
          title={`${mode === 'verify' ? 'Verify' : 'Reject'} ${selectedReport.report_number}`}
          description={
            mode === 'verify'
              ? 'Accept this report for municipal collection (final cleanup resolution happens only after photo review).'
              : 'Provide a clear reason why this report cannot be accepted.'
          }
        >
          <div className="space-y-4 pt-2">
            <Textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder={
                mode === 'verify'
                  ? 'Optional administrative note...'
                  : 'Rejection reason (required)...'
              }
              rows={3}
            />
            {mutation.error && (
              <p className="text-xs text-rose-600 font-medium">
                {(mutation.error as Error).message}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setSelectedReport(null)}>
                Cancel
              </Button>
              <Button
                size="sm"
                variant={mode === 'reject' ? 'destructive' : 'default'}
                onClick={() => mutation.mutate()}
                isLoading={mutation.isPending}
              >
                {mode === 'verify' ? 'Confirm Verify' : 'Confirm Reject'}
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
};
