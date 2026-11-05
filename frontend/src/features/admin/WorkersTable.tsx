import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getAdminWorkers } from '@/lib/api';
import { Card } from '@/shared/ui/Card';
import { Input } from '@/shared/ui/Input';
import { Select } from '@/shared/ui/Select';
import { EmptyState } from '@/shared/components/EmptyState';
import { Users, Search, Truck, ShieldAlert, Phone, Mail, CheckCircle2, XCircle } from 'lucide-react';

export const WorkersTable: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const { data: workers = [], isLoading } = useQuery({
    queryKey: ['admin-workers-table'],
    queryFn: getAdminWorkers,
  });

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
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Municipal Field Workforce Roster
        </h1>
        <p className="text-xs text-muted-foreground">
          Authoritative read-only registry of active drivers, vehicles, and ward supervisors from PostgreSQL.
        </p>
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

      {/* Read-Only Workers Table */}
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
            description="Try modifying your keyword search or role filter."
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
                  <th className="py-3 px-4 text-right">Account State</th>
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
                        <div className="font-mono text-xs font-semibold text-foreground">
                          {w.vehicle_registration}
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

                    <td className="py-3.5 px-4 text-right">
                      {w.is_active ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-500">
                          <XCircle className="w-3.5 h-3.5" /> Inactive
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
};
