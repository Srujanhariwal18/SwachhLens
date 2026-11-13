import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getDriverDashboard } from '@/lib/api';
import { useAuth } from '@/features/auth/AuthProvider';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { StatCard } from '@/shared/components/StatCard';
import { EmptyState } from '@/shared/components/EmptyState';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { formatDate } from '@/lib/utils';
import { generateWastePhotoSvg } from '@/lib/placeholders';
import { CollectionAssignment } from '@/types';
import { 
  Truck, 
  MapPin, 
  CheckCircle2, 
  Clock, 
  ArrowRight, 
  Navigation, 
  AlertTriangle,
  RotateCcw,
  RefreshCw
} from 'lucide-react';

export const DriverDashboard: React.FC = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'todo' | 'inprogress' | 'completed' | 'blocked'>('todo');

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['driver-dashboard', user?.id],
    queryFn: () => getDriverDashboard(),
    enabled: !!user?.id,
  });

  const allAssignments: CollectionAssignment[] = Array.isArray(data)
    ? data
    : data?.assignments || data?.assigned_stops || [];

  const isApprovedStop = (a: any) =>
    a.is_approved === true ||
    a.verification_status === 'approved' ||
    a.collection_record?.verification_status === 'approved' ||
    a.record?.verification_status === 'approved' ||
    a.status === 'verified' ||
    a.report_status === 'resolved' ||
    a.report?.status === 'resolved';

  const isRejectedStop = (a: any) =>
    !isApprovedStop(a) &&
    (a.is_rejected === true ||
     a.verification_status === 'rejected' ||
     a.collection_record?.verification_status === 'rejected' ||
     (!!a.rejection_reason && a.verification_status !== 'approved'));

  const isCancelledStop = (a: any) =>
    !isApprovedStop(a) && !isRejectedStop(a) && a.status === 'cancelled';

  const todoAssignments = allAssignments.filter(
    (a: CollectionAssignment) => a.status === 'assigned' && !isApprovedStop(a)
  );
  const inProgressAssignments = allAssignments.filter(
    (a: CollectionAssignment) => a.status === 'in_progress' && !isApprovedStop(a)
  );
  const retryBlockedAssignments = allAssignments.filter(
    (a: CollectionAssignment) => isRejectedStop(a) || isCancelledStop(a)
  );
  const completedAssignments = allAssignments.filter(
    (a: CollectionAssignment) =>
      (isApprovedStop(a) || a.status === 'completed' || (a.status as string) === 'verified') &&
      !isRejectedStop(a) &&
      !isCancelledStop(a)
  );

  const summary = {
    total_assigned: data?.summary?.assigned ?? todoAssignments.length,
    in_progress: data?.summary?.in_progress ?? inProgressAssignments.length,
    completed_today: data?.summary?.completed ?? completedAssignments.length,
    blocked: retryBlockedAssignments.length,
  };

  const currentList =
    activeTab === 'todo'
      ? todoAssignments
      : activeTab === 'inprogress'
      ? inProgressAssignments
      : activeTab === 'completed'
      ? completedAssignments
      : retryBlockedAssignments;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Driver Vehicle Banner */}
      <div className="p-5 rounded-2xl bg-linear-to-r from-blue-700 to-indigo-800 text-white shadow-md">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-[11px] uppercase font-mono font-bold tracking-wider text-blue-200">
              Sanitation Fleet Driver • Direct Operations Command
            </span>
            <h1 className="text-2xl font-bold tracking-tight mt-0.5">{user?.name}</h1>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 backdrop-blur-xs">
            <Truck className="w-6 h-6 text-white" />
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-mono bg-white/15 px-2.5 py-1 rounded-md font-semibold inline-flex items-center gap-1.5">
            <Truck className="w-3.5 h-3.5 text-white" />
            {user?.vehicle_registration || (data?.driver as any)?.vehicle_registration || 'Fleet Compactor'}
          </span>
          <div className="flex items-center gap-2">
            <span className="text-blue-100 hidden sm:inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-blue-200" />
              Direct Operations Command
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              disabled={isFetching}
              className="h-7 text-[11px] bg-white/10 hover:bg-white/20 text-white border-white/20 gap-1 px-2.5"
            >
              <RefreshCw className={`w-3 h-3 ${isFetching ? 'animate-spin' : ''}`} />
              Refresh Route
            </Button>
          </div>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-3 gap-3">
        <StatCard
          title="Assigned Stops"
          value={summary.total_assigned}
          className="text-center p-3 sm:p-4"
        />
        <StatCard
          title="In Progress"
          value={summary.in_progress}
          className="text-center p-3 sm:p-4"
        />
        <StatCard
          title="Done Today"
          value={summary.completed_today}
          className="text-center p-3 sm:p-4"
        />
      </div>

      {/* Segmented Filter Tabs (Large touch targets for on-road use) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 p-1 rounded-xl bg-secondary border border-border gap-1">
        <button
          onClick={() => setActiveTab('todo')}
          className={`h-11 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
            activeTab === 'todo'
              ? 'bg-card text-foreground shadow-xs'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <span>To Do</span>
          <span className="px-1.5 py-0.5 rounded-full bg-secondary text-[11px] font-mono">
            {todoAssignments.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('inprogress')}
          className={`h-11 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
            activeTab === 'inprogress'
              ? 'bg-card text-foreground shadow-xs'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <span>In Route</span>
          <span className="px-1.5 py-0.5 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 text-[11px] font-mono">
            {inProgressAssignments.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('completed')}
          className={`h-11 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
            activeTab === 'completed'
              ? 'bg-card text-foreground shadow-xs'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <span>Completed</span>
          <span className="px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 text-[11px] font-mono">
            {completedAssignments.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('blocked')}
          className={`h-11 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
            activeTab === 'blocked'
              ? 'bg-card text-foreground shadow-xs'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <span>Retry / Blocked</span>
          <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 text-[11px] font-mono">
            {retryBlockedAssignments.length}
          </span>
        </button>
      </div>

      {/* Stops Feed */}
      <div className="space-y-3">
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-32 rounded-xl bg-card border border-border animate-pulse" />
            ))}
          </div>
        ) : currentList.length === 0 ? (
          <EmptyState
            icon={<Truck className="w-8 h-8" />}
            title="No Stops in this Bucket"
            description="All scheduled pickups for this tab have been addressed."
          />
        ) : (
          currentList.map((asg) => {
            const isApproved = isApprovedStop(asg);
            const isRejected = isRejectedStop(asg);
            const isBlocked = isCancelledStop(asg);
            const isAwaitingVerification = !isApproved && asg.status === 'completed' && (asg.verification_status === 'pending' || !asg.verification_status);
            return (
              <Card
                key={asg.id}
                className={`overflow-hidden border-2 transition-all hover:shadow-md ${
                  isApproved
                    ? 'border-emerald-500/40 bg-emerald-50/15 dark:bg-emerald-950/15'
                    : isRejected
                    ? 'border-rose-400 bg-rose-50/20 dark:bg-rose-950/20'
                    : isBlocked
                    ? 'border-amber-400 bg-amber-50/20 dark:bg-amber-950/20'
                    : asg.status === 'in_progress'
                    ? 'border-blue-500/60'
                    : 'border-border'
                }`}
              >
                {/* Verified Alert Header if approved */}
                {isApproved && (
                  <div className="px-4 py-2 bg-emerald-600 text-white text-xs font-semibold flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" /> VERIFIED & RESOLVED BY OPERATIONS HEAD
                    </span>
                    <span className="text-[10px] uppercase font-mono tracking-wider">Completed</span>
                  </div>
                )}

                {/* Rejection Alert Header if remediating */}
                {isRejected && (
                  <div className="px-4 py-2 bg-rose-500 text-white text-xs font-semibold flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5" /> OPERATIONS HEAD REJECTED - RETRY REQUIRED
                    </span>
                    <span className="text-[10px] uppercase font-mono">Action Needed</span>
                  </div>
                )}

                {/* Blocker Alert Header if blocked */}
                {isBlocked && (
                  <div className="px-4 py-2 bg-amber-500 text-white text-xs font-semibold flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5" /> OPERATIONAL BLOCKER - RESUME AVAILABLE
                    </span>
                    <span className="text-[10px] uppercase font-mono">Retry Allowed</span>
                  </div>
                )}

                <div className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <img
                        src={asg.initial_photo_url || (asg as any).photo_url || asg.report?.photo_url || generateWastePhotoSvg(asg.category_name || 'General', asg.report_number || 'Stop', asg.status)}
                        alt="Stop thumbnail"
                        className="w-16 h-16 rounded-xl object-cover border border-border shrink-0"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).src = generateWastePhotoSvg(asg.category_name || 'General', asg.report_number || 'Stop', asg.status);
                        }}
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-foreground">
                            {asg.report_number}
                          </span>
                          {isApproved ? (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Verified & Resolved
                            </span>
                          ) : isRejected ? (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border border-rose-300">
                              Needs Rework
                            </span>
                          ) : isBlocked ? (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300">
                              Work Incomplete
                            </span>
                          ) : isAwaitingVerification ? (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300">
                              Awaiting Audit
                            </span>
                          ) : (
                            <StatusBadge status={asg.status} size="sm" />
                          )}
                        </div>
                        <h3 className="text-base font-bold text-foreground mt-1">
                          {asg.address_description}
                        </h3>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                          <span className="flex items-center gap-1 font-medium">
                            <span
                              className="w-2.5 h-2.5 rounded-full"
                              style={{ backgroundColor: asg.category_color }}
                            />
                            {asg.category_name}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Rejection Feedback Quote */}
                  {isRejected && asg.rejection_reason && (
                    <div className="p-2.5 rounded-lg bg-rose-100/70 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs text-rose-900 dark:text-rose-200">
                      <strong>Operations Head Note:</strong> {asg.rejection_reason}
                    </div>
                  )}

                  {/* Approval Feedback Quote */}
                  {isApproved && (asg as any).approval_notes && (
                    <div className="p-2.5 rounded-lg bg-emerald-100/70 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-900 dark:text-emerald-200">
                      <strong>Operations Head Note:</strong> {(asg as any).approval_notes}
                    </div>
                  )}

                  {/* Action Bar (Large touch targets for on-field tapping) */}
                  <div className="pt-2 border-t border-border/60 flex items-center justify-between gap-2">
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${typeof asg.latitude === 'number' ? asg.latitude : 12.9716},${typeof asg.longitude === 'number' ? asg.longitude : 77.5946}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 py-2 px-2"
                    >
                      <Navigation className="w-3.5 h-3.5 text-blue-600" /> Navigate
                    </a>

                    <Link to={`/driver/assignments/${asg.id}`}>
                      <Button 
                        size="default" 
                        className={`min-h-[44px] gap-2 font-bold px-4 ${
                          isApproved
                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                            : isRejected 
                            ? 'bg-rose-600 hover:bg-rose-700 text-white' 
                            : isBlocked
                            ? 'bg-amber-600 hover:bg-amber-700 text-white'
                            : ''
                        }`}
                      >
                        {isApproved ? (
                          <>
                            <CheckCircle2 className="w-4 h-4" /> View Resolved Proof
                          </>
                        ) : isRejected ? (
                          <>
                            <RotateCcw className="w-4 h-4" /> Submit Retry Proof
                          </>
                        ) : isBlocked ? (
                          <>
                            <RotateCcw className="w-4 h-4" /> Resume & Retry
                          </>
                        ) : asg.status === 'assigned' ? (
                          <>
                            Start Stop <ArrowRight className="w-4 h-4" />
                          </>
                        ) : asg.status === 'in_progress' ? (
                          <>
                            Submit Proof <ArrowRight className="w-4 h-4" />
                          </>
                        ) : isAwaitingVerification ? (
                          <>
                            Awaiting Audit <Clock className="w-4 h-4" />
                          </>
                        ) : (
                          <>
                            View Stop Proof <ArrowRight className="w-4 h-4" />
                          </>
                        )}
                      </Button>
                    </Link>
                  </div>
                </div>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
};

