import React, { useState, useEffect } from 'react';
import { useReports } from '../hooks/useReports';
import { useAuthRole } from '../hooks/useAuthRole';
import { StateChip } from '../components/StateChip';
import { WasteReport, api } from '../lib/api';
import { Truck, Camera, CheckCircle2, AlertTriangle, RefreshCw, MapPin, Upload } from 'lucide-react';
import { InteractiveHoverButton } from '@/components/ui/interactive-hover-button';

export function DriverDashboard() {
  const { reports, wards, uploadProof } = useReports();
  const { activeWardId, userName } = useAuthRole();

  // Filter strictly by driver's ward boundary
  const wardReports = reports.filter((r) => r.ward_id === activeWardId);
  const assignedStops = wardReports.filter((r) => r.ui_state === 'Assigned');
  const completedStops = wardReports.filter((r) => r.ui_state === 'Proof uploaded' || r.ui_state === 'Verified');
  const activeWard = wards.find((w) => w.id === activeWardId);
  const wardBoundaryLabel = activeWard ? activeWard.name : 'Ward 101 - Central Market';

  const [selectedReport, setSelectedReport] = useState<WasteReport | null>(assignedStops[0] || wardReports[0] || null);
  const [proofPhoto, setProofPhoto] = useState<string>('https://images.unsplash.com/photo-1532996122724-e3c354a0b15b?auto=format&fit=crop&w=600&q=80');
  const [proofNotes, setProofNotes] = useState<string>('Emptied 240L receptacle and swept perimeter pavement clean.');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [uploadingPhoto, setUploadingPhoto] = useState<boolean>(false);
  const [gpsBroadcasting, setGpsBroadcasting] = useState<boolean>(false);
  const [lastGpsUpdate, setLastGpsUpdate] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Auto-select stop when data arrives or changes
  useEffect(() => {
    if (assignedStops.length > 0) {
      if (!selectedReport || !assignedStops.some((s) => s.id === selectedReport.id)) {
        setSelectedReport(assignedStops[0]);
      } else {
        const match = assignedStops.find((s) => s.id === selectedReport.id);
        if (match) setSelectedReport(match);
      }
    } else if (wardReports.length > 0) {
      if (!selectedReport || !wardReports.some((s) => s.id === selectedReport.id)) {
        setSelectedReport(wardReports[0]);
      } else {
        const match = wardReports.find((s) => s.id === selectedReport.id);
        if (match) setSelectedReport(match);
      }
    } else {
      setSelectedReport(null);
    }
  }, [reports, activeWardId]);

  const sampleProofs = [
    'https://images.unsplash.com/photo-1532996122724-e3c354a0b15b?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1584438784894-089d6a62b8fa?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1503596476-1c12a8ba09a9?auto=format&fit=crop&w=600&q=80',
  ];

  const handleCycleSamplePhoto = () => {
    const currentIndex = sampleProofs.indexOf(proofPhoto);
    const nextIndex = (currentIndex + 1) % sampleProofs.length;
    setProofPhoto(sampleProofs[nextIndex]);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const uploadedUrl = await api.uploadFileToStorage(file, 'evidence');
      setProofPhoto(uploadedUrl);
      setToastMessage('Evidence photo uploaded successfully');
      setTimeout(() => setToastMessage(null), 3000);
    } catch (err: any) {
      alert(err.message || 'Failed to upload photo');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleBroadcastGps = async () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }
    setGpsBroadcasting(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude, longitude, speed, heading } = position.coords;
          const vehicles = await api.getVehiclesLocations();
          const targetVehicle = vehicles[0];
          if (targetVehicle) {
            await api.updateVehicleLocation(targetVehicle.id, {
              latitude,
              longitude,
              speed_kmh: speed ? Math.round(speed * 3.6) : undefined,
              heading: heading || undefined,
            });
            setLastGpsUpdate(`${latitude.toFixed(4)}, ${longitude.toFixed(4)}`);
            setToastMessage(`Live GPS broadcasted to vehicle ${targetVehicle.vehicle_number}`);
            setTimeout(() => setToastMessage(null), 4000);
          } else {
            setLastGpsUpdate(`${latitude.toFixed(4)}, ${longitude.toFixed(4)}`);
            setToastMessage('Current coordinates recorded');
            setTimeout(() => setToastMessage(null), 3000);
          }
        } catch (err: any) {
          console.error('Failed to broadcast GPS:', err);
          setToastMessage(`GPS broadcast error: ${err.message}`);
          setTimeout(() => setToastMessage(null), 4000);
        } finally {
          setGpsBroadcasting(false);
        }
      },
      (err) => {
        setGpsBroadcasting(false);
        alert(`Location permission denied or unavailable: ${err.message}`);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSubmitProof = async () => {
    if (!selectedReport) return;
    if (!proofPhoto) {
      alert('Mandatory photo missing. You cannot complete a stop without photographic proof of work.');
      return;
    }

    setSubmitting(true);
    try {
      await uploadProof(selectedReport.id, proofPhoto, proofNotes);
      // Consistent action feedback: "Submit proof" -> toast "Proof submitted"
      setToastMessage('Proof submitted. Sent to ward supervisor for verification.');
      setTimeout(() => setToastMessage(null), 4000);
      setSelectedReport(null);
    } catch (err: any) {
      alert(err.message || 'Failed to submit proof.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative z-10 min-h-screen py-8 px-4 sm:px-6 max-w-7xl mx-auto space-y-6">
      {/* Toast feedback */}
      {toastMessage && (
        <div
          role="status"
          className="fixed top-20 right-5 z-50 p-4 rounded-xl border border-state-proof/40 bg-panel text-ink shadow-lg flex items-center gap-2 text-sm"
        >
          <CheckCircle2 className="w-4 h-4 text-state-proof" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Ward Isolation Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl glass-panel">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-state-assigned/15 text-state-assigned">
            <Truck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-headline font-extrabold text-xl text-ink">
              Driver collection route
            </h1>
            <p className="text-xs text-muted">
              {userName} — Ward Boundary: <strong className="text-ink">{wardBoundaryLabel}</strong>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <button
            type="button"
            onClick={handleBroadcastGps}
            disabled={gpsBroadcasting}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-accent/40 bg-accent/10 text-accent font-semibold hover:bg-accent/20 transition-all disabled:opacity-50"
            title="Broadcast live GPS coordinates to central monitoring dispatch"
          >
            <MapPin className="w-3.5 h-3.5 animate-pulse" />
            <span>{gpsBroadcasting ? 'Broadcasting...' : lastGpsUpdate ? `GPS: ${lastGpsUpdate}` : 'Broadcast GPS'}</span>
          </button>
          <div className="p-2 px-3 rounded-full border border-line bg-glass text-center">
            <span className="block font-mono font-bold text-ink text-sm">{assignedStops.length}</span>
            <span className="text-[11px] text-muted">Pending stops</span>
          </div>
          <div className="p-2 px-3 rounded-full border border-line bg-glass text-center">
            <span className="block font-mono font-bold text-state-proof text-sm">{completedStops.length}</span>
            <span className="text-[11px] text-muted">Submitted today</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Assigned Stops List (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <h2 className="font-headline font-bold text-lg text-ink">
            Assigned stops in your ward
          </h2>

          {assignedStops.length === 0 ? (
            <div className="p-8 text-center rounded-panel border border-line glass-panel space-y-2">
              <CheckCircle2 className="w-8 h-8 text-state-proof mx-auto" />
              <h3 className="font-headline font-bold text-base text-ink">
                All assigned stops cleared
              </h3>
              <p className="text-xs text-muted">
                No outstanding collections in your ward route right now. Check back when supervisors assign new citizen reports.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {assignedStops.map((stop) => {
                const isSelected = selectedReport?.id === stop.id;

                return (
                  <div
                    key={stop.id}
                    onClick={() => setSelectedReport(stop)}
                    className={`p-4 rounded-card glass-card cursor-pointer border transition-all ${
                      isSelected
                        ? 'border-state-assigned shadow-md'
                        : 'border-line hover:border-state-assigned/60'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-mono text-xs font-bold text-ink">
                        {stop.report_number}
                      </span>
                      <StateChip state={stop.ui_state} size="sm" />
                    </div>
                    <div className="flex items-start gap-2 mb-2">
                      <MapPin className="w-3.5 h-3.5 text-accent mt-0.5 flex-shrink-0" />
                      <p className="text-xs font-semibold text-ink">
                        {stop.address_description}
                      </p>
                    </div>
                    <p className="text-xs text-muted line-clamp-2">
                      {stop.description}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Stop Detail & Photo Proof Upload (7 cols) */}
        <div className="lg:col-span-7">
          {selectedReport ? (
            <div className="p-6 rounded-panel glass-panel space-y-5">
              <div className="flex items-center justify-between border-b border-line pb-4">
                <div>
                  <span className="font-mono text-xs text-muted">Current stop</span>
                  <h3 className="font-headline font-bold text-xl text-ink">
                    {selectedReport.report_number}
                  </h3>
                </div>
                <StateChip state={selectedReport.ui_state} />
              </div>

              {/* Initial Citizen Photo vs Proof Requirement */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <span className="text-xs font-semibold text-muted">Initial citizen report photo</span>
                  <img
                    src={selectedReport.photo_url}
                    alt="Initial citizen report"
                    className="w-full h-44 object-cover rounded-xl border border-line"
                  />
                  <p className="text-[11px] text-muted italic">Before collection</p>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-ink flex items-center gap-1">
                      <Camera className="w-3.5 h-3.5 text-state-proof" />
                      <span>Collection proof photo</span>
                    </span>
                    <button
                      type="button"
                      onClick={handleCycleSamplePhoto}
                      className="text-[11px] text-accent font-medium hover:underline inline-flex items-center gap-1"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Cycle sample</span>
                    </button>
                  </div>
                  <img
                    src={proofPhoto}
                    alt="Proof of work preview"
                    className="w-full h-44 object-cover rounded-xl border-2 border-dashed border-state-proof/60"
                  />
                  <div className="flex items-center justify-between pt-1">
                    <p className="text-[11px] text-state-proof font-medium">After collection (required)</p>
                    <label className="cursor-pointer text-[11px] text-accent font-semibold hover:underline inline-flex items-center gap-1">
                      <Upload className="w-3 h-3" />
                      <span>{uploadingPhoto ? 'Uploading...' : 'Upload device photo'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleFileUpload}
                        disabled={uploadingPhoto}
                      />
                    </label>
                  </div>
                </div>
              </div>

              {/* Driver Proof Notes */}
              <div>
                <label htmlFor="proofNotes" className="block text-xs font-semibold text-muted mb-1.5">
                  Collection notes & remarks
                </label>
                <textarea
                  id="proofNotes"
                  rows={2}
                  value={proofNotes}
                  onChange={(e) => setProofNotes(e.target.value)}
                  placeholder="E.g. Bin cleared, area swept, seal re-applied."
                  className="w-full p-2.5 rounded-xl border border-line bg-bg text-ink text-xs focus:border-accent"
                />
              </div>

              {/* Strict Proof Rule Banner */}
              <div className="p-3.5 rounded-xl border border-state-assigned/30 bg-state-assigned/10 text-xs space-y-1">
                <div className="flex items-center gap-1.5 text-state-assigned font-semibold">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Mandatory audit requirement</span>
                </div>
                <p className="text-ink/80 leading-relaxed">
                  No photo means this stop cannot move past Assigned. A pickup only counts as collected after supervisor verification.
                </p>
              </div>

              {/* Action Button: "Submit proof" */}
              <InteractiveHoverButton
                type="button"
                onClick={handleSubmitProof}
                disabled={submitting}
                text={submitting ? 'Submitting proof...' : 'Submit proof'}
                className="w-full py-3.5 px-6 font-bold text-sm shadow-md disabled:opacity-50"
              />
            </div>
          ) : (
            <div className="p-12 text-center rounded-panel border border-line glass-panel">
              <p className="text-sm text-muted">
                Select a stop from the left column to view details and upload photographic proof of collection.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
