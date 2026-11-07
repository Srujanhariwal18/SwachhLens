import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getAdminWorkers, createAdminWorker, deleteAdminWorker, getWards } from '@/lib/api';
import { Card } from '@/shared/ui/Card';
import { Input } from '@/shared/ui/Input';
import { Select } from '@/shared/ui/Select';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { EmptyState } from '@/shared/components/EmptyState';
import { 
  Users, 
  Search, 
  Truck, 
  ShieldAlert, 
  Phone, 
  Mail, 
  CheckCircle2, 
  XCircle, 
  UserPlus, 
  Trash2, 
  AlertTriangle,
  Loader2
} from 'lucide-react';
import { Worker } from '@/types';

export const WorkersTable: React.FC = () => {
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Add Worker Modal State
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [newFullName, setNewFullName] = useState<string>('');
  const [newEmail, setNewEmail] = useState<string>('');
  const [newPhone, setNewPhone] = useState<string>('');
  const [newRole, setNewRole] = useState<'driver' | 'supervisor'>('driver');
  const [newWardId, setNewWardId] = useState<string>('');
  const [newVehicleReg, setNewVehicleReg] = useState<string>('');
  const [newVehicleType, setNewVehicleType] = useState<string>('compactor');
  const [addError, setAddError] = useState<string>('');

  // Delete Worker Confirmation State
  const [workerToDelete, setWorkerToDelete] = useState<Worker | null>(null);

  const { data: wards = [] } = useQuery({ queryKey: ['wards'], queryFn: getWards });

  const { data: workers = [], isLoading } = useQuery({
    queryKey: ['admin-workers-table'],
    queryFn: getAdminWorkers,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createAdminWorker({
        full_name: newFullName,
        email: newEmail,
        phone_number: newPhone || undefined,
        role: newRole,
        ward_id: newWardId || undefined,
        vehicle_registration: newVehicleReg || undefined,
        vehicle_type: newVehicleType,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-workers-table'] });
      queryClient.invalidateQueries({ queryKey: ['workers'] });
      setShowAddModal(false);
      resetAddForm();
    },
    onError: (err: any) => {
      setAddError(err.message || 'Failed to create worker. Please check inputs.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (workerId: string) => deleteAdminWorker(workerId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-workers-table'] });
      queryClient.invalidateQueries({ queryKey: ['workers'] });
      setWorkerToDelete(null);
    },
  });

  const resetAddForm = () => {
    setNewFullName('');
    setNewEmail('');
    setNewPhone('');
    setNewRole('driver');
    setNewWardId('');
    setNewVehicleReg('');
    setNewVehicleType('compactor');
    setAddError('');
  };

  const handleOpenAdd = () => {
    resetAddForm();
    if (wards.length > 0) {
      setNewWardId(wards[0].id);
    }
    setShowAddModal(true);
  };

  const filteredWorkers = workers.filter((w) => {
    if (roleFilter !== 'all' && w.role !== roleFilter) return false;
    if (statusFilter === 'active' && !w.is_active) return false;
    if (statusFilter === 'inactive' && w.is_active) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        (w.full_name && w.full_name.toLowerCase().includes(q)) ||
        (w.email && w.email.toLowerCase().includes(q)) ||
        (w.id && w.id.toLowerCase().includes(q)) ||
        (w.role && w.role.toLowerCase().includes(q)) ||
        (w.vehicle_registration && w.vehicle_registration.toLowerCase().includes(q)) ||
        (w.ward_name && w.ward_name.toLowerCase().includes(q))
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Municipal Field Workforce & Fleet Roster
          </h1>
          <p className="text-xs text-muted-foreground">
            Authoritative registry of active drivers, fleet vehicles, and supervisors from PostgreSQL. Admin can register new personnel or decommission active workers.
          </p>
        </div>
        <Button
          onClick={handleOpenAdd}
          className="gap-2 bg-emerald-700 hover:bg-emerald-800 font-bold self-start sm:self-center"
        >
          <UserPlus className="w-4 h-4" />
          Add Worker / Driver
        </Button>
      </div>

      {/* Search & Filter Toolbar */}
      <Card className="p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by worker name, email, or vehicle registration..."
              className="pl-9"
            />
          </div>
          <div className="flex gap-2">
            <Select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="w-36"
            >
              <option value="all">All Roles</option>
              <option value="driver">Drivers Only</option>
              <option value="supervisor">Supervisors Only</option>
            </Select>

            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-36"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active Only</option>
              <option value="inactive">Inactive</option>
            </Select>
          </div>
        </div>
      </Card>

      {/* Workers Table */}
      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 bg-secondary/50 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : filteredWorkers.length === 0 ? (
          <EmptyState
            icon={<Users className="w-8 h-8" />}
            title="No Workers Match Search"
            description="Try modifying your keyword search or role filter, or add a new worker."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-secondary/60 border-b border-border text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="py-3 px-4">Staff Member</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Vehicle / Ward Assignment</th>
                  <th className="py-3 px-4">Contact Info</th>
                  <th className="py-3 px-4 text-center">Completed Stops</th>
                  <th className="py-3 px-4 text-center">Account State</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredWorkers.map((w) => (
                  <tr key={w.id} className="hover:bg-secondary/30 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-foreground">{w.full_name}</div>
                      <div className="text-xs text-muted-foreground font-mono">{w.id.slice(0, 8)}...</div>
                    </td>

                    <td className="py-3.5 px-4">
                      {w.role === 'driver' ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-900 border border-blue-300 dark:bg-blue-950 dark:text-blue-300">
                          <Truck className="w-3 h-3" /> Driver
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-900 border border-purple-300 dark:bg-purple-950 dark:text-purple-300">
                          <ShieldAlert className="w-3 h-3" /> Supervisor
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4">
                      {w.vehicle_registration ? (
                        <div className="font-mono text-xs font-semibold text-foreground flex items-center gap-1">
                          <Truck className="w-3.5 h-3.5 text-primary" /> {w.vehicle_registration}
                        </div>
                      ) : null}
                      <div className="text-xs text-muted-foreground">
                        {w.ward_name || (w.assigned_ward_ids && w.assigned_ward_ids.length > 0 ? `${w.assigned_ward_ids.length} Wards Assigned` : 'City-wide')}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-xs">
                      <div className="flex items-center gap-1 text-muted-foreground">
                        <Mail className="w-3 h-3" /> {w.email}
                      </div>
                      {w.phone_number && (
                        <div className="flex items-center gap-1 text-muted-foreground mt-0.5 font-mono">
                          <Phone className="w-3 h-3" /> {w.phone_number}
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-center font-mono font-bold text-foreground">
                      {w.total_completed ?? 0}
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      {w.is_active ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-500">
                          <XCircle className="w-3.5 h-3.5" /> Decommissioned
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      {w.is_active ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setWorkerToDelete(w)}
                          className="h-8 text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Remove
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground italic">Inactive</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Add Worker Modal */}
      <Dialog
        open={showAddModal}
        onOpenChange={setShowAddModal}
        title="Add Field Worker / Driver"
        description="Register a new municipal staff member, assign their ward, and bind a collection vehicle."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="space-y-4 pt-2"
        >
          {addError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 dark:bg-rose-950/40 dark:border-rose-900 text-rose-800 dark:text-rose-200 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{addError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-foreground mb-1 block">
                Full Name *
              </label>
              <Input
                value={newFullName}
                onChange={(e) => setNewFullName(e.target.value)}
                placeholder="e.g. Suresh Gowda"
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground mb-1 block">
                Email Address *
              </label>
              <Input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="e.g. suresh.driver@bbmp.gov.in"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-foreground mb-1 block">
                Phone Number
              </label>
              <Input
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="e.g. +91 98450 12345"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground mb-1 block">
                Role *
              </label>
              <Select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as 'driver' | 'supervisor')}
              >
                <option value="driver">Driver (Field Collection)</option>
                <option value="supervisor">Supervisor (Ward Auditing)</option>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-foreground mb-1 block">
                Assigned Ward
              </label>
              <Select
                value={newWardId}
                onChange={(e) => setNewWardId(e.target.value)}
              >
                <option value="">No Ward (City-Wide Roster)</option>
                {wards.map((ward) => (
                  <option key={ward.id} value={ward.id}>
                    Ward {ward.ward_number} - {ward.name}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground mb-1 block">
                Vehicle Registration # (Optional)
              </label>
              <Input
                value={newVehicleReg}
                onChange={(e) => setNewVehicleReg(e.target.value)}
                placeholder="e.g. KA-01-E-2045"
              />
            </div>
          </div>

          {newVehicleReg.trim() && (
            <div>
              <label className="text-xs font-semibold text-foreground mb-1 block">
                Vehicle Type
              </label>
              <Select
                value={newVehicleType}
                onChange={(e) => setNewVehicleType(e.target.value)}
              >
                <option value="compactor">Hydraulic Compactor (3000 kg)</option>
                <option value="tipper">Auto Tipper (1500 kg)</option>
                <option value="flatbed">Heavy Flatbed (5000 kg)</option>
              </Select>
            </div>
          )}

          <div className="flex gap-3 pt-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowAddModal(false)}
              className="w-full"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={createMutation.isPending || !newFullName.trim() || !newEmail.trim()}
              className="w-full bg-emerald-700 hover:bg-emerald-800 font-bold"
            >
              {createMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> Adding Worker...
                </>
              ) : (
                'Add Staff Member'
              )}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Delete / Decommission Worker Confirmation Dialog */}
      <Dialog
        open={!!workerToDelete}
        onOpenChange={(open) => {
          if (!open) setWorkerToDelete(null);
        }}
        title="Decommission Field Worker"
        description="Are you sure you want to remove this staff member from active workforce?"
      >
        {workerToDelete && (
          <div className="space-y-4 pt-2">
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 dark:bg-amber-950/40 dark:border-amber-900 text-xs space-y-1.5">
              <div className="font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span>Account Deactivation Notice</span>
              </div>
              <p className="text-amber-800 dark:text-amber-300">
                Removing <strong>{workerToDelete.full_name}</strong> ({workerToDelete.email}) will set their account state to inactive and unassign any active collection vehicle ({workerToDelete.vehicle_registration || 'None'}).
              </p>
            </div>

            <div className="flex gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setWorkerToDelete(null)}
                className="w-full"
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                isLoading={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate(workerToDelete.id)}
                className="w-full font-bold"
              >
                Confirm Decommission
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
};
