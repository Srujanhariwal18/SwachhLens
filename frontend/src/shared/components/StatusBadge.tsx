import React from 'react';
import { 
  Clock, 
  ShieldCheck, 
  UserCheck, 
  Truck, 
  CheckSquare,
  CheckCircle2, 
  AlertCircle 
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { ReportStatus, AssignmentStatus } from '@/types';

interface StatusBadgeProps {
  status: ReportStatus | AssignmentStatus | string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  showIcon?: boolean;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  size = 'md',
  className,
  showIcon = true,
}) => {
  const normStatus = (status || '').toLowerCase().replace('-', '_');

  // Strict WCAG 2.1 AA Contrast Ratios (Section 3 of Design Brief)
  const config: Record<
    string,
    { label: string; icon: React.ReactNode; classes: string }
  > = {
    submitted: {
      label: 'Submitted',
      icon: <Clock className="w-3 h-3 stroke-[1.75]" />,
      classes: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A] dark:bg-[#36200A] dark:text-[#FDE68A] dark:border-[#78350F]',
    },
    verified: {
      label: 'Verified',
      icon: <ShieldCheck className="w-3 h-3 stroke-[1.75]" />,
      classes: 'bg-[#F0FDF4] text-[#166534] border-[#BBF7D0] dark:bg-[#052E16] dark:text-[#86EFAC] dark:border-[#14532D]',
    },
    assigned: {
      label: 'Assigned',
      icon: <UserCheck className="w-3 h-3 stroke-[1.75]" />,
      classes: 'bg-[#EEF2FF] text-[#3730A3] border-[#C7D2FE] dark:bg-[#1E1B4B] dark:text-[#C7D2FE] dark:border-[#312E81]',
    },
    in_progress: {
      label: 'In progress',
      icon: <Truck className="w-3 h-3 stroke-[1.75]" />,
      classes: 'bg-[#F0F9FF] text-[#075985] border-[#BAE6FD] dark:bg-[#082F49] dark:text-[#7DD3FC] dark:border-[#0C4A6E]',
    },
    completed: {
      label: 'Completed (Pending)',
      icon: <CheckSquare className="w-3 h-3 stroke-[1.75]" />,
      classes: 'bg-[#FAF5FF] text-[#581C87] border-[#E9D5FF] dark:bg-[#2E1065] dark:text-[#D8B4FE] dark:border-[#3B0764]',
    },
    resolved: {
      label: 'Resolved',
      icon: <CheckCircle2 className="w-3 h-3 stroke-[1.75]" />,
      classes: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0] dark:bg-[#064E3B] dark:text-[#6EE7B7] dark:border-[#047857]',
    },
    rejected: {
      label: 'Rejected',
      icon: <AlertCircle className="w-3 h-3 stroke-[1.75]" />,
      classes: 'bg-[#FFF1F2] text-[#9F1239] border-[#FECDD3] dark:bg-[#4C0519] dark:text-[#FDA4AF] dark:border-[#881337]',
    },
  };

  const item = config[normStatus] || {
    label: status.replace(/_/g, ' '),
    icon: <AlertCircle className="w-3 h-3 stroke-[1.75]" />,
    classes: 'bg-stone-100 text-stone-800 border-stone-300 dark:bg-stone-800 dark:text-stone-200 dark:border-stone-700',
  };

  const sizeClasses = {
    sm: 'text-[11px] px-1.5 py-0.5 gap-1 leading-none',
    md: 'text-xs font-medium px-2 py-0.5 gap-1.5 leading-normal',
    lg: 'text-xs font-semibold px-2.5 py-1 gap-2 leading-normal',
  }[size];

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-[4px] border font-medium select-none shadow-none',
        item.classes,
        sizeClasses,
        className
      )}
      aria-label={`Status: ${item.label}`}
    >
      {showIcon && <span className="shrink-0">{item.icon}</span>}
      <span>{item.label}</span>
    </span>
  );
};
