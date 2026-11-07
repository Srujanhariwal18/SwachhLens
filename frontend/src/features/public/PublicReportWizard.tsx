import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getWards, getCategories, submitPublicReport } from '@/lib/api';
import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Input';
import { Select } from '@/shared/ui/Select';
import { Textarea } from '@/shared/ui/Textarea';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/shared/ui/Card';
import { MapView } from '@/shared/components/MapView';
import { 
  Camera, 
  MapPin, 
  CheckCircle2, 
  ArrowRight, 
  ArrowLeft, 
  Upload, 
  Sparkles, 
  BellRing, 
  Copy, 
  ExternalLink,
  ShieldCheck,
  AlertTriangle,
  Loader2
} from 'lucide-react';

export const PublicReportWizard: React.FC = () => {
  const navigate = useNavigate();

  // Step state: 1 = Photo & Category, 2 = Location & Ward, 3 = Notification Contact & Review
  const [step, setStep] = useState<number>(1);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Form State
  const [photoUrl, setPhotoUrl] = useState<string>('');
  const [photoPreview, setPhotoPreview] = useState<string>('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [wardId, setWardId] = useState<string>('');
  const [coordinates, setCoordinates] = useState<{ lat: number; lng: number }>({
    lat: 12.9716, // Bengaluru Central
    lng: 77.5946,
  });
  const [addressDescription, setAddressDescription] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high' | 'urgent'>('medium');
  const [reporterName, setReporterName] = useState<string>('');
  const [reporterEmail, setReporterEmail] = useState<string>('');
  const [reporterPhone, setReporterPhone] = useState<string>('');

  // Success Modal State
  const [submittedTicket, setSubmittedTicket] = useState<{
    ticketNumber: string;
    trackingUrl: string;
    wardName?: string;
  } | null>(null);
  const [isCopied, setIsCopied] = useState<boolean>(false);

  // Queries
  const { data: wards = [] } = useQuery({ queryKey: ['wards'], queryFn: getWards });
  const { data: categories = [] } = useQuery({ queryKey: ['categories'], queryFn: getCategories });

  // Handle Photo selection/drag
  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        setPhotoPreview(result);
        setPhotoUrl(result);
      };
      reader.readAsDataURL(file);
    }
  };

  // Sample photo picker for instant testing
  const selectSamplePhoto = (categoryName: string) => {
    const svg = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400"><rect width="600" height="400" fill="%230f172a"/><circle cx="300" cy="200" r="120" fill="%23059669" opacity="0.2"/><text x="50%" y="45%" dominant-baseline="middle" text-anchor="middle" font-family="sans-serif" font-weight="bold" font-size="24" fill="%2334d399">CIVIC EVIDENCE PHOTO</text><text x="50%" y="55%" dominant-baseline="middle" text-anchor="middle" font-family="sans-serif" font-size="16" fill="%2394a3b8">${categoryName.toUpperCase()} WASTE OVERFLOW</text><text x="50%" y="65%" dominant-baseline="middle" text-anchor="middle" font-family="monospace" font-size="12" fill="%2364748b">GEOTAGGED: 12.9716 N, 77.5946 E</text></svg>`;
    setPhotoPreview(svg);
    setPhotoUrl(svg);
  };

  // Geolocation detector
  const detectLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setCoordinates({
            lat: Number(pos.coords.latitude.toFixed(6)),
            lng: Number(pos.coords.longitude.toFixed(6)),
          });
        },
        () => {
          setCoordinates({ lat: 12.9352, lng: 77.6245 });
        }
      );
    }
  };

  // Step 1 Validation
  const handleNextStep1 = () => {
    setErrorMessage(null);
    if (!categoryId) {
      setErrorMessage('Please select a waste category.');
      return;
    }
    if (!photoUrl) {
      // Auto-assign sample photo if user didn't upload
      const cat = categories.find((c) => c.id === categoryId);
      selectSamplePhoto(cat?.name || 'Municipal Waste');
    }
    setStep(2);
  };

  // Step 2 Validation
  const handleNextStep2 = () => {
    setErrorMessage(null);
    if (!wardId) {
      setErrorMessage('Please select the municipal ward where the waste is located.');
      return;
    }
    if (!addressDescription.trim()) {
      setErrorMessage('Please provide a landmark or street address description.');
      return;
    }
    setStep(3);
  };

  // Final Submission
  const handleSubmitReport = async () => {
    setErrorMessage(null);
    if (!description.trim()) {
      setErrorMessage('Please provide a brief description of the waste issue.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await submitPublicReport({
        ward_id: wardId,
        category_id: categoryId || undefined,
        latitude: coordinates.lat,
        longitude: coordinates.lng,
        address_description: addressDescription.trim(),
        description: description.trim(),
        photo_url: photoUrl || undefined,
        priority,
        reporter_name: reporterName.trim() || undefined,
        reporter_email: reporterEmail.trim() || undefined,
        reporter_phone: reporterPhone.trim() || undefined,
      });

      const selectedWard = wards.find((w) => w.id === wardId);
      setSubmittedTicket({
        ticketNumber: response.ticket_number,
        trackingUrl: response.tracking_url,
        wardName: selectedWard?.name,
      });
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to submit complaint. Please check the fields and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const copyTicket = () => {
    if (submittedTicket?.ticketNumber) {
      navigator.clipboard.writeText(submittedTicket.ticketNumber);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    }
  };

  return (
    <div className="max-w-3xl mx-auto py-6 space-y-8">
      {/* Header Banner */}
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs font-semibold">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Public Civic Reporting • Zero Login Required</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
          Report Municipal Waste Issue
        </h1>
        <p className="text-sm text-muted-foreground max-w-lg mx-auto">
          Submit geotagged photographic evidence. Your complaint will be directly triaged by Head of Operations and dispatched to a field driver.
        </p>
      </div>

      {/* Stepper Progress Bar */}
      <div className="flex items-center justify-between max-w-md mx-auto px-4">
        {[
          { num: 1, label: 'Photo & Category' },
          { num: 2, label: 'Location' },
          { num: 3, label: 'Alerts & Submit' },
        ].map((s) => (
          <div key={s.num} className="flex flex-col items-center">
            <div
              className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs transition-all ${
                step === s.num
                  ? 'bg-emerald-600 text-white ring-4 ring-emerald-500/20 shadow-md'
                  : step > s.num
                  ? 'bg-emerald-700 text-white'
                  : 'bg-secondary text-muted-foreground'
              }`}
            >
              {step > s.num ? <CheckCircle2 className="w-5 h-5" /> : s.num}
            </div>
            <span
              className={`text-[11px] mt-1 font-medium ${
                step === s.num ? 'text-foreground font-bold' : 'text-muted-foreground'
              }`}
            >
              {s.label}
            </span>
          </div>
        ))}
      </div>

      {/* Error Callout */}
      {errorMessage && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 dark:bg-rose-950/40 dark:border-rose-900 text-rose-900 dark:text-rose-200 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* STEP 1: PHOTO & CATEGORY */}
      {step === 1 && (
        <Card className="p-6 space-y-6">
          <div>
            <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
              <Camera className="w-5 h-5 text-emerald-600" />
              1. Photographic Evidence & Waste Classification
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Upload a clear photo of the waste overflow or select a sample photo.
            </p>
          </div>

          {/* Photo Dropzone */}
          <div className="space-y-3">
            <label className="text-xs font-semibold text-foreground">Incident Photo</label>
            <div className="border-2 border-dashed border-border hover:border-emerald-500/60 transition-colors rounded-2xl p-6 text-center bg-card/50">
              {photoPreview ? (
                <div className="space-y-3">
                  <img
                    src={photoPreview}
                    alt="Uploaded waste evidence"
                    className="max-h-56 mx-auto rounded-xl object-cover shadow-sm border border-border"
                  />
                  <div className="flex justify-center gap-2">
                    <label className="cursor-pointer">
                      <Button variant="outline" size="sm" type="button" className="text-xs">
                        Change Photo
                      </Button>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
              ) : (
                <label className="cursor-pointer block space-y-2">
                  <div className="w-12 h-12 rounded-full bg-emerald-500/10 text-emerald-600 flex items-center justify-center mx-auto">
                    <Upload className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-sm font-semibold text-foreground">Click to upload photo</span>
                    <span className="text-xs text-muted-foreground block">or drag and drop camera image</span>
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            {/* Quick Sample Selector */}
            {!photoPreview && (
              <div className="pt-1 flex flex-wrap items-center gap-2 text-xs">
                <span className="text-muted-foreground text-[11px]">Or use sample photo:</span>
                {['Organic Waste', 'Construction Debris', 'Mixed Waste'].map((samp) => (
                  <button
                    key={samp}
                    type="button"
                    onClick={() => selectSamplePhoto(samp)}
                    className="text-[11px] px-2.5 py-1 rounded-lg border border-border bg-secondary hover:bg-emerald-500/10 hover:text-emerald-700 transition-colors"
                  >
                    + {samp}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Category Selector */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-foreground">Waste Category</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {categories.map((cat) => {
                const isSelected = categoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryId(cat.id)}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      isSelected
                        ? 'border-emerald-600 bg-emerald-500/10 ring-2 ring-emerald-500/20'
                        : 'border-border bg-card hover:bg-secondary/40'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: cat.color_code || '#10b981' }}
                      />
                      <span className="font-semibold text-xs text-foreground truncate">
                        {cat.name}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <Button
              type="button"
              onClick={handleNextStep1}
              className="bg-emerald-700 hover:bg-emerald-800 text-white font-bold gap-2"
            >
              Next: Location & Ward <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </Card>
      )}

      {/* STEP 2: LOCATION & WARD */}
      {step === 2 && (
        <Card className="p-6 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
                <MapPin className="w-5 h-5 text-emerald-600" />
                2. Geotagged Location & Municipal Ward
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Pinpoint the incident on the Bengaluru map and select the administrative ward.
              </p>
            </div>
            <Button variant="outline" size="sm" type="button" onClick={detectLocation} className="text-xs gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-emerald-600" /> Detect My GPS
            </Button>
          </div>

          {/* Map Preview */}
          <div className="rounded-xl overflow-hidden border border-border">
            <MapView
              center={[coordinates.lat, coordinates.lng]}
              zoom={15}
              markers={[
                {
                  id: 'current-incident',
                  latitude: coordinates.lat,
                  longitude: coordinates.lng,
                  title: addressDescription || 'Selected Waste Incident Location',
                  color: '#059669',
                },
              ]}
              className="h-64 w-full"
            />
            <div className="p-2.5 bg-secondary/50 text-[11px] text-muted-foreground font-mono flex items-center justify-between">
              <span>GPS Coordinates: {coordinates.lat.toFixed(5)}° N, {coordinates.lng.toFixed(5)}° E</span>
              <span className="text-emerald-600 dark:text-emerald-400 font-sans font-medium">✓ Geotagged</span>
            </div>
          </div>

          {/* Ward Select */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">Municipal Ward</label>
            <Select value={wardId} onChange={(e) => setWardId(e.target.value)}>
              <option value="">-- Select Ward --</option>
              {wards.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} (Ward #{w.ward_number})
                </option>
              ))}
            </Select>
          </div>

          {/* Landmark Address */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">Street Address / Landmark</label>
            <Input
              value={addressDescription}
              onChange={(e) => setAddressDescription(e.target.value)}
              placeholder="e.g. Near 80ft Road Junction, opposite Metro Pillar 142"
            />
          </div>

          <div className="pt-2 flex items-center justify-between">
            <Button variant="outline" type="button" onClick={() => setStep(1)} className="gap-1.5 text-xs">
              <ArrowLeft className="w-4 h-4" /> Back
            </Button>
            <Button
              type="button"
              onClick={handleNextStep2}
              className="bg-emerald-700 hover:bg-emerald-800 text-white font-bold gap-2"
            >
              Next: Alerts & Submit <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </Card>
      )}

      {/* STEP 3: NOTIFICATIONS, DESCRIPTION & SUBMISSION */}
      {step === 3 && (
        <Card className="p-6 space-y-6">
          <div>
            <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
              <BellRing className="w-5 h-5 text-emerald-600" />
              3. Stage Notifications & Final Review
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Enter optional contact details to receive notification updates at each completed stage.
            </p>
          </div>

          {/* Notification Callout */}
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-900 dark:text-emerald-200 text-xs space-y-1">
            <div className="font-bold flex items-center gap-1.5">
              <BellRing className="w-4 h-4 text-emerald-600" />
              Automated Stage Notifications
            </div>
            <p className="text-emerald-800/90 dark:text-emerald-300">
              You do not need to register. You will receive notification updates as your ticket moves from <strong>Submitted → Verified by Admin → Driver Dispatched → Cleaned with Proof → Resolved</strong>.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">Your Name (Optional)</label>
              <Input
                value={reporterName}
                onChange={(e) => setReporterName(e.target.value)}
                placeholder="e.g. Ramesh Kumar"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">Email for Notifications (Optional)</label>
              <Input
                type="email"
                value={reporterEmail}
                onChange={(e) => setReporterEmail(e.target.value)}
                placeholder="e.g. citizen@example.com"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">Phone Number (Optional)</label>
            <Input
              type="tel"
              value={reporterPhone}
              onChange={(e) => setReporterPhone(e.target.value)}
              placeholder="e.g. +91 98765 43210"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">Detailed Description</label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the waste pile severity, odor, bin overflow status, or any obstruction..."
              rows={3}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">Urgency Level</label>
            <Select value={priority} onChange={(e) => setPriority(e.target.value as any)}>
              <option value="low">Low - Routine Clearance</option>
              <option value="medium">Medium - Standard (24h Target)</option>
              <option value="high">High - Roadway Blocked / Severe Overflow</option>
              <option value="urgent">Urgent - Bio-hazard / Critical Hazard</option>
            </Select>
          </div>

          <div className="pt-2 flex items-center justify-between">
            <Button variant="outline" type="button" onClick={() => setStep(2)} className="gap-1.5 text-xs">
              <ArrowLeft className="w-4 h-4" /> Back
            </Button>
            <Button
              type="button"
              disabled={isSubmitting}
              onClick={handleSubmitReport}
              className="bg-emerald-700 hover:bg-emerald-800 text-white font-bold gap-2 text-sm shadow-md"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Submitting Incident...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" /> Submit Public Complaint
                </>
              )}
            </Button>
          </div>
        </Card>
      )}

      {/* SUCCESS MODAL / RECEIPT DIALOG */}
      {submittedTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-md animate-in fade-in duration-200">
          <Card className="max-w-md w-full p-6 text-center shadow-2xl border-emerald-500/30 space-y-5">
            <div className="w-14 h-14 rounded-full bg-emerald-500/20 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div className="space-y-1">
              <h3 className="text-2xl font-bold tracking-tight text-foreground">
                Complaint Registered!
              </h3>
              <p className="text-xs text-muted-foreground">
                Your geotagged report is now live in the municipal tracking system.
              </p>
            </div>

            {/* Ticket Card */}
            <div className="p-4 rounded-xl bg-secondary/80 border border-border text-left space-y-2">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Municipal Complaint Ticket #
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-lg font-bold text-emerald-700 dark:text-emerald-400">
                  {submittedTicket.ticketNumber}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={copyTicket}
                  className="h-8 text-xs gap-1"
                >
                  <Copy className="w-3.5 h-3.5" />
                  {isCopied ? 'Copied!' : 'Copy'}
                </Button>
              </div>
              <div className="text-xs text-muted-foreground pt-1 border-t border-border/60">
                Direct oversight: <strong>Head of Operations (Admin)</strong> • Ward: <strong>{submittedTicket.wardName || 'Assigned'}</strong>
              </div>
            </div>

            <div className="space-y-2">
              <Button
                onClick={() => navigate(`/track/${submittedTicket.ticketNumber}`)}
                className="w-full bg-emerald-700 hover:bg-emerald-800 text-white font-bold gap-2 text-sm shadow-md"
              >
                Track Live Progress & Notifications <ArrowRight className="w-4 h-4" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSubmittedTicket(null);
                  setStep(1);
                  setPhotoPreview('');
                  setPhotoUrl('');
                  setDescription('');
                  setAddressDescription('');
                }}
                className="w-full text-xs text-muted-foreground"
              >
                File Another Complaint
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};
