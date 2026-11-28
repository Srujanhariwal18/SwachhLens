import React from 'react';
import { 
  Clock, 
  ShieldCheck, 
  UserCheck, 
  Truck, 
  CheckCircle2, 
  XCircle 
} from 'lucide-react';
import { ReportStatus } from '@/types';
import { cn } from '@/lib/utils';

interface StatusTimelineProps {
  currentStatus: ReportStatus;
  rejectionReason?: string | null;
  className?: string;
}

export const StatusTimeline: React.FC<StatusTimelineProps> = ({
  currentStatus,
  rejectionReason,
  className,
}) => {
  const steps: Array<{
    id: ReportStatus;
    label: string;
    description: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'submitted',
      label: 'Submitted',
      description: 'Report filed by resident',
      icon: <Clock className="w-4 h-4" />,
    },
    {
      id: 'verified',
      label: 'Verified',
      description: 'Operations approved triage',
      icon: <ShieldCheck className="w-4 h-4" />,
    },
    {
      id: 'assigned',
      label: 'Assigned',
      description: 'Dispatched to vehicle driver',
      icon: <UserCheck className="w-4 h-4" />,
    },
    {
      id: 'in_progress',
      label: 'In Progress',
      description: 'Vehicle en route / cleaning',
      icon: <Truck className="w-4 h-4" />,
    },
    {
      id: 'resolved',
      label: 'Resolved',
      description: 'Marked resolved by an administrator',
      icon: <CheckCircle2 className="w-4 h-4" />,
    },
  ];

  const visibleSteps = currentStatus === 'assigned' || currentStatus === 'in_progress'
    ? steps
    : steps.filter((step) => step.id !== 'assigned' && step.id !== 'in_progress');
  const currentIndex = visibleSteps.findIndex((step) => step.id === currentStatus);
  const isRejected = currentStatus === 'rejected';

  return (
    <div className={cn('p-4 rounded-xl border border-border bg-card/60', className)}>
      <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-4">
        Municipal Clearance Timeline
      </div>

      {isRejected ? (
        <div className="flex items-start gap-3 p-3.5 rounded-xl bg-rose-50 border border-rose-200 dark:bg-rose-950/40 dark:border-rose-900 text-rose-900 dark:text-rose-200">
          <XCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          <div>
            <div className="text-sm font-bold">Report Rejected by Operations Command</div>
            <p className="text-xs mt-1 text-rose-800 dark:text-rose-300">
              {rejectionReason || 'No specific rejection reason provided.'}
            </p>
          </div>
        </div>
      ) : (
        <div className="relative">
          <div className="space-y-4">
            {visibleSteps.map((step, idx) => {
              const isPast = idx < currentIndex;
              const isCurrent = idx === currentIndex;
              const isPending = idx > currentIndex;
              const isResolved = isCurrent && step.id === 'resolved';

              return (
                <div key={step.id} className="relative flex items-start gap-3">
                  {/* Vertical connecting line */}
                  {idx < visibleSteps.length - 1 && (
                    <div
                      className={cn(
                        'absolute left-4 top-8 -bottom-4 w-0.5 transition-colors',
                        isPast
                          ? 'bg-emerald-500'
                          : 'bg-border'
                      )}
                    />
                  )}

                  {/* Icon Node */}
                  <div
                    className={cn(
                      'relative z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 transition-all',
                      (isPast || isResolved) && 'bg-emerald-600 border-emerald-600 text-white',
                      isCurrent && !isResolved && 'bg-primary/10 border-primary text-primary ring-4 ring-primary/20 animate-pulse',
                      isPending && 'bg-secondary border-border text-muted-foreground opacity-60'
                    )}
                  >
                    {step.icon}
                  </div>

                  {/* Content */}
                  <div className="pt-0.5 flex-1">
                    <div className="flex items-center justify-between">
                      <span
                        className={cn(
                          'text-sm font-semibold',
                          isCurrent && !isResolved && 'text-primary font-bold',
                          isResolved && 'text-emerald-700 dark:text-emerald-400 font-bold',
                          isPast && 'text-foreground',
                          isPending && 'text-muted-foreground'
                        )}
                      >
                        {step.label}
                      </span>
                      {isResolved && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                          Completed
                        </span>
                      )}
                      {isCurrent && !isResolved && (
                        <span className="text-[10px] uppercase font-mono font-bold tracking-wider px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                          Active State
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {step.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

