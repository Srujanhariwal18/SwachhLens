import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useReports } from '../hooks/useReports';
import { StateChip } from '../components/StateChip';
import { AuditTrail } from '../components/AuditTrail';
import {
  MapPin,
  Camera,
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Upload,
  ExternalLink,
  Navigation,
  Loader2,
  Star,
  RotateCcw,
  X,
} from 'lucide-react';
import { ORDERED_STATES } from '../lib/constants';
import { InteractiveHoverButton } from '@/components/ui/interactive-hover-button';
import { GoogleMapsIcon } from '../components/GoogleMapsIcon';
import { LocationPickerMap } from '../components/LocationPickerMap';
import { DuplicateCheckResult, WasteReport } from '../lib/api';

export function CitizenReport() {
  const [searchParams] = useSearchParams();
  const targetedBinId = searchParams.get('binId');

  const {
    reports,
    wards,
    categories,
    createReport,
    submitFeedback,
    reopenReport,
    checkDuplicateReport,
    uploadFileToStorage,
  } = useReports();

  const [wardId, setWardId] = useState(wards[0]?.id || 'ward-01');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || 'cat-01');
  const [address, setAddress] = useState('Market Square, East Promenade');
  const [description, setDescription] = useState(
    targetedBinId
      ? `Overflowing curb receptacle BIN-0${targetedBinId} requiring immediate municipal collection.`
      : ''
  );
  const [photoUrl, setPhotoUrl] = useState('https://images.unsplash.com/photo-1530587191325-3db32d826c18?auto=format&fit=crop&w=600&q=80');
  const [latitude, setLatitude] = useState(12.9716);
  const [longitude, setLongitude] = useState(77.5946);
  const [submitting, setSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [expandedReportId, setExpandedReportId] = useState<string | null>(null);

  // Duplicate check result
  const [duplicateResult, setDuplicateResult] = useState<DuplicateCheckResult | null>(null);

  // Feedback & Reopen Modals
  const [feedbackReport, setFeedbackReport] = useState<WasteReport | null>(null);
  const [feedbackRating, setFeedbackRating] = useState<number>(5);
  const [feedbackComments, setFeedbackComments] = useState<string>('');
  const [submittingFeedback, setSubmittingFeedback] = useState<boolean>(false);

  const [reopenReportTarget, setReopenReportTarget] = useState<WasteReport | null>(null);
  const [reopenReason, setReopenReason] = useState<string>('');
  const [submittingReopen, setSubmittingReopen] = useState<boolean>(false);

  // Device Geolocation & Reverse Geocoding States
  const [locating, setLocating] = useState(false);
  const [locationStatus, setLocationStatus] = useState<string | null>(null);
  const [locationAccuracy, setLocationAccuracy] = useState<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState<boolean>(false);

  // Debounced duplicate detection
  useEffect(() => {
    const timer = setTimeout(async () => {
      if (latitude && longitude) {
        try {
          const res = await checkDuplicateReport(latitude, longitude, categoryId, 60);
          setDuplicateResult(res?.is_duplicate ? res : null);
        } catch {
          setDuplicateResult(null);
        }
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [latitude, longitude, categoryId, checkDuplicateReport]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const url = await uploadFileToStorage(file, 'reports');
      setPhotoUrl(url);
      setLocationStatus(`Photograph uploaded: ${file.name}`);
    } catch (err: any) {
      alert(err.message || 'Failed to upload photograph');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSubmitFeedback = async () => {
    if (!feedbackReport) return;
    setSubmittingFeedback(true);
    try {
      await submitFeedback(feedbackReport.id, feedbackRating, feedbackComments);
      setToastMessage('Feedback recorded. Thank you for rating the collection quality.');
      setTimeout(() => setToastMessage(null), 3800);
      setFeedbackReport(null);
    } catch (err: any) {
      alert(err.message || 'Failed to submit feedback');
    } finally {
      setSubmittingFeedback(false);
    }
  };

  const handleSubmitReopen = async () => {
    if (!reopenReportTarget) return;
    if (!reopenReason.trim()) {
      alert('Please specify the reason the complaint is being reopened.');
      return;
    }
    setSubmittingReopen(true);
    try {
      await reopenReport(reopenReportTarget.id, reopenReason);
      setToastMessage('Complaint reopened and escalated for supervisor inspection.');
      setTimeout(() => setToastMessage(null), 3800);
      setReopenReportTarget(null);
    } catch (err: any) {
      alert(err.message || 'Failed to reopen complaint');
    } finally {
      setSubmittingReopen(false);
    }
  };

  // If redirected with a specific binId from 3D board, ensure description reflects it
  useEffect(() => {
    if (targetedBinId && !description) {
      setDescription(`Overflowing curb receptacle BIN-0${targetedBinId} requiring immediate municipal collection.`);
    }
  }, [targetedBinId]);

  // Synchronize with database wards & categories when loaded
  useEffect(() => {
    if (wards.length > 0 && (!wardId || wardId === 'ward-01' || !wards.some((w) => w.id === wardId))) {
      setWardId(wards[0].id);
    }
  }, [wards, wardId]);

  useEffect(() => {
    if (categories.length > 0 && (!categoryId || categoryId === 'cat-01' || !categories.some((c) => c.id === categoryId))) {
      setCategoryId(categories[0].id);
    }
  }, [categories, categoryId]);

  // Request actual device location via GPS and reverse geocode to street address
  const handleDetectDeviceLocation = () => {
    if (!navigator.geolocation) {
      setLocationStatus('Geolocation is not supported by your browser.');
      return;
    }

    setLocating(true);
    setLocationStatus('Accessing device GPS sensor...');

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const acc = pos.coords.accuracy ? Math.round(pos.coords.accuracy) : null;

        setLatitude(lat);
        setLongitude(lng);
        setLocationAccuracy(acc);
        setLocationStatus('GPS locked! Resolving street address...');

        try {
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
            {
              headers: {
                Accept: 'application/json',
              },
            }
          );

          if (response.ok) {
            const data = await response.json();
            if (data && data.display_name) {
              setAddress(data.display_name);
              const roadName =
                data.address?.road ||
                data.address?.suburb ||
                data.address?.neighbourhood ||
                'Current street';
              setLocationStatus(`Device location acquired at ${roadName} (±${acc || 5}m)`);
            } else {
              setAddress(`GPS Location (${lat.toFixed(5)}, ${lng.toFixed(5)})`);
              setLocationStatus(`Device location locked (±${acc || 5}m)`);
            }
          } else {
            setAddress(`GPS Location (${lat.toFixed(5)}, ${lng.toFixed(5)})`);
            setLocationStatus(`Device coordinates locked (±${acc || 5}m)`);
          }
        } catch {
          setAddress(`GPS Location (${lat.toFixed(5)}, ${lng.toFixed(5)})`);
          setLocationStatus(`Device coordinates locked (±${acc || 5}m)`);
        } finally {
          setLocating(false);
        }
      },
      (err) => {
        setLocating(false);
        let errorMsg = 'Could not acquire device location.';
        if (err.code === err.PERMISSION_DENIED) {
          errorMsg = 'Location access denied. Please allow location permissions in your browser.';
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          errorMsg = 'Location unavailable from device. Please select a hotspot or enter street address.';
        } else if (err.code === err.TIMEOUT) {
          errorMsg = 'Location request timed out. Please try again or type street address.';
        }
        setLocationStatus(errorMsg);
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 0,
      }
    );
  };

  // Handle interactive map pin movement or click
  const handleMapLocationChange = async (newLat: number, newLng: number) => {
    setLatitude(newLat);
    setLongitude(newLng);
    setLocationAccuracy(null);
    setLocationStatus('Resolving street address for selected pin...');

    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${newLat}&lon=${newLng}&zoom=18&addressdetails=1`,
        { headers: { Accept: 'application/json' } }
      );
      if (res.ok) {
        const data = await res.json();
        if (data?.display_name) {
          setAddress(data.display_name);
          const roadName =
            data.address?.road ||
            data.address?.suburb ||
            data.address?.neighbourhood ||
            'Selected location';
          setLocationStatus(`Pin set at ${roadName}`);
        }
      }
    } catch {
      setAddress(`GPS Location (${newLat.toFixed(5)}, ${newLng.toFixed(5)})`);
      setLocationStatus('Pin location set');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) {
      alert('Please describe the waste accumulation or unserviced bin.');
      return;
    }

    setSubmitting(true);
    try {
      await createReport({
        ward_id: wardId || wards[0]?.id || 'ward-01',
        category_id: categoryId || categories[0]?.id || 'cat-01',
        latitude,
        longitude,
        address_description: address,
        description,
        photo_url: photoUrl,
      });
      setDescription('');
      setToastMessage('Report submitted. Dispatched to ward audit ledger.');
      setTimeout(() => setToastMessage(null), 4000);
    } catch (err: any) {
      alert(err.message || 'Failed to submit report. Please check your connection.');
    } finally {
      setSubmitting(false);
    }
  };

  // Mock map coordinates selector buttons
  const mapHotspots = [
    { name: 'North Market (Ward 1)', lat: 12.9716, lng: 77.5946, addr: 'North Market Lane, Gate 2', wId: 'ward-01' },
    { name: 'Central Transit Hub (Ward 2)', lat: 12.9688, lng: 77.5912, addr: 'Central Bus Terminal Platform C', wId: 'ward-02' },
    { name: 'South Harbor Pier (Ward 3)', lat: 12.965, lng: 77.588, addr: 'Fishermen Dock Pier 4', wId: 'ward-03' },
  ];

  return (
    <div className="relative z-10 min-h-screen py-8 px-4 sm:px-6 max-w-7xl mx-auto pointer-events-auto">
      {/* Toast feedback */}
      {toastMessage && (
        <div
          role="status"
          className="fixed top-20 right-5 z-50 p-4 rounded-card border border-line glass-panel text-ink shadow-lg flex items-center gap-2 text-sm"
        >
          <CheckCircle2 className="w-4 h-4 text-accent" />
          <span>{toastMessage}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Form: Citizen Report (6 cols) */}
        <div className="lg:col-span-6 space-y-6">
          <div className="space-y-1">
            <h1 className="font-headline font-bold text-2xl sm:text-3xl text-ink tracking-headline">
              Report an unserviced bin
            </h1>
            <p className="text-xs text-muted">
              Submit location and photo proof. Your submission is recorded with an immutable timestamp.
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="p-6 rounded-panel glass-panel space-y-4"
          >
            {/* Active Target Banner from 3D City Board */}
            {targetedBinId && (
              <div className="p-3 rounded-xl border border-accent/40 bg-accent/10 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 text-ink">
                  <AlertCircle className="w-4 h-4 text-accent shrink-0" />
                  <span>
                    Reporting flagged curb station <strong className="text-accent font-mono font-bold">BIN-0{targetedBinId}</strong>.
                  </span>
                </div>
                <span className="text-[10px] uppercase font-mono tracking-wider px-2 py-0.5 rounded-full bg-accent text-[#06140f] font-bold">
                  Targeted
                </span>
              </div>
            )}

            {/* Ward Selection */}
            <div>
              <label htmlFor="wardSelect" className="block text-xs font-semibold text-muted mb-1.5">
                Designated municipal ward
              </label>
              <select
                id="wardSelect"
                value={wardId}
                onChange={(e) => setWardId(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-line bg-bg text-ink text-sm focus:border-accent"
              >
                {wards.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({w.zone_name} Zone)
                  </option>
                ))}
              </select>
            </div>

            {/* Waste Category */}
            <div>
              <label htmlFor="catSelect" className="block text-xs font-semibold text-muted mb-1.5">
                Waste classification
              </label>
              <select
                id="catSelect"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-line bg-bg text-ink text-sm focus:border-accent"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} — {c.description}
                  </option>
                ))}
              </select>
            </div>

            {/* Location selector / Google Maps & Device Location Integration */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-muted">
                  Location & GPS coordinates
                </label>
                {/* Google Maps External Link */}
                <a
                  href={`https://www.google.com/maps?q=${latitude},${longitude}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-accent hover:underline"
                  title="Open current coordinates in Google Maps"
                >
                  <GoogleMapsIcon className="w-3.5 h-3.5" />
                  <span>Open in Google Maps</span>
                  <ExternalLink className="w-3 h-3 opacity-70" />
                </a>
              </div>

              <div className="p-4 rounded-xl border border-line bg-glass space-y-3">
                {/* Primary Action Button: Take Device Location with Google Maps Icon */}
                <button
                  type="button"
                  onClick={handleDetectDeviceLocation}
                  disabled={locating}
                  className="w-full py-2.5 px-4 rounded-full border border-line bg-bg hover:border-accent hover:bg-accent/10 text-ink font-semibold text-xs transition-all flex items-center justify-center gap-2.5 shadow-sm disabled:opacity-50"
                >
                  <GoogleMapsIcon className="w-4 h-4 shrink-0" />
                  <span>
                    {locating ? 'Acquiring device GPS & street address...' : 'Take device location & address'}
                  </span>
                  {locating ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-accent ml-1" />
                  ) : (
                    <Navigation className="w-3.5 h-3.5 text-accent ml-1" />
                  )}
                </button>

                {/* Status or confirmation toast banner */}
                {locationStatus && (
                  <div
                    className={`p-2.5 rounded-lg text-xs flex items-center gap-2 ${
                      locationStatus.includes('denied') ||
                      locationStatus.includes('unavailable') ||
                      locationStatus.includes('timed out')
                        ? 'border border-state-reported/30 bg-state-reported/10 text-state-reported'
                        : 'border border-accent/30 bg-accent/10 text-accent font-medium'
                    }`}
                  >
                    {locationStatus.includes('denied') || locationStatus.includes('unavailable') ? (
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span className="truncate">{locationStatus}</span>
                  </div>
                )}

                {/* Real-time Interactive Map with Google Maps pin & draggable location */}
                <LocationPickerMap
                  latitude={latitude}
                  longitude={longitude}
                  accuracy={locationAccuracy}
                  onLocationChange={handleMapLocationChange}
                  onLocateMe={handleDetectDeviceLocation}
                  isLocating={locating}
                />

                {/* Coordinates summary badge */}
                <div className="flex items-center justify-between text-xs font-mono text-muted bg-bg/60 p-2 rounded-lg border border-line">
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-accent shrink-0" />
                    <span>
                      {latitude.toFixed(5)}° N, {longitude.toFixed(5)}° E
                    </span>
                  </div>
                  {locationAccuracy && (
                    <span className="text-[10px] text-accent font-bold px-1.5 py-0.5 rounded bg-accent/10">
                      ±{locationAccuracy}m precision
                    </span>
                  )}
                </div>

                {/* Address Input (auto-populated by device geolocation reverse geocoding or editable) */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[11px] font-semibold text-muted">
                      Street address / Landmark description
                    </span>
                    <span className="text-[10px] text-muted">Auto-detected from GPS or editable</span>
                  </div>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="E.g. Market Square, East Promenade"
                    className="w-full p-2.5 rounded-lg border border-line bg-bg text-ink text-xs focus:border-accent"
                    required
                  />
                </div>

                {/* Quick Pick Hotspots */}
                <div className="pt-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-muted self-center mr-1">Municipal hotspots:</span>
                    {mapHotspots.map((h) => (
                      <button
                        key={h.name}
                        type="button"
                        onClick={() => {
                          setLatitude(h.lat);
                          setLongitude(h.lng);
                          setAddress(h.addr);
                          setWardId(h.wId);
                          setLocationStatus(`Selected hotspot: ${h.name}`);
                          setLocationAccuracy(null);
                        }}
                        className="text-[11px] px-2.5 py-1 rounded-full border border-line bg-glass hover:border-accent text-ink transition-colors flex items-center gap-1"
                      >
                        <GoogleMapsIcon className="w-3 h-3 opacity-80" />
                        <span>{h.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Description */}
            <div>
              <label htmlFor="descInput" className="block text-xs font-semibold text-muted mb-1.5">
                Report description
              </label>
              <textarea
                id="descInput"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="E.g. Receptacle overflowing near bus stop, lids jammed by excess refuse."
                className="w-full p-2.5 rounded-xl border border-line bg-bg text-ink text-sm focus:border-accent"
                required
              />
            </div>

            {/* Photo Attachment */}
            <div>
              <label className="block text-xs font-semibold text-muted mb-1.5">
                Initial bin photograph
              </label>
              <div className="flex items-center gap-3">
                <img
                  src={photoUrl}
                  alt="Bin preview"
                  className="w-20 h-20 rounded-xl object-cover border border-line"
                />
                <div className="space-y-1.5 text-xs">
                  <p className="text-muted">Evidence attached for supervisor verification.</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleFileUpload}
                    />
                    <button
                      type="button"
                      disabled={uploadingPhoto}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full btn-accent font-semibold text-xs transition-colors shadow-sm disabled:opacity-50"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>{uploadingPhoto ? 'Uploading image...' : 'Upload device photo'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next =
                          photoUrl.includes('photo-1530587191325')
                            ? 'https://images.unsplash.com/photo-1605600659908-0ef719419d41?auto=format&fit=crop&w=600&q=80'
                            : 'https://images.unsplash.com/photo-1530587191325-3db32d826c18?auto=format&fit=crop&w=600&q=80';
                        setPhotoUrl(next);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-line bg-glass text-ink hover:border-accent transition-colors"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Sample photo</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Potential Duplicate Warning (Non-blocking) */}
            {duplicateResult?.is_duplicate && (
              <div className="p-3.5 rounded-xl border border-state-assigned/40 bg-state-assigned/10 text-xs space-y-1">
                <div className="flex items-center gap-1.5 text-state-assigned font-semibold">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>Nearby report detected ({duplicateResult.count} active within 50m)</span>
                </div>
                <p className="text-muted leading-relaxed">
                  Active report <strong className="text-ink">{duplicateResult.nearby_reports[0]?.report_number}</strong> is located {Math.round(duplicateResult.nearby_reports[0]?.distance_meters || 15)}m away. If this accumulation is distinct, you may proceed.
                </p>
              </div>
            )}

            {/* Submit Button */}
            <InteractiveHoverButton
              type="submit"
              disabled={submitting}
              text={submitting ? 'Submitting report...' : 'Submit report'}
              className="w-full py-3.5 px-6 font-bold text-sm shadow-md disabled:opacity-50"
            />
          </form>
        </div>

        {/* Right Column: "My Reports" List with Stage Timeline (6 cols) */}
        <div className="lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-headline font-extrabold text-2xl text-ink tracking-headline">
              My reports & audit chain
            </h2>
            <span className="text-xs text-muted font-mono">{reports.length} total</span>
          </div>

          <div className="space-y-3">
            {reports.map((rep) => {
              const isExpanded = expandedReportId === rep.id;
              const isResolved = rep.ui_state === 'Verified' || rep.status === 'resolved';

              return (
                <div
                  key={rep.id}
                  className="p-5 rounded-2xl glass-card space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-ink">
                          {rep.report_number}
                        </span>
                        <StateChip state={rep.ui_state} size="sm" />
                      </div>
                      <h3 className="text-xs font-semibold text-ink">
                        {rep.address_description}
                      </h3>
                      <p className="text-xs text-muted line-clamp-2">
                        {rep.description}
                      </p>
                    </div>
                    {rep.photo_url && (
                      <img
                        src={rep.photo_url}
                        alt="Report evidence"
                        className="w-14 h-14 rounded-xl object-cover border border-line flex-shrink-0"
                      />
                    )}
                  </div>

                  {/* Stage Progress Timeline */}
                  <div className="pt-2 border-t border-line">
                    <div className="grid grid-cols-4 gap-1 text-[10px] text-center font-medium">
                      {ORDERED_STATES.map((stageName, idx) => {
                        const currentOrder = ORDERED_STATES.indexOf(rep.ui_state);
                        const isReached = idx <= currentOrder;
                        const isCurrent = rep.ui_state === stageName;

                        return (
                          <div key={stageName} className="space-y-1">
                            <div
                              className={`h-1.5 rounded-full transition-colors ${
                                isCurrent
                                  ? 'bg-accent'
                                  : isReached
                                  ? 'bg-state-proof'
                                  : 'bg-line'
                              }`}
                            />
                            <span className={isCurrent ? 'font-bold text-ink' : 'text-muted'}>
                              {stageName}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Citizen Feedback & Reopen Controls for Resolved Reports */}
                  {isResolved && (
                    <div className="pt-2.5 border-t border-line/60 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setFeedbackReport(rep);
                            setFeedbackRating(5);
                            setFeedbackComments('');
                          }}
                          className="px-3 py-1 rounded-full border border-line bg-glass text-[11px] font-semibold text-ink hover:border-accent transition-colors flex items-center gap-1 shadow-sm"
                        >
                          <Star className="w-3 h-3 text-state-proof fill-state-proof" />
                          <span>Rate Resolution</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setReopenReportTarget(rep);
                            setReopenReason('');
                          }}
                          className="px-3 py-1 rounded-full border border-line bg-glass text-[11px] font-semibold text-muted hover:text-state-reported hover:border-state-reported transition-colors flex items-center gap-1"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Reopen</span>
                        </button>
                      </div>
                      <span className="text-[10px] text-state-proof font-mono font-medium">
                        Verified Clean
                      </span>
                    </div>
                  )}

                  {/* Expand audit trail button */}
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-muted font-mono">
                      Ward: {rep.ward_name || rep.ward_id}
                    </span>
                    <button
                      type="button"
                      onClick={() => setExpandedReportId(isExpanded ? null : rep.id)}
                      className="text-xs text-accent font-medium hover:underline inline-flex items-center gap-1"
                    >
                      <span>{isExpanded ? 'Hide audit trail' : 'View audit trail'}</span>
                      <ChevronRight className={`w-3 h-3 transition-transform ${isExpanded ? 'rotate-90' : ''}`} />
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="pt-3 border-t border-line">
                      <AuditTrail entries={rep.audit_trail} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* FEEDBACK RATING MODAL */}
      {feedbackReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm pointer-events-auto">
          <div className="max-w-md w-full p-6 rounded-2xl glass-panel border border-accent/40 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-headline font-bold text-base text-ink flex items-center gap-2">
                <Star className="w-4 h-4 text-state-proof fill-state-proof" />
                <span>Rate Collection Quality</span>
              </h3>
              <button
                type="button"
                onClick={() => setFeedbackReport(null)}
                className="p-1 rounded-full text-muted hover:text-ink"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-muted">
              Report <strong className="text-ink font-mono">{feedbackReport.report_number}</strong> was serviced at {feedbackReport.address_description}.
            </p>

            <div>
              <label className="block text-xs font-semibold text-muted mb-2">
                Satisfaction Rating (1 to 5 Stars)
              </label>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setFeedbackRating(star)}
                    className="p-1 transition-transform hover:scale-110"
                  >
                    <Star
                      className={`w-6 h-6 ${
                        star <= feedbackRating
                          ? 'text-state-proof fill-state-proof'
                          : 'text-line'
                      }`}
                    />
                  </button>
                ))}
                <span className="text-xs font-mono font-bold text-ink ml-2">
                  {feedbackRating} / 5
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted mb-1.5">
                Comments & Observations (Optional)
              </label>
              <textarea
                rows={3}
                value={feedbackComments}
                onChange={(e) => setFeedbackComments(e.target.value)}
                placeholder="e.g. Clean pavement, prompt municipal response."
                className="w-full p-2.5 rounded-xl border border-line bg-bg text-xs text-ink focus:border-accent"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setFeedbackReport(null)}
                className="px-4 py-2 rounded-full border border-line text-xs text-muted hover:text-ink"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submittingFeedback}
                onClick={handleSubmitFeedback}
                className="px-5 py-2 rounded-full btn-accent font-semibold text-xs shadow-sm disabled:opacity-50"
              >
                {submittingFeedback ? 'Submitting...' : 'Submit Rating'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* REOPEN COMPLAINT MODAL */}
      {reopenReportTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm pointer-events-auto">
          <div className="max-w-md w-full p-6 rounded-2xl glass-panel border border-state-reported/40 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-headline font-bold text-base text-ink flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-state-reported" />
                <span>Reopen Unresolved Complaint</span>
              </h3>
              <button
                type="button"
                onClick={() => setReopenReportTarget(null)}
                className="p-1 rounded-full text-muted hover:text-ink"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-muted">
              Report <strong className="text-ink font-mono">{reopenReportTarget.report_number}</strong>. Reopening escalates this complaint directly to the supervisor audit queue with a 24-hour SLA deadline.
            </p>

            <div>
              <label className="block text-xs font-semibold text-muted mb-1.5">
                Reason for Reopening (Required)
              </label>
              <textarea
                rows={3}
                value={reopenReason}
                onChange={(e) => setReopenReason(e.target.value)}
                placeholder="e.g. Refuse accumulation left behind on curb; bin lid still blocked."
                className="w-full p-2.5 rounded-xl border border-line bg-bg text-xs text-ink focus:border-accent"
                required
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setReopenReportTarget(null)}
                className="px-4 py-2 rounded-full border border-line text-xs text-muted hover:text-ink"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submittingReopen || !reopenReason.trim()}
                onClick={handleSubmitReopen}
                className="px-5 py-2 rounded-full bg-state-reported text-white font-semibold text-xs shadow-sm disabled:opacity-50 hover:opacity-90"
              >
                {submittingReopen ? 'Escalating...' : 'Confirm Reopen'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
