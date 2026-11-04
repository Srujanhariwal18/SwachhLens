import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getWards, updateProfileApi } from '@/lib/api';
import { useAuth } from '@/features/auth/AuthProvider';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/shared/ui/Card';
import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Input';
import { Select } from '@/shared/ui/Select';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { User, MapPin, CheckCircle2, Save, Mail, Shield } from 'lucide-react';

export const CitizenProfile: React.FC = () => {
  const { user, refreshProfile } = useAuth();
  const queryClient = useQueryClient();

  const [name, setName] = useState<string>(user?.name || '');
  const [wardId, setWardId] = useState<string>(user?.ward_id || '');
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const { data: wards = [] } = useQuery({ queryKey: ['wards'], queryFn: getWards });

  React.useEffect(() => {
    if (user) {
      setName(user.name);
      setWardId(user.ward_id || '');
    }
  }, [user]);

  const updateMutation = useMutation({
    mutationFn: () =>
      updateProfileApi({
        name: name.trim(),
        ward_id: wardId || null,
      }),
    onSuccess: async () => {
      await refreshProfile();
      queryClient.invalidateQueries({ queryKey: ['my-reports'] });
      setSuccessMsg('Profile and residential ward updated successfully.');
      setTimeout(() => setSuccessMsg(null), 4000);
    },
  });

  const selectedWard = wards.find((w) => w.id === wardId);

  return (
    <div className="max-w-2xl mx-auto py-4 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Citizen Resident Profile
        </h1>
        <p className="text-xs text-muted-foreground">
          Manage your personal details and set your primary municipal residential ward boundary.
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg">Account Details</CardTitle>
            <StatusBadge status="verified" size="sm" />
          </div>
          <CardDescription>
            Your reports are linked to this profile for tracking and municipal notifications.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {successMsg && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 dark:bg-emerald-950/40 dark:border-emerald-900 text-emerald-900 dark:text-emerald-200 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="font-medium">{successMsg}</span>
            </div>
          )}

          <div>
            <label className="text-xs font-semibold text-foreground mb-1 block">
              Full Name
            </label>
            <Input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your full name"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-foreground mb-1 block">
              Registered Email (Read-Only)
            </label>
            <Input
              type="email"
              value={user?.email || ''}
              disabled
              className="bg-secondary/40 text-muted-foreground cursor-not-allowed"
            />
          </div>

          {/* Primary Ward Picker */}
          <div>
            <label className="text-xs font-semibold text-foreground mb-1 flex items-center justify-between">
              <span>Primary Residential Ward Boundary</span>
              {selectedWard && (
                <span className="text-[11px] font-mono text-primary font-bold">
                  {selectedWard.zone_name}
                </span>
              )}
            </label>
            <Select
              value={wardId}
              onChange={(e) => setWardId(e.target.value)}
            >
              <option value="">No specific ward selected</option>
              {wards.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({w.zone_name})
                </option>
              ))}
            </Select>
            <p className="text-[11px] text-muted-foreground mt-1.5">
              Setting your home ward autofills your ward choice when filing new waste reports.
            </p>
          </div>

          <div className="pt-2">
            <Button
              type="button"
              onClick={() => updateMutation.mutate()}
              isLoading={updateMutation.isPending}
              className="gap-2 font-bold"
            >
              <Save className="w-4 h-4" /> Save Profile Changes
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

