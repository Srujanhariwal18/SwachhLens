import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getWards, getCategories, createReport } from '@/lib/api';
import { useAuth } from '@/features/auth/AuthProvider';
import { LocationPicker } from '@/shared/components/LocationPicker';
import { ImageUploader } from '@/shared/components/ImageUploader';
import { Button } from '@/shared/ui/Button';
import { Card, CardHeader, CardTitle, CardContent } from '@/shared/ui/Card';
import { Input } from '@/shared/ui/Input';
import { Textarea } from '@/shared/ui/Textarea';
import { Select } from '@/shared/ui/Select';
import { Priority, WasteReport } from '@/types';
import { 
  CheckCircle2, 
  ArrowLeft, 
  ArrowRight, 
  MapPin, 
  Camera, 
  FileText, 
  ShieldCheck, 
  Sparkles,
  AlertCircle
} from 'lucide-react';

export const ReportWizard: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [step, setStep] = useState<number>(1);
  const totalSteps = 5;

  // Form State
  const [categoryId, setCategoryId] = useState<string>('');
  const [wardId, setWardId] = useState<string>('');
  const [coordinates, setCoordinates] = useState<{ lat: number; lng: number }>({
    lat: 12.9352,
    lng: 77.6245,
  });
  const [address, setAddress] = useState<string>('');
  const [photoUrl, setPhotoUrl] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [priority, setPriority] = useState<Priority>('medium');
  const [submittedReport, setSubmittedReport] = useState<WasteReport | null>(null);

  const { data: wards = [] } = useQuery({ queryKey: ['wards'], queryFn: getWards });
  const { data: categories = [] } = useQuery({ queryKey: ['categories'], queryFn: getCategories });

  // Set initial ward from user profile if available
  React.useEffect(() => {
    if (wards.length > 0 && !wardId) {
      const match = wards.find((w) => w.id === user?.ward_id) || wards[0];
      setWardId(match.id);
    }
  }, [wards, user?.ward_id, wardId]);

  // Set initial category
  React.useEffect(() => {
    if (categories.length > 0 && !categoryId) {
      setCategoryId(categories[0].id);
    }
  }, [categories, categoryId]);

  const selectedCategory = categories.find((c) => c.id === categoryId);
  const selectedWard = wards.find((w) => w.id === wardId);

  const submitMutation = useMutation({
    mutationFn: () =>
      createReport({
        ward_id: wardId,
        category_id: categoryId,
        latitude: coordinates.lat,
        longitude: coordinates.lng,
        address_description: address || 'Koramangala 80ft Road, Bengaluru',
        description: description || 'Waste overflow on street curb requiring clearance.',
        photo_url: photoUrl,
        priority,
        reporter_id: user?.id || 'anonymous-citizen',
        reporter_name: user?.name || 'Resident Citizen',
      }),
    onSuccess: (newReport) => {
      queryClient.invalidateQueries({ queryKey: ['my-reports'] });
      queryClient.invalidateQueries({ queryKey: ['reports'] });
      setSubmittedReport(newReport);
      setStep(6); // Success confirmation step
    },
  });

  const handleNext = () => {
    if (step === 1 && !categoryId) return;
    if (step === 2 && !wardId) return;
    if (step < totalSteps) setStep(step + 1);
  };

  const handleBack = () => {
    if (step > 1) setStep(step - 1);
  };

  // Step 6: Confirmation Screen
  if (step === 6 && submittedReport) {
    return (
      <div className="max-w-lg mx-auto py-8">
        <Card className="text-center p-8 border-emerald-500/40 shadow-lg">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400 mx-auto mb-4">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <span className="text-xs font-mono font-bold uppercase tracking-wider text-emerald-600">
            Ticket Logged Successfully
          </span>
          <h2 className="text-2xl font-bold text-foreground mt-1">Waste Report Submitted</h2>
          <p className="text-sm text-muted-foreground mt-2 max-w-sm mx-auto">
            Your report has entered the municipal triage queue. A ward supervisor will verify the incident shortly.
          </p>

          <div className="my-6 p-4 rounded-xl bg-secondary/60 border border-border text-left space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">Tracking Number:</span>
              <span className="font-mono font-bold text-foreground">{submittedReport.report_number}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">Assigned Ward:</span>
              <span className="font-semibold text-foreground">{submittedReport.ward_name}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">Category:</span>
              <span className="font-semibold text-foreground">{submittedReport.category_name}</span>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Link to={`/citizen/reports/${submittedReport.id}`}>
              <Button className="w-full">Track Live Progress Timeline</Button>
            </Link>
            <Button
              variant="outline"
              onClick={() => {
                setStep(1);
                setDescription('');
                setPhotoUrl('');
                setSubmittedReport(null);
              }}
            >
              Submit Another Report
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto py-4 space-y-6">
      {/* Wizard Header & Progress Bar */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Step {step} of {totalSteps}
          </span>
          <span className="text-xs font-mono font-bold text-primary">
            {Math.round((step / totalSteps) * 100)}% Completed
          </span>
        </div>
        <div className="h-2 w-full rounded-full bg-secondary overflow-hidden">
          <div
            className="h-full bg-primary transition-all duration-300"
            style={{ width: `${(step / totalSteps) * 100}%` }}
          />
        </div>
      </div>

      <Card>
        {/* Step 1: Select Waste Category */}
        {step === 1 && (
          <div>
            <CardHeader>
              <CardTitle>What type of waste are you reporting?</CardTitle>
              <p className="text-xs text-muted-foreground">
                Accurate categorization ensures the correct collection vehicle is dispatched.
              </p>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {categories.map((c) => {
                  const isSelected = categoryId === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCategoryId(c.id)}
                      className={`p-4 rounded-xl border text-left transition-all flex items-start gap-3 ${
                        isSelected
                          ? 'border-primary bg-primary/5 ring-2 ring-primary/20 shadow-xs'
                          : 'border-border bg-card hover:border-primary/40'
                      }`}
                    >
                      <div
                        className="w-4 h-4 rounded-full mt-1 shrink-0"
                        style={{ backgroundColor: c.color_code }}
                      />
                      <div>
                        <div className="text-sm font-bold text-foreground">{c.name}</div>
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                          {c.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </div>
        )}

        {/* Step 2: Ward & Location */}
        {step === 2 && (
          <div>
            <CardHeader>
              <CardTitle>Select Location & Ward</CardTitle>
              <p className="text-xs text-muted-foreground">
                Drop a pin on the map or use your device GPS.
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-foreground mb-1 block">
                  Municipal Ward Boundary
                </label>
                <Select
                  value={wardId}
                  onChange={(e) => setWardId(e.target.value)}
                >
                  {wards.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name} ({w.zone_name})
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground mb-1 block">
                  Geotagged Pin Location
                </label>
                <LocationPicker
                  initialLat={coordinates.lat}
                  initialLng={coordinates.lng}
                  onChange={setCoordinates}
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground mb-1 block">
                  Street Landmark / Address Description
                </label>
                <Input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="e.g. Opposite BDA Complex entrance, near Bus Stop"
                  required
                />
              </div>
            </CardContent>
          </div>
        )}

        {/* Step 3: Photographic Evidence */}
        {step === 3 && (
          <div>
            <CardHeader>
              <CardTitle>Photographic Evidence</CardTitle>
              <p className="text-xs text-muted-foreground">
                Photos are compressed automatically in your browser and used by supervisors for verification.
              </p>
            </CardHeader>
            <CardContent>
              <ImageUploader
                value={photoUrl}
                onChange={setPhotoUrl}
                category={selectedCategory?.code || 'GENERAL'}
                label="Capture or upload photo"
              />
            </CardContent>
          </div>
        )}

        {/* Step 4: Description & Priority */}
        {step === 4 && (
          <div>
            <CardHeader>
              <CardTitle>Incident Details & Priority</CardTitle>
              <p className="text-xs text-muted-foreground">
                Help sanitation teams prepare appropriate clearance equipment.
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-foreground mb-1 block">
                  Detailed Description
                </label>
                <Textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the severity, estimated volume, blockage of footpath, etc."
                  rows={4}
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground mb-1 block">
                  Severity Priority
                </label>
                <Select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as Priority)}
                >
                  <option value="low">Low (Minor litter / single container)</option>
                  <option value="medium">Medium (Standard bin overflow / roadside pile)</option>
                  <option value="high">High (Blocking pedestrian footpath / storm drain)</option>
                  <option value="urgent">Urgent (Hazardous / bio-waste / medical hazard)</option>
                </Select>
              </div>
            </CardContent>
          </div>
        )}

        {/* Step 5: Review & Submit */}
        {step === 5 && (
          <div>
            <CardHeader>
              <CardTitle>Review Your Waste Report</CardTitle>
              <p className="text-xs text-muted-foreground">
                Confirm your submission details before dispatching to the municipal registry.
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-secondary/40 border border-border">
                <div>
                  <span className="text-[11px] text-muted-foreground block">Category</span>
                  <span className="text-sm font-bold text-foreground flex items-center gap-1.5 mt-0.5">
                    <span
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: selectedCategory?.color_code }}
                    />
                    {selectedCategory?.name}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-muted-foreground block">Ward & Zone</span>
                  <span className="text-sm font-bold text-foreground mt-0.5 block truncate">
                    {selectedWard?.name}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-muted-foreground block">Coordinates</span>
                  <span className="text-xs font-mono font-medium text-foreground mt-0.5 block">
                    {coordinates.lat.toFixed(5)}, {coordinates.lng.toFixed(5)}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-muted-foreground block">Priority Level</span>
                  <span className="text-xs font-bold uppercase tracking-wider text-primary mt-0.5 block">
                    {priority}
                  </span>
                </div>
              </div>

              <div>
                <span className="text-[11px] text-muted-foreground block mb-1">Landmark</span>
                <p className="text-sm font-medium text-foreground p-3 rounded-lg bg-card border border-border">
                  {address || 'Koramangala 80ft Road, Bengaluru'}
                </p>
              </div>

              {photoUrl && (
                <div>
                  <span className="text-[11px] text-muted-foreground block mb-1">Attached Photo</span>
                  <img
                    src={photoUrl}
                    alt="Review attachment"
                    className="w-full h-40 object-cover rounded-xl border border-border"
                  />
                </div>
              )}
            </CardContent>
          </div>
        )}

        {/* Wizard Controls Footer */}
        <div className="p-4 sm:p-6 border-t border-border flex items-center justify-between gap-3 bg-secondary/20">
          {step > 1 ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleBack}
              disabled={submitMutation.isPending}
              className="gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" /> Back
            </Button>
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => navigate('/citizen')}
            >
              Cancel
            </Button>
          )}

          {step < totalSteps ? (
            <Button
              type="button"
              size="sm"
              onClick={handleNext}
              className="gap-1.5 ml-auto"
            >
              Next Step <ArrowRight className="w-4 h-4" />
            </Button>
          ) : (
            <Button
              type="button"
              size="default"
              onClick={() => submitMutation.mutate()}
              isLoading={submitMutation.isPending}
              className="gap-2 ml-auto font-bold bg-primary"
            >
              <Sparkles className="w-4 h-4" /> Submit Report
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
};

