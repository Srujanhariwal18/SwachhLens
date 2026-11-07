import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { 
  getAdminWorkers, 
  getWards, 
  assignWardToSupervisor, 
  removeWardFromSupervisor, 
  getSupervisorAudit 
} from '@/lib/api';
import { ConfirmDialog } from '@/shared/components/ConfirmDialog';
import { Dialog } from '@/shared/ui/Dialog';
import { Button } from '@/shared/ui/Button';
import { Select } from '@/shared/ui/Select';
import { Input } from '@/shared/ui/Input';
import { Card } from '@/shared/ui/Card';
import { formatDate } from '@/lib/utils';
import { Worker, Ward, SupervisorWardAssignment } from '@/types';
import { Map, Plus, Trash2, History, ShieldAlert, CheckCircle2 } from 'lucide-react';

export const SupervisorWardManager: React.FC = () => {
  const queryClient = useQueryClient();

  // State
  const [selectedSupervisorId, setSelectedSupervisorId] = useState<string>('');
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [targetWardId, setTargetWardId] = useState<string>('');
  const [assignReason, setAssignReason] = useState<string>('Administrative zone coverage rebalancing');

  // Deletion confirm modal state
  const [deletingAssignment, setDeletingAssignment] = useState<{
    supervisorId: string;
    wardId: string;
    wardName: string;
  } | null>(null);

  const { data: workers = [] } = useQuery({ queryKey: ['workers'], queryFn: getAdminWorkers });
  const { data: wards = [] } = useQuery({ queryKey: ['wards'], queryFn: getWards });
  const { data: auditRecords = [] } = useQuery({
    queryKey: ['supervisor-audit'],
    queryFn: getSupervisorAudit,
  });

  const supervisors = workers.filter((w) => w.role === 'supervisor');

  // Set default supervisor
  React.useEffect(() => {
    if (supervisors.length > 0 && !selectedSupervisorId) {
      setSelectedSupervisorId(supervisors[0].id);
    }
  }, [supervisors, selectedSupervisorId]);

  const activeSupervisor = supervisors.find((s) => s.id === selectedSupervisorId);

  // Wards already assigned to selected supervisor
  const currentAssignedWardIds = activeSupervisor?.assigned_ward_ids || [];
  const assignedWards = wards.filter((w) => currentAssignedWardIds.includes(w.id));
  const availableWardsToAssign = wards.filter((w) => !currentAssignedWardIds.includes(w.id));

  // Set default ward to assign
  React.useEffect(() => {
    if (availableWardsToAssign.length > 0 && !targetWardId) {
      setTargetWardId(availableWardsToAssign[0].id);
    }
  }, [availableWardsToAssign, targetWardId]);

  // Mutations
  const addMutation = useMutation({
    mutationFn: () =>
      assignWardToSupervisor(selectedSupervisorId, targetWardId, assignReason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workers'] });
      queryClient.invalidateQueries({ queryKey: ['supervisor-audit'] });
      setShowAddModal(false);
    },
  });

  const removeMutation = useMutation({
    mutationFn: ({ supervisorId, wardId }: { supervisorId: string; wardId: string }) =>
      removeWardFromSupervisor(supervisorId, wardId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workers'] });
      queryClient.invalidateQueries({ queryKey: ['supervisor-audit'] });
      setDeletingAssignment(null);
    },
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Supervisor Ward Allocation Manager
        </h1>
        <p className="text-xs text-muted-foreground">
          Assign, modify, and audit spatial administrative ward partitions allocated to municipal supervisors.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Supervisor Selector */}
        <div className="space-y-4">
          <Card className="p-4">
            <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground block mb-2">
              Select Ward Supervisor
            </label>
            <div className="space-y-2">
              {supervisors.map((s) => {
                const isSelected = s.id === selectedSupervisorId;
                const wardCount = s.assigned_ward_ids?.length || 0;
                return (
                  <button
                    key={s.id}
                    onClick={() => {
                      setSelectedSupervisorId(s.id);
                      setTargetWardId('');
                    }}
                    className={`w-full p-3 rounded-xl border text-left transition-all flex items-center justify-between ${
                      isSelected
                        ? 'border-primary bg-primary/5 ring-2 ring-primary/20 shadow-xs'
                        : 'border-border bg-card hover:border-primary/40'
                    }`}
                  >
                    <div>
                      <div className="font-bold text-sm text-foreground">{s.full_name}</div>
                      <div className="text-xs text-muted-foreground">{s.email}</div>
                    </div>
                    <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-secondary text-foreground">
                      {wardCount} Wards
                    </span>
                  </button>
                );
              })}
            </div>
          </Card>
        </div>

        {/* Right Columns: Ward Allocation Matrix for Selected Supervisor */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-border">
              <div>
                <span className="text-xs font-mono uppercase font-bold text-primary">
                  Active Ward Governance
                </span>
                <h2 className="text-lg font-bold text-foreground mt-0.5">
                  Wards Partitioned to: {activeSupervisor?.full_name}
                </h2>
              </div>
              <Button
                size="sm"
                onClick={() => setShowAddModal(true)}
                disabled={availableWardsToAssign.length === 0}
                className="gap-1.5"
              >
                <Plus className="w-4 h-4" /> Allocate New Ward
              </Button>
            </div>

            {/* List of currently assigned wards */}
            <div className="mt-4 space-y-3">
              {assignedWards.length === 0 ? (
                <div className="p-8 text-center border-2 border-dashed border-border rounded-xl">
                  <ShieldAlert className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm font-semibold text-foreground">No Wards Allocated</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Click "Allocate New Ward" to grant this supervisor governance over a municipal boundary.
                  </p>
                </div>
              ) : (
                assignedWards.map((w) => (
                  <div
                    key={w.id}
                    className="p-4 rounded-xl border border-border bg-card/60 flex items-center justify-between gap-3 hover:border-primary/30 transition-colors"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold text-primary">
                          Ward {w.ward_number}
                        </span>
                        <span className="text-xs font-semibold text-muted-foreground">• {w.zone_name}</span>
                      </div>
                      <h4 className="text-base font-bold text-foreground mt-0.5">{w.name}</h4>
                      <p className="text-xs text-muted-foreground mt-0.5">{w.description}</p>
                    </div>

                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() =>
                        setDeletingAssignment({
                          supervisorId: selectedSupervisorId,
                          wardId: w.id,
                          wardName: w.name,
                        })
                      }
                      className="gap-1 text-xs"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Remove
                    </Button>
                  </div>
                ))
              )}
            </div>
          </Card>

          {/* Supervisor Assignment Audit Trail */}
          <Card className="p-5">
            <div className="flex items-center gap-2 pb-3 border-b border-border">
              <History className="w-4 h-4 text-primary" />
              <h3 className="font-bold text-sm text-foreground">
                Append-Only Assignment Audit History
              </h3>
            </div>
            <div className="mt-3 divide-y divide-border/60 max-h-60 overflow-y-auto">
              {(auditRecords as any[]).map((rec: any) => (
                <div key={rec.id} className="py-2.5 text-xs flex items-center justify-between">
                  <div>
                    <span className="font-bold text-foreground">{rec.supervisor_name}</span>
                    <span className="text-muted-foreground"> assigned to </span>
                    <strong className="text-primary">{rec.ward_name}</strong>
                    <p className="text-[11px] text-muted-foreground italic mt-0.5">
                      "{rec.reason || 'Routine municipal deployment'}"
                    </p>
                  </div>
                  <span className="text-muted-foreground font-mono text-[11px]">
                    {formatDate(rec.assigned_at)}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      {/* Allocate Ward Modal */}
      <Dialog
        open={showAddModal}
        onOpenChange={setShowAddModal}
        title="Allocate Ward to Supervisor"
        description={`Add a new administrative boundary to ${activeSupervisor?.full_name}.`}
      >
        <div className="space-y-4 pt-2">
          <div>
            <label className="text-xs font-semibold text-foreground mb-1 block">
              Select Unassigned Ward
            </label>
            <Select
              value={targetWardId}
              onChange={(e) => setTargetWardId(e.target.value)}
            >
              {availableWardsToAssign.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({w.zone_name})
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label className="text-xs font-semibold text-foreground mb-1 block">
              Administrative Justification Reason
            </label>
            <Input
              value={assignReason}
              onChange={(e) => setAssignReason(e.target.value)}
              placeholder="e.g. Zone rebalancing during commercial festival week"
              required
            />
          </div>

          <div className="flex gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowAddModal(false)}
              className="w-full"
            >
              Cancel
            </Button>
            <Button
              type="button"
              isLoading={addMutation.isPending}
              onClick={() => addMutation.mutate()}
              className="w-full font-bold"
            >
              Confirm Allocation
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Remove Confirmation Dialog */}
      <ConfirmDialog
        open={!!deletingAssignment}
        onOpenChange={(open) => !open && setDeletingAssignment(null)}
        title="Revoke Ward Governance"
        description={`Are you sure you want to remove ${deletingAssignment?.wardName} from this supervisor? They will lose access to verify reports in this ward.`}
        confirmLabel="Revoke Ward"
        variant="destructive"
        isLoading={removeMutation.isPending}
        onConfirm={() => {
          if (deletingAssignment) {
            removeMutation.mutate({
              supervisorId: deletingAssignment.supervisorId,
              wardId: deletingAssignment.wardId,
            });
          }
        }}
      />
    </div>
  );
};

