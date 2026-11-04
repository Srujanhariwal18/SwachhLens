import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getDriverAssignment, startAssignment, completeAssignment } from '@/lib/api';
import { useAuth } from '@/features/auth/AuthProvider';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { MapView } from '@/shared/components/MapView';
import { ImageUploader } from '@/shared/components/ImageUploader';
import { Dialog } from '@/shared/ui/Dialog';
import { Button } from '@/shared/ui/Button';
import { Card, CardHeader, CardTitle, CardContent } from '@/shared/ui/Card';
import { Input } from '@/shared/ui/Input';
import { Textarea } from '@/shared/ui/Textarea';
import { 
  ArrowLeft, 
  MapPin, 
  Truck, 
  Navigation, 
  CheckCircle2, 
  Camera, 
  AlertTriangle, 
  Scale, 
  FileText 
} from 'lucide-react';
import { generateProofPhotoSvg } from '@/lib/placeholders';

export const AssignmentDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [showProofModal, setShowProofModal] = useState<boolean>(false);
  const [proofPhoto, setProofPhoto] = useState<string>('');
  const [weightKg, setWeightKg] = useState<string>('240');
  const [proofNotes, setProofNotes] = useState<string>('Perimeter swept clean and bins disinfected.');

  const { data: asg, isLoading, error } = useQuery({
    queryKey: ['driver-assignment', id, user?.id],
    queryFn: () => getDriverAssignment(id!, user?.id),
    enabled: !!id,
  });

  const startMutation = useMutation({
    mutationFn: () => startAssignment(asg!.id, user?.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['driver-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['driver-assignment', id] });
    },
  });

  const completeMutation = useMutation({
    mutationFn: () =>
      completeAssignment(asg!.id, user?.id || '0ebceab7-63da-40d1-a3ee-d72e3b7c07d3', {
        after_photo_url: proofPhoto || generateProofPhotoSvg(asg!.report_number, proofNotes),
        collected_weight_kg: Number(weightKg) || 150,
        notes: proofNotes,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['driver-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['driver-assignment', id] });
      setShowProofModal(false);
    },
  });

  if (isLoading) {
    return (
      <div className="max-w-2xl mx-auto py-8 space-y-4">
        <div className="h-8 w-40 bg-card border border-border rounded-lg animate-pulse" />
        <div className="h-80 bg-card border border-border rounded-2xl animate-pulse" />
      </div>
    );
  }

  if (error || !asg) {
    return (
      <div className="max-w-md mx-auto py-16 text-center">
        <AlertTriangle className="w-12 h-12 text-rose-500 mx-auto mb-3" />
        <h2 className="text-xl font-bold text-foreground">Stop Not Found</h2>
        <p className="text-sm text-muted-foreground mt-1 mb-6">
          This assignment does not exist or you do not have permission to view it.
        </p>
        <Button onClick={() => navigate('/driver')}>Back to Route</Button>
      </div>
    );
  }

  const mapMarker = [
    {
      id: asg.id,
      latitude: asg.latitude,
      longitude: asg.longitude,
      title: asg.address_description,
      category: asg.category_name,
      color: asg.category_color,
      status: asg.status,
    },
  ];

  return (
    <div className="max-w-2xl mx-auto py-2 space-y-5">
      {/* Top Bar Navigation */}
      <div className="flex items-center justify-between">
        <Button
          variant="outline"
          size="sm"
          onClick={() => navigate('/driver')}
          className="gap-1.5"
        >
          <ArrowLeft className="w-4 h-4" /> Route Feed
        </Button>
        <StatusBadge status={asg.status} size="lg" />
      </div>

      {/* Rejection Alert Header if remediating */}
      {asg.rejection_reason && (
        <div className="p-4 rounded-2xl bg-rose-50 border-2 border-rose-400 dark:bg-rose-950/40 dark:border-rose-800 text-rose-900 dark:text-rose-200 shadow-sm">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-6 h-6 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-base font-bold">REMEDIATION REQUIRED: Supervisor Rejected Previous Proof</h3>
              <p className="text-xs font-semibold mt-1 text-rose-800 dark:text-rose-300">
                Reason given: "{asg.rejection_reason}"
              </p>
              <p className="text-xs text-rose-700 dark:text-rose-400 mt-2">
                Please re-clean the perimeter curb and submit a new, clear proof photograph.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Stop Address Card */}
      <Card className="p-5 space-y-3">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs font-bold text-muted-foreground">
            Ticket: {asg.report_number}
          </span>
          <span className="text-xs font-medium text-muted-foreground">{asg.ward_name}</span>
        </div>
        <h1 className="text-xl font-extrabold text-foreground tracking-tight">
          {asg.address_description}
        </h1>
        <div className="flex items-center gap-2">
          <span
            className="w-3 h-3 rounded-full"
            style={{ backgroundColor: asg.category_color }}
          />
          <span className="text-sm font-semibold text-foreground">{asg.category_name}</span>
        </div>

        {/* Google Maps External Navigation Button (Crucial for drivers on road) */}
        <div className="pt-2">
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${asg.latitude},${asg.longitude}`}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full"
          >
            <Button
              variant="outline"
              size="lg"
              className="w-full border-blue-400 text-blue-700 hover:bg-blue-50 dark:hover:bg-blue-950/30 gap-2 font-bold"
            >
              <Navigation className="w-5 h-5 text-blue-600" />
              Open in Google Maps Turn-by-Turn
            </Button>
          </a>
        </div>
      </Card>

      {/* Map View */}
      <MapView
        center={[asg.latitude, asg.longitude]}
        zoom={16}
        markers={mapMarker}
        className="h-60 w-full rounded-2xl shadow-sm"
      />

      {/* Reported Citizen Photo */}
      <Card className="overflow-hidden">
        <div className="p-3 bg-secondary/50 border-b border-border text-xs font-semibold flex items-center justify-between">
          <span>Original Waste Photo (Citizen Submission)</span>
          <span className="font-mono text-muted-foreground text-[10px]">Reference</span>
        </div>
        <img
          src={asg.initial_photo_url}
          alt="Initial waste report"
          className="w-full h-56 object-cover"
        />
        {asg.notes && (
          <div className="p-3 text-xs text-muted-foreground">
            <strong>Notes:</strong> {asg.notes}
          </div>
        )}
      </Card>

      {/* Completed Stop State Display */}
      {asg.status === 'completed' && (
        <Card className="p-5 border-emerald-500/40 bg-emerald-50/20 dark:bg-emerald-950/20 text-center">
          <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto mb-2" />
          <h3 className="text-lg font-bold text-foreground">Collection Proof Uploaded</h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
            Your cleanup proof and recorded weight have been submitted to the ward supervisor queue for audit and approval.
          </p>
        </Card>
      )}

      {/* Primary Action Button (Fixed on mobile / large touch target) */}
      <div className="sticky bottom-16 lg:bottom-4 z-30 pt-2 bg-background/80 backdrop-blur-xs">
        {asg.status === 'assigned' && (
          <Button
            size="lg"
            className="w-full h-14 text-base font-bold shadow-lg gap-2 bg-blue-600 hover:bg-blue-700"
            onClick={() => startMutation.mutate()}
            isLoading={startMutation.isPending}
          >
            <Truck className="w-5 h-5" /> Start Collection Stop
          </Button>
        )}

        {asg.status === 'in_progress' && (
          <Button
            size="lg"
            className="w-full h-14 text-base font-bold shadow-lg gap-2 bg-emerald-600 hover:bg-emerald-700"
            onClick={() => setShowProofModal(true)}
          >
            <Camera className="w-5 h-5" /> Submit Collection Proof
          </Button>
        )}
      </div>

      {/* Submit Proof Modal */}
      <Dialog
        open={showProofModal}
        onOpenChange={setShowProofModal}
        title="Submit Collection Evidence"
        description="Upload photo proof of cleared site and record collected waste tonnage."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            completeMutation.mutate();
          }}
          className="space-y-4 pt-2"
        >
          <ImageUploader
            value={proofPhoto}
            onChange={setProofPhoto}
            label="After Cleanup Proof Photo"
          />

          <div>
            <label className="text-xs font-semibold text-foreground mb-1 flex items-center gap-1.5">
              <Scale className="w-3.5 h-3.5 text-primary" /> Collected Waste Weight (kg)
            </label>
            <Input
              type="number"
              min="1"
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
              placeholder="e.g. 240"
              required
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-foreground mb-1 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-primary" /> Driver Clearance Notes
            </label>
            <Textarea
              value={proofNotes}
              onChange={(e) => setProofNotes(e.target.value)}
              placeholder="Describe perimeter condition, disinfection applied, etc."
              rows={3}
            />
          </div>

          <div className="pt-2 flex gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowProofModal(false)}
              className="w-full"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              isLoading={completeMutation.isPending}
              className="w-full bg-emerald-600 hover:bg-emerald-700 font-bold"
            >
              Submit Proof
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
};

