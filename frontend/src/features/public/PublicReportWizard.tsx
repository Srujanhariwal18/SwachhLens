import {LiveCamera} from '@/shared/LiveCamera';
import { PhotoAdvice } from '@/shared/PhotoAdvice';
import { mockMode } from '@/lib/mocks/mockMode';
import { apiClient } from '@/lib/api/client';
import { clerkEnabled } from '@/features/auth/clerkConfig';
import React,{ useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getCategories,submitPublicReport,FALLBACK_WASTE_CATEGORIES } from '@/lib/api';
import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Input';
import { Textarea } from '@/shared/ui/Textarea';
import { Card } from '@/shared/ui/Card';
import { MapView } from '@/shared/components/MapView';
import {
Camera,
MapPin,
CheckCircle2,
ArrowRight,
ArrowLeft,
Upload,
BellRing,
Copy,
Check,
ShieldCheck,
AlertTriangle,
Loader2,
Trash2,Navigation,
Compass
} from 'lucide-react';

export const PublicReportWizard: React.FC = () => {
  const navigate = useNavigate();

  // Step state: 1 = Photo & Category, 2 = Location & Landmark, 3 = Review & Submit
  const [step, setStep] = useState<number>(1);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Form State
  const [photoUrl, setPhotoUrl] = useState<string>('');
  const [photoPreview, setPhotoPreview] = useState<string>('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [coordinates, setCoordinates] = useState<{ lat: number; lng: number }>({
    lat: 12.9716, // Bengaluru Central
    lng: 77.5946,
  });
  const [addressDescription, setAddressDescription] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high' | 'urgent'>('medium');

  // Success Modal State
  const [submittedTicket, setSubmittedTicket] = useState<{
    ticketNumber: string;
    trackingUrl: string;
  } | null>(null);
  const [isCopied, setIsCopied] = useState<boolean>(false);

  // Queries with reliable fallback data
  const { data: categories = [] } = useQuery({ queryKey: ['categories'], queryFn: getCategories });

  const availableCategories = categories && categories.length > 0 ? categories : FALLBACK_WASTE_CATEGORIES;

  // Keep the public JSON payload within the API limit and discard embedded metadata.
  async function preparePhoto(file: File) {
    if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size>10*1024*1024) {
      setErrorMessage('Choose a JPEG, PNG or WebP photo up to 10MB.');
      return;
    }
    try {
      const image=await createImageBitmap(file);
      try {
        const canvas=document.createElement('canvas');
        let scale=Math.min(1,1600/Math.max(image.width,image.height));
        for (let i=0;i<6;i++,scale*=.75) {
          canvas.width=Math.max(1,Math.round(image.width*scale));
          canvas.height=Math.max(1,Math.round(image.height*scale));
          const context=canvas.getContext('2d');
          if(!context)break;
          context.drawImage(image,0,0,canvas.width,canvas.height);
          const result=canvas.toDataURL('image/jpeg',.84);
          if(result.startsWith('data:image/jpeg;') && result.length<900000){
            setPhotoPreview(result);setPhotoUrl(result);setErrorMessage(null);
            return;
          }
        }
      } finally {image.close();}
    } catch { /* Show the same guidance for malformed or unsupported photos. */ }
    setErrorMessage('Could not prepare the photo. Choose another image.');
  }
  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file=e.target.files?.[0];
    if(file)void preparePhoto(file);
    e.target.value='';
  };

  // Sample photo picker for instant frictionless testing
  const selectSamplePhoto = (sampleName: string) => {
    const svg = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400"><rect width="600" height="400" fill="%230f172a"/><circle cx="300" cy="200" r="120" fill="%23059669" opacity="0.2"/><text x="50%" y="45%" dominant-baseline="middle" text-anchor="middle" font-family="sans-serif" font-weight="bold" font-size="24" fill="%2334d399">CIVIC EVIDENCE PHOTO</text><text x="50%" y="55%" dominant-baseline="middle" text-anchor="middle" font-family="sans-serif" font-size="16" fill="%2394a3b8">${sampleName.toUpperCase()} WASTE OVERFLOW</text><text x="50%" y="65%" dominant-baseline="middle" text-anchor="middle" font-family="monospace" font-size="12" fill="%2364748b">GEOTAGGED: 12.9716 N, 77.5946 E</text></svg>`;
    setPhotoPreview(svg);
    setPhotoUrl(svg);
    setErrorMessage(null);

    // Auto-select matching category to make demo flow smooth
    const codeMap: Record<string, string> = {
      'Organic Waste': 'ORGANIC',
      'Construction Debris': 'CONSTRUCTION',
      'Hazardous / Chemical': 'HAZARDOUS',
      'Mixed Litter': 'GENERAL',
    };
    const targetCode = codeMap[sampleName];
    if (targetCode) {
      const match = availableCategories.find(
        (c) => c.code.toUpperCase() === targetCode || c.name.toLowerCase().includes(sampleName.toLowerCase().split(' ')[0])
      );
      if (match) {
        setCategoryId(match.id);
      }
    }
  };

  // Geolocation detector
  const [locationNote,setLocationNote] = useState('');
  const [pinSet,setPinSet] = useState(false);
  const selectLocation = (position: {lat:number; lng:number}) => {
    setCoordinates(position);
    setPinSet(true);
    setErrorMessage(null);
    setLocationNote('Location confirmed. Add the address below and continue.');
  };
  const detectLocation = () => {
    if (!navigator.geolocation) {
      setLocationNote('GPS is unavailable. Tap the map or enter coordinates below.');
      return;
    }
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setPinSet(true);
          setLocationNote('GPS accuracy '+Math.ceil(pos.coords.accuracy)+' m.'+(pos.coords.accuracy>50?' Check the pin carefully.':''));
          setCoordinates({
            lat: Number(pos.coords.latitude.toFixed(6)),
            lng: Number(pos.coords.longitude.toFixed(6)),
          });
        },
        () => {
          setLocationNote('GPS unavailable. Move the pin manually.');
        }, {enableHighAccuracy:true,timeout:15000}
      );
    }
  };

  // Step 1 Validation
  const handleNextStep1 = () => {
    setErrorMessage(null);
    let currentCategoryId = categoryId;
    if (!currentCategoryId && availableCategories.length > 0) {
      // Auto-select first available category so citizen is never locked out
      currentCategoryId = availableCategories[0].id;
      setCategoryId(currentCategoryId);
    }
    if (!currentCategoryId) {
      setErrorMessage('Please select a waste category.');
      return;
    }
    if (!photoUrl) {
      const cat = availableCategories.find((c) => c.id === currentCategoryId);
      selectSamplePhoto(cat?.name || 'Municipal Waste');
    }
    setStep(2);
  };

  // Step 2 Validation
  const handleNextStep2 = () => {
    if (!pinSet && !mockMode) {
      setErrorMessage('Tap the map to place the pin, use GPS, or confirm the displayed pin below the map.');
      return;
    }
    setErrorMessage(null);

    if (!addressDescription.trim()) {
      setErrorMessage('Enter a street address or nearby landmark.');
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
        category_id: categoryId || undefined,
        latitude: coordinates.lat,
        longitude: coordinates.lng,
        address_description: addressDescription.trim(),
        description: description.trim(),
        photo_url: photoUrl || undefined,
        priority,
      });

      setSubmittedTicket({
        ticketNumber: response.ticket_number,
        trackingUrl: response.tracking_url,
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

  const nearbyBody = JSON.stringify({latitude:coordinates?.lat, longitude:coordinates?.lng, category_id:categoryId});
  const nearby = useQuery({
    queryKey:['nearby', nearbyBody], enabled:step === 3 && !mockMode, retry:false,
    queryFn:()=>apiClient<{id:string; report_number:string; distance_meters:number; status:string}[]>('/public/nearby',{method:'POST',body:nearbyBody})
  });
  const selectedCategory = availableCategories.find((c) => c.id === categoryId);

  const landmarkPresets = [
    'Near Koramangala 80ft Road Junction',
    'Opposite Indiranagar 100ft Road Metro Pillar',
    'Whitefield Main Road near ITPL Gate',
    'HSR Layout Sector 2 Main Market',
    'Malleshwaram 8th Cross Corner',
    'MG Road Metro Station North Exit'
  ];

  return (
    <div className="max-w-3xl mx-auto py-4 sm:py-6 space-y-8 animate-in fade-in duration-200">
      {/* Clean Header */}
      <div className="text-center space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-primary">
          Resident services
        </p>
        <h1 className="service-title">
          Report a waste issue
        </h1>
        <p className="text-sm text-muted-foreground max-w-lg mx-auto leading-relaxed">
          Upload a quick photo and pin the location. No account required.
        </p>
      </div>

      {/* Stepper Progress Bar with Connected Line */}
      <div className="max-w-md mx-auto px-4">
        <div className="relative flex items-center justify-between">
          <div className="absolute top-1/2 left-0 w-full -translate-y-1/2 h-0.5 bg-secondary -z-0" />
          <div
            className="absolute top-1/2 left-0 -translate-y-1/2 h-0.5 bg-emerald-600 transition-all duration-300 -z-0"
            style={{ width: step === 1 ? '0%' : step === 2 ? '50%' : '100%' }}
          />

          {[
            { num: 1, label: 'Photo & Category', icon: Camera },
            { num: 2, label: 'Location & Map', icon: MapPin },
            { num: 3, label: 'Review & Submit', icon: ShieldCheck },
          ].map((s) => {
            const Icon = s.icon;
            const isCompleted = step > s.num;
            const isCurrent = step === s.num;
            return (
              <div key={s.num} className="flex flex-col items-center bg-background px-2 relative z-10">
                <button
                  type="button"
                  onClick={() => {
                    if (s.num < step) setStep(s.num);
                  }}
                  disabled={s.num > step}
                  className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-xs transition-all duration-200 cursor-pointer ${
                    isCurrent
                      ? 'bg-emerald-600 text-white ring-4 ring-emerald-500/20 shadow-md scale-105'
                      : isCompleted
                      ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                      : 'bg-secondary text-muted-foreground cursor-not-allowed'
                  }`}
                  aria-current={isCurrent ? 'step' : undefined}
                  aria-label={`Step ${s.num}: ${s.label}`}
                >
                  {isCompleted ? <Check className="w-5 h-5 stroke-[2.5]" /> : <Icon className="w-4 h-4" />}
                </button>
                <span
                  className={`text-[11px] mt-1.5 font-medium text-center ${
                    isCurrent ? 'text-foreground font-bold' : 'text-muted-foreground'
                  }`}
                >
                  {s.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Error Callout */}
      {errorMessage && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 dark:bg-rose-950/40 dark:border-rose-900 text-rose-900 dark:text-rose-200 text-xs flex items-center gap-2.5 animate-in slide-in-from-top-1">
          <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
          <span className="font-medium">{errorMessage}</span>
        </div>
      )}

      {/* STEP 1: PHOTO & CATEGORY */}
      {step === 1 && (
        <Card className="p-6 sm:p-8 space-y-6 rounded-3xl border border-border/80 shadow-md">
          <div className="border-b border-border/60 pb-4">
            <h2 className="text-lg font-bold text-foreground flex items-center gap-2 font-display">
              <Camera className="w-5 h-5 text-emerald-600" />
              Photo and waste type
            </h2>
            <p className="text-xs text-muted-foreground mt-1">
              Add a clear photo and choose the waste type that best describes the issue.
            </p>
          </div>

          {/* Photo Dropzone */}
          <div className="space-y-3">
            <label className="text-xs font-semibold text-foreground flex items-center justify-between">
              <span>Photo of the waste *</span>
              <span className="text-[11px] font-normal text-muted-foreground">JPEG, PNG, WebP up to 10MB</span>
            </label>

            <div className="border-2 border-dashed border-border hover:border-emerald-500/70 transition-colors rounded-2xl p-6 text-center bg-card/60 relative group">
              {photoPreview ? (
                <div className="space-y-4">
                  <div className="relative inline-block max-w-full">
                    <img
                      src={photoPreview}
                      alt="Uploaded waste evidence"
                      className="max-h-60 mx-auto rounded-2xl object-cover shadow-md border border-border"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setPhotoPreview('');
                        setPhotoUrl('');
                      }}
                      className="absolute top-2 right-2 p-1.5 rounded-full bg-rose-600 text-white shadow-md hover:bg-rose-700 transition-colors cursor-pointer"
                      title="Remove photo"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex justify-center gap-2">
                    <label className="focus-within:ring-2 focus-within:ring-primary cursor-pointer">
                      <Button variant="outline" size="sm" type="button" onClick={()=>document.getElementById("replace-waste-photo")?.click()} className="text-xs rounded-xl">
                        Replace Photo
                      </Button>
                      <input id="replace-waste-photo"
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoUpload}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 py-4">
                <label htmlFor="waste-photo" className="cursor-pointer block space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center mx-auto group-hover:scale-105 group-hover:bg-emerald-500/20 transition-all">
                    <Upload className="w-7 h-7" />
                  </div>
                  <div className="space-y-1">
                    <span className="text-sm font-bold text-foreground block">
                      Add a photo
                    </span>
                  </div>
                  </label>
                  <div className="text-xs text-muted-foreground">
                    <LiveCamera inline onCapture={preparePhoto}/> or <label htmlFor="waste-photo" className="cursor-pointer hover:underline">choose one from your device</label>
                  </div>
                  <input id="waste-photo"
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="sr-only"
                  />
                </div>
              )}
            </div>

            {/* Quick Sample Selector */}
            {photoPreview && <PhotoAdvice key={photoPreview} source={photoPreview} labels={[...availableCategories.map(c=>c.name),'No visible waste']} />}
            {mockMode && !photoPreview && (
              <div className="pt-2 flex flex-wrap items-center gap-2 text-xs">
                <span className="text-muted-foreground text-[11px] font-medium">Quick Test Photos:</span>
                {['Organic Waste', 'Construction Debris', 'Hazardous / Chemical', 'Mixed Litter'].map((samp) => (
                  <button
                    key={samp}
                    type="button"
                    onClick={() => selectSamplePhoto(samp)}
                    className="text-[11px] px-2.5 py-1 rounded-xl border border-border bg-secondary/80 hover:bg-emerald-500/15 hover:border-emerald-500/50 hover:text-emerald-700 dark:hover:text-emerald-300 transition-all cursor-pointer font-medium"
                  >
                    + {samp}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Category Selector Grid */}
          <div className={`space-y-3 p-4 rounded-2xl transition-all ${
            errorMessage?.toLowerCase().includes('category')
              ? 'ring-2 ring-rose-500/80 bg-rose-500/10 dark:bg-rose-950/30'
              : 'bg-transparent'
          }`}>
            <label className="text-xs font-semibold text-foreground flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <span>Select Waste Category *</span>
                {errorMessage?.toLowerCase().includes('category') && (
                  <span className="text-[11px] text-rose-600 dark:text-rose-400 font-bold animate-pulse">
                    (Selection Required)
                  </span>
                )}
              </span>
              {selectedCategory && (
                <span className="text-xs text-emerald-600 dark:text-emerald-400 font-mono font-bold">
                  SLA: {selectedCategory.sla_hours || 4}h Target Clearance
                </span>
              )}
            </label>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {availableCategories.map((cat) => {
                const isSelected = categoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    aria-pressed={isSelected}
                    type="button"
                    onClick={() => {
                      setCategoryId(cat.id);
                      if (errorMessage?.toLowerCase().includes('category')) {
                        setErrorMessage(null);
                      }
                    }}
                    className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer relative ${
                      isSelected
                        ? 'border-emerald-600 bg-emerald-500/10 ring-2 ring-emerald-500/25 shadow-xs'
                        : 'border-border/80 bg-card hover:bg-secondary/60 hover:border-border'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span
                        className="w-3.5 h-3.5 rounded-full ring-2 ring-background shrink-0 shadow-xs"
                        style={{ backgroundColor: cat.color_code || '#10b981' }}
                      />
                      <span className="font-mono text-[10px] text-muted-foreground uppercase font-bold">
                        {cat.code}
                      </span>
                    </div>
                    <div className="font-bold text-xs sm:text-sm text-foreground truncate">
                      {cat.name}
                    </div>
                    {cat.name_kn && (
                      <div className="text-[10px] text-muted-foreground truncate">
                        {cat.name_kn}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {errorMessage && <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">{errorMessage}</p>}
          {/* Action Row */}
          <div className="pt-4 border-t border-border/60 flex justify-end">
            <Button
              type="button"
              onClick={handleNextStep1}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-2 text-sm px-6 py-2.5 rounded-xl shadow-md shadow-emerald-600/20"
            >
              Next: Location & Landmark <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </Card>
      )}

      {/* STEP 2: LOCATION & MAP */}
      {step === 2 && (
        <Card className="p-6 sm:p-8 space-y-6 rounded-3xl border border-border/80 shadow-md">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/60 pb-4">
            <div>
              <h2 className="text-lg font-bold text-foreground flex items-center gap-2 font-display">
                <MapPin className="w-5 h-5 text-emerald-600" />
                Where is the waste?
              </h2>
              <p className="text-xs text-muted-foreground mt-1">
                Pinpoint the incident on the Bengaluru map and provide the landmark street address.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              type="button"
              onClick={detectLocation}
              className="text-xs gap-1.5 rounded-xl border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10 cursor-pointer self-start sm:self-auto"
            >
              <Navigation className="w-3.5 h-3.5 text-emerald-600" /> Detect My GPS
            </Button>
          </div>

          <p role="status" className="text-sm">Tap anywhere on the map to place the pin, drag it to adjust, or use GPS. {locationNote}</p>
          <div className="rounded-2xl overflow-hidden border border-border shadow-xs">
            <MapView
              center={[coordinates.lat, coordinates.lng]}
              onLocationSelect={selectLocation}
              zoom={15}
              markers={[
                {
                  id: 'current-incident',
                  onMove: selectLocation,
                  latitude: coordinates.lat,
                  longitude: coordinates.lng,
                  title: addressDescription || 'Selected Waste Incident Location',
                  color: '#059669',
                },
              ]}
              className="h-64 sm:h-72 w-full"
            />
            <div className="p-3 bg-secondary/60 text-[11px] text-muted-foreground font-mono flex flex-wrap items-center justify-between gap-2 border-t border-border/60">
              <span className="flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-primary" />
                Pin {coordinates.lat.toFixed(5)}, {coordinates.lng.toFixed(5)}
              </span>
              <span className="text-emerald-600 dark:text-emerald-400 font-sans font-semibold inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> {pinSet ? 'Location confirmed' : 'Choose incident location'}
              </span>
            </div>
          </div>

          <div className="space-y-3">
            <Button type="button" variant="outline" onClick={() => selectLocation(coordinates)}>
              Use this pin as the incident location
            </Button>
            <p className="text-xs text-muted-foreground">The address describes the pin. Typing an address alone does not move it.</p>
            <details className="text-sm">
              <summary className="cursor-pointer font-medium">Enter coordinates manually</summary>
              <div className="grid grid-cols-2 gap-3 mt-3">
                {(['lat', 'lng'] as const).map(axis => <label key={axis} className="space-y-1">
                  <span>{axis === 'lat' ? 'Latitude' : 'Longitude'}</span>
                  <Input type="number" step="any" min={axis === 'lat' ? -90 : -180} max={axis === 'lat' ? 90 : 180}
                    value={coordinates[axis]} onChange={event => {
                      const value = event.target.valueAsNumber;
                      if (!Number.isFinite(value) || Math.abs(value) > (axis === 'lat' ? 90 : 180)) {
                        setPinSet(false);
                        setLocationNote('Enter valid coordinates, then confirm the pin.');
                        return;
                      }
                      selectLocation({...coordinates, [axis]:value});
                    }}/>
                </label>)}
              </div>
            </details>
          </div>

          {/* Landmark Address */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-foreground flex items-center justify-between">
              <span>Street Address / Landmark *</span>
              <span className="text-[11px] font-normal text-muted-foreground">Helps drivers navigate without ambiguity</span>
            </label>
            <Input
              value={addressDescription}
              onChange={(e) => setAddressDescription(e.target.value)}
              placeholder="e.g. Near 80ft Road Junction, opposite Metro Pillar 142"
              className="rounded-xl"
              required
            />

            {/* Quick Landmark Presets */}
            <div className="pt-2">
              <span className="text-[11px] text-muted-foreground block mb-1.5 font-medium">Common Bengaluru Locations:</span>
              <div className="flex flex-wrap gap-1.5">
                {landmarkPresets.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAddressDescription(preset)}
                    className="text-[11px] px-2.5 py-1 rounded-lg bg-secondary/80 hover:bg-emerald-500/15 hover:text-emerald-700 dark:hover:text-emerald-300 text-muted-foreground transition-all cursor-pointer border border-border/60"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {errorMessage && <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">{errorMessage}</p>}
          {/* Action Row */}
          <div className="pt-4 border-t border-border/60 flex items-center justify-between">
            <Button
              variant="outline"
              type="button"
              onClick={() => setStep(1)}
              className="gap-1.5 text-xs rounded-xl cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" /> Back to Photo
            </Button>
            <Button
              type="button"
              onClick={handleNextStep2}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-2 text-sm px-6 py-2.5 rounded-xl shadow-md shadow-emerald-600/20"
            >
              Next: Review & Submit <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </Card>
      )}

      {/* STEP 3: REVIEW & SUBMIT */}
      {step === 3 && !mockMode && <Card className="p-5 space-y-3 mb-4" aria-live="polite">
        <h2 className="font-bold">Nearby reports within 50 m</h2>
        <p className="text-sm">{nearby.isPending ? 'Checking nearby reports...' : nearby.isError ? 'Nearby search unavailable.' : nearby.data?.length ? 'Same issue? Join with a citizen account. Only your support is added. For a separate issue, continue below.' : 'No matching active reports.'}</p>
         {!!nearby.data?.length && clerkEnabled && <a className="underline text-sm" target="_blank" rel="noreferrer" href="/citizen/sign-in">Citizen sign-in</a>}
        {nearby.data?.map(row => <div key={row.id} className="flex flex-wrap gap-3 items-center text-sm">
          <a className="underline" target="_blank" rel="noreferrer" href={'/track/'+row.report_number}>{row.report_number}</a>
          {row.distance_meters} m / {row.status.replace('_',' ')}
          <Button onClick={async () => {
            try {
              await apiClient('/reports/'+row.id+'/support',{method:'POST',body:nearbyBody});
              navigate('/track/'+row.report_number);
            } catch(error) { setErrorMessage((error as Error).message); }
          }}>Join report</Button>
        </div>)}
      </Card>}
      {step === 3 && (
        <Card className="p-6 sm:p-8 space-y-6 rounded-3xl border border-border/80 shadow-md">
          <div className="border-b border-border/60 pb-4">
            <h2 className="text-lg font-bold text-foreground flex items-center gap-2 font-display">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
              Review your report
            </h2>
            <p className="text-xs text-muted-foreground mt-1">
              100% private & anonymous. No registration, phone number, or personal identity required.
            </p>
          </div>

          {/* Reassurance Callout */}
          <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-950 dark:text-emerald-200 text-xs space-y-1.5 shadow-xs">
            <div className="font-bold flex items-center gap-2 text-emerald-800 dark:text-emerald-300">
              <BellRing className="w-4 h-4 text-emerald-600" />
              <span>In-App Live Progress & Stage Notifications</span>
            </div>
            <p className="text-emerald-800/90 dark:text-emerald-300/90 leading-relaxed text-[11px]">
              No personal email or phone number is stored. You can check live progress, driver dispatch, and cleanup proof photos anytime inside this app using your unique <strong>Complaint Ticket ID</strong>.
            </p>
          </div>

          {/* Review Summary Bento Card */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-secondary/50 border border-border/70 text-xs">
            <div>
              <span className="text-[10px] uppercase font-mono text-muted-foreground block font-bold">Category</span>
              <span className="font-bold text-foreground text-sm flex items-center gap-1.5 mt-0.5">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: selectedCategory?.color_code || '#10b981' }}
                />
                {selectedCategory?.name || 'Municipal Waste'}
              </span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-mono text-muted-foreground block font-bold">Location</span>
              <span className="font-bold text-foreground text-sm truncate block mt-0.5">
                {addressDescription}
              </span>
            </div>
          </div>

          {/* Description */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-foreground">Detailed Description *</label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the waste pile severity, odor, bin overflow status, or any obstruction..."
              className="rounded-xl text-xs"
              rows={3}
              required
            />
          </div>

          {/* Priority Radios */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-foreground block">Urgency Level</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { val: 'low', label: 'Low', desc: 'Routine' },
                { val: 'medium', label: 'Medium', desc: '24h Target' },
                { val: 'high', label: 'High', desc: 'Road Blocked' },
                { val: 'urgent', label: 'Urgent', desc: 'Hazardous' },
              ].map((p) => (
                <button
                  key={p.val}
                  type="button"
                  onClick={() => setPriority(p.val as any)}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    priority === p.val
                      ? 'border-emerald-600 bg-emerald-500/10 ring-2 ring-emerald-500/20'
                      : 'border-border/70 bg-card hover:bg-secondary/50'
                  }`}
                >
                  <div className="font-bold text-xs text-foreground capitalize">{p.label}</div>
                  <div className="text-[10px] text-muted-foreground">{p.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {errorMessage && <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">{errorMessage}</p>}
          {/* Action Row */}
          <div className="pt-4 border-t border-border/60 flex items-center justify-between">
            <Button
              variant="outline"
              type="button"
              onClick={() => setStep(2)}
              className="gap-1.5 text-xs rounded-xl cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" /> Back to Location
            </Button>
            <Button
              type="button"
              disabled={isSubmitting}
              onClick={handleSubmitReport}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-2 text-sm px-6 py-2.5 rounded-xl shadow-md shadow-emerald-600/20 cursor-pointer"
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
          <Card className="max-w-md w-full p-6 sm:p-8 text-center shadow-2xl border-emerald-500/40 rounded-3xl space-y-5 animate-in zoom-in-95 duration-200">
            <div className="w-16 h-16 rounded-3xl bg-emerald-500/20 text-emerald-600 flex items-center justify-center mx-auto shadow-inner">
              <CheckCircle2 className="w-9 h-9" />
            </div>

            <div className="space-y-1">
              <h3 className="text-2xl font-extrabold tracking-tight text-foreground font-display">
                Complaint Registered!
              </h3>
              <p className="text-xs text-muted-foreground">
                Your geotagged report is now live in the citywide dispatch stream.
              </p>
            </div>

            {/* Ticket Card with Perforation styling */}
            <div className="p-4 rounded-2xl bg-secondary/80 border border-border text-left space-y-2.5 shadow-xs">
              <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Municipal Complaint Ticket #
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xl font-black text-emerald-700 dark:text-emerald-400 tracking-tight">
                  {submittedTicket.ticketNumber}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={copyTicket}
                  className="h-8 text-xs gap-1.5 rounded-xl cursor-pointer"
                >
                  {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {isCopied ? 'Copied!' : 'Copy'}
                </Button>
              </div>
              <div className="text-xs text-muted-foreground pt-2 border-t border-border/60 flex items-center justify-between">
                <span>Oversight: <strong>Operations Desk</strong></span>
                <span className="font-mono text-emerald-600 font-bold">Priority Triage</span>
              </div>
            </div>

            <div className="space-y-2.5 pt-2">
              <Button
                onClick={() => navigate(`/track/${submittedTicket.ticketNumber}`)}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-2 text-sm py-2.5 rounded-xl shadow-md shadow-emerald-600/20 cursor-pointer"
              >
                Track Live Progress & Notifications <ArrowRight className="w-4 h-4" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSubmittedTicket(null);setPinSet(false);setLocationNote('');
                  setStep(1);
                  setPhotoPreview('');
                  setPhotoUrl('');
                  setDescription('');
                  setAddressDescription('');
                }}
                className="w-full text-xs text-muted-foreground hover:text-foreground cursor-pointer"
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

