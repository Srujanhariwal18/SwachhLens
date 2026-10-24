import React, { useState, useEffect } from 'react';
import { useReports } from '../hooks/useReports';
import { useAuthRole } from '../hooks/useAuthRole';
import { StateChip } from '../components/StateChip';
import { AuditTrail } from '../components/AuditTrail';
import { WasteReport, api, EscalatedReport } from '../lib/api';
import { BinState } from '../lib/constants';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  UserPlus,
  MapPin,
  Eye,
  FileText,
  ArrowRight,
  Trash2,
  Download,
  AlertTriangle,
} from 'lucide-react';
import { InteractiveHoverButton } from '@/components/ui/interactive-hover-button';

export function SupervisorVerification() {
  const {
    reports,
    assignToDriver,
    verifyCollection,
    rejectProof,
    deleteReport,
    exportReportsCsv,
    getEscalatedReports,
  } = useReports();
  const { activeWardId, userName } = useAuthRole();

  // Strict Ward Isolation
  const wardReports = reports.filter((r) => r.ward_id === activeWardId);

  // Group by stage
  const reportedQueue = wardReports.filter((r) => r.ui_state === 'Reported');
  const assignedQueue = wardReports.filter((r) => r.ui_state === 'Assigned');
  const proofQueue = wardReports.filter((r) => r.ui_state === 'Proof uploaded');
  const verifiedQueue = wardReports.filter((r) => r.ui_state === 'Verified');

  const [selectedReport, setSelectedReport] = useState<WasteReport | null>(
    proofQueue[0] || reportedQueue[0] || wardReports[0] || null
  );

  const [rejectionReason, setRejectionReason] = useState<string>('Incomplete cleanup; refuse debris still visible on the perimeter.');
  const [showRejectModal, setShowRejectModal] = useState<boolean>(false);
  const [selectedDriver, setSelectedDriver] = useState<string>('Rajesh M. (Compactor Truck #04)');
  const [availableDrivers, setAvailableDrivers] = useState<string[]>([
    'Rajesh M. (Compactor Truck #04)',
    'Kiran P. (Route Truck #07)',
    'Farhan S. (Mini Tipper #02)',
  ]);
  const [escalations, setEscalations] = useState<EscalatedReport[]>([]);
  const [exportingCsv, setExportingCsv] = useState<boolean>(false);
  const [processing, setProcessing] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    // Fetch real workers and active escalations
    api.getWorkers().then((workers) => {
      const drivers = workers.filter((w) => w.role === 'driver');
      if (drivers.length > 0) {
        const formatted = drivers.map((d) => `${d.full_name} (${d.phone_number || 'Route Crew'})`);
        setAvailableDrivers(formatted);
        setSelectedDriver(formatted[0]);
      }
    });

    getEscalatedReports().then((esc) => {
      setEscalations(esc.filter((e) => !activeWardId || e.ward_id === activeWardId));
    });
  }, [activeWardId, getEscalatedReports]);

  // Keep selected report auto-selected once reports load or update
  useEffect(() => {
    if (wardReports.length === 0) {
      setSelectedReport(null);
      return;
    }
    if (!selectedReport) {
      setSelectedReport(proofQueue[0] || reportedQueue[0] || wardReports[0]);
    } else {
      const match = wardReports.find((r) => r.id === selectedReport.id);
      if (match) {
        setSelectedReport(match);
      } else {
        setSelectedReport(proofQueue[0] || reportedQueue[0] || wardReports[0]);
      }
    }
  }, [reports, activeWardId]);

  const handleAssignDriver = async () => {
    if (!selectedReport) return;
    setProcessing(true);
    try {
      await assignToDriver(selectedReport.id, selectedDriver);
      setToastMessage('Driver assigned. Stop dispatched to route schedule.');
      setTimeout(() => setToastMessage(null), 4000);
    } catch (err: any) {
      alert(err.message || 'Failed to assign driver.');
    } finally {
      setProcessing(false);
    }
  };

  const handleVerify = async () => {
    if (!selectedReport) return;
    setProcessing(true);
    try {
      await verifyCollection(selectedReport.id);
      // Consistent action name: "Verify collection" -> toast "Collection verified"
      setToastMessage('Collection verified. Recorded as completed in municipal audit ledger.');
      setTimeout(() => setToastMessage(null), 4000);
    } catch (err: any) {
      alert(err.message || 'Failed to verify collection.');
    } finally {
      setProcessing(false);
    }
  };

  const handleReject = async () => {
    if (!selectedReport) return;
    setProcessing(true);
    try {
      await rejectProof(selectedReport.id, rejectionReason);
      setShowRejectModal(false);
      // Consistent action name: "Reject proof" -> toast "Proof rejected"
      setToastMessage('Proof rejected. Returned to driver for mandatory remediation.');
      setTimeout(() => setToastMessage(null), 4000);
    } catch (err: any) {
      alert(err.message || 'Failed to reject proof.');
    } finally {
      setProcessing(false);
    }
  };

  const handleDeleteReport = async (report: WasteReport) => {
    if (
      !confirm(
        `Are you sure you want to delete report ${report.report_number}? This will permanently remove it from municipal monitoring.`
      )
    ) {
      return;
    }
    setProcessing(true);
    try {
      await deleteReport(report.id);
      if (selectedReport?.id === report.id) {
        setSelectedReport(null);
      }
      setToastMessage(`Report ${report.report_number} deleted from municipal records.`);
      setTimeout(() => setToastMessage(null), 3500);
    } catch (err: any) {
      alert(err.message || 'Failed to delete report.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="relative z-10 min-h-screen py-8 px-4 sm:px-6 max-w-7xl mx-auto space-y-6">
      {/* Toast Feedback */}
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
          <div className="p-2.5 rounded-lg bg-accent/15 text-accent">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-headline font-extrabold text-xl text-ink">
              Supervisor verification portal
            </h1>
            <p className="text-xs text-muted">
              {userName} — Ward Boundary: <strong className="text-ink">Ward 1 (North Quarter)</strong>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="p-2 px-3 rounded-full border border-line bg-glass text-center">
            <span className="block font-mono font-bold text-state-reported text-sm">{reportedQueue.length}</span>
            <span className="text-[11px] text-muted">To assign</span>
          </div>
          <div className="p-2 px-3 rounded-full border border-line bg-glass text-center">
            <span className="block font-mono font-bold text-state-proof text-sm">{proofQueue.length}</span>
            <span className="text-[11px] text-muted">Needs review</span>
          </div>
          <div className="p-2 px-3 rounded-full border border-line bg-glass text-center">
            <span className="block font-mono font-bold text-state-verified text-sm">{verifiedQueue.length}</span>
            <span className="text-[11px] text-muted">Verified</span>
          </div>
          {escalations.length > 0 && (
            <div className="p-2 px-3 rounded-full border border-state-reported/40 bg-state-reported/10 text-center">
              <span className="block font-mono font-bold text-state-reported text-sm">{escalations.length}</span>
              <span className="text-[11px] text-state-reported font-semibold">Overdue SLA</span>
            </div>
          )}
          <button
            type="button"
            disabled={exportingCsv}
            onClick={async () => {
              setExportingCsv(true);
              try {
                await exportReportsCsv({ ward_id: activeWardId });
                setToastMessage('Municipal audit CSV downloaded successfully.');
                setTimeout(() => setToastMessage(null), 3500);
              } catch (err: any) {
                alert(err.message || 'CSV export failed.');
              } finally {
                setExportingCsv(false);
              }
            }}
            className="p-2 px-3.5 rounded-full border border-line bg-glass hover:border-accent text-ink text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-colors"
            title="Download CSV export of reports in this ward"
          >
            <Download className="w-3.5 h-3.5 text-accent" />
            <span>{exportingCsv ? 'Exporting...' : 'Export CSV'}</span>
          </button>
        </div>
      </div>

      {/* SLA Alert Banner if overdue reports exist */}
      {escalations.length > 0 && (
        <div className="p-3.5 rounded-xl border border-state-reported/40 bg-state-reported/10 text-xs flex items-center justify-between gap-3 text-ink">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-state-reported shrink-0" />
            <span>
              <strong>{escalations.length} report(s)</strong> in your jurisdiction are past their statutory SLA deadline. Priority action required.
            </span>
          </div>
          <span className="font-mono text-[11px] text-state-reported font-bold shrink-0">
            Escalated
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Ward Queue Grouped by Stage (5 cols) */}
        <div className="lg:col-span-5 space-y-5">
          <h2 className="font-headline font-bold text-lg text-ink">
            Ward queue by stage
          </h2>

          {/* Section: Needs Verification */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-muted">
              <span>Proof uploaded (Needs review)</span>
              <span className="font-mono">{proofQueue.length}</span>
            </div>
            {proofQueue.length === 0 ? (
              <p className="text-xs text-muted italic p-3.5 rounded-card border border-line bg-glass">
                No proofs waiting for verification.
              </p>
            ) : (
              <div className="space-y-2">
                {proofQueue.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => setSelectedReport(item)}
                    className={`p-3.5 rounded-card glass-card cursor-pointer border transition-all ${
                      selectedReport?.id === item.id
                        ? 'border-state-proof shadow-md ring-1 ring-state-proof'
                        : 'border-line hover:border-state-proof/60'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-mono text-xs font-bold text-ink">{item.report_number}</span>
                      <div className="flex items-center gap-1.5">
                        <StateChip state={item.ui_state} size="sm" />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteReport(item);
                          }}
                          className="p-1 rounded text-muted hover:text-state-reported hover:bg-state-reported/10 transition-colors"
                          title={`Delete ${item.report_number}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs font-medium text-ink">{item.address_description}</p>
                    <p className="text-[11px] text-muted">Submitted by driver: {item.driver_name || 'Driver'}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Section: Reported (Unassigned) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-muted">
              <span>Reported (Awaiting driver dispatch)</span>
              <span className="font-mono">{reportedQueue.length}</span>
            </div>
            {reportedQueue.map((item) => (
              <div
                key={item.id}
                onClick={() => setSelectedReport(item)}
                className={`p-3.5 rounded-card glass-card cursor-pointer border transition-all ${
                  selectedReport?.id === item.id
                    ? 'border-accent shadow-md ring-1 ring-accent'
                    : 'border-line hover:border-accent/60'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-mono text-xs font-bold text-ink">{item.report_number}</span>
                  <div className="flex items-center gap-1.5">
                    <StateChip state={item.ui_state} size="sm" />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteReport(item);
                      }}
                      className="p-1 rounded text-muted hover:text-state-reported hover:bg-state-reported/10 transition-colors"
                      title={`Delete ${item.report_number}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-xs font-medium text-ink">{item.address_description}</p>
              </div>
            ))}
          </div>

          {/* Section: In progress & Verified summary */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-muted">
              <span>Verified & closed</span>
              <span className="font-mono">{verifiedQueue.length}</span>
            </div>
            {verifiedQueue.map((item) => (
              <div
                key={item.id}
                onClick={() => setSelectedReport(item)}
                className={`p-3.5 rounded-card glass-card cursor-pointer border transition-all opacity-85 ${
                  selectedReport?.id === item.id
                    ? 'border-state-verified shadow-md ring-1 ring-state-verified'
                    : 'border-line hover:border-state-verified/60'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-mono text-xs font-bold text-ink">{item.report_number}</span>
                  <div className="flex items-center gap-1.5">
                    <StateChip state={item.ui_state} size="sm" />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteReport(item);
                      }}
                      className="p-1 rounded text-muted hover:text-state-reported hover:bg-state-reported/10 transition-colors"
                      title={`Delete ${item.report_number}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-xs text-muted">{item.address_description}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Right Column: Verification Screen with Side-by-Side Photos & Actions (7 cols) */}
        <div className="lg:col-span-7">
          {selectedReport ? (
            <div className="p-6 rounded-panel glass-panel space-y-6">
              <div className="flex items-start justify-between border-b border-line pb-4">
                <div>
                  <span className="font-mono text-xs text-muted">Verification inspection</span>
                  <h3 className="font-headline font-bold text-2xl text-ink">
                    {selectedReport.report_number}
                  </h3>
                  <p className="text-xs text-muted mt-0.5">{selectedReport.address_description}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StateChip state={selectedReport.ui_state} />
                  <button
                    type="button"
                    onClick={() => handleDeleteReport(selectedReport)}
                    disabled={processing}
                    className="p-2 px-3 rounded-full border border-line text-muted hover:text-state-reported hover:border-state-reported hover:bg-state-reported/10 transition-colors flex items-center gap-1.5 text-xs font-semibold disabled:opacity-50"
                    title="Delete report from municipal registry"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete report</span>
                  </button>
                </div>
              </div>

              {/* SIDE-BY-SIDE PHOTOS */}
              <div className="space-y-2">
                <span className="text-xs font-semibold text-muted">
                  Evidence comparison
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Left: Citizen Report Photo */}
                  <div className="space-y-1.5 p-3 rounded-card border border-line bg-glass">
                    <span className="text-xs font-semibold text-ink">1. Citizen report photo</span>
                    <img
                      src={selectedReport.photo_url}
                      alt="Citizen report"
                      className="w-full h-48 object-cover rounded-xl border border-line"
                    />
                    <p className="text-[11px] text-muted italic">Before collection</p>
                  </div>

                  {/* Right: Driver Proof Photo */}
                  <div className="space-y-1.5 p-3 rounded-card border border-line bg-glass">
                    <span className="text-xs font-semibold text-ink">2. Driver proof photo</span>
                    {selectedReport.proof_photo_url ? (
                      <img
                        src={selectedReport.proof_photo_url}
                        alt="Driver collection proof"
                        className="w-full h-48 object-cover rounded-xl border border-line"
                      />
                    ) : (
                      <div className="w-full h-48 rounded-xl border-2 border-dashed border-line flex flex-col items-center justify-center p-4 text-center">
                        <FileText className="w-8 h-8 text-muted mb-1" />
                        <span className="text-xs text-muted">No proof photo uploaded yet.</span>
                        <span className="text-[10px] text-muted">Driver has not submitted collection evidence.</span>
                      </div>
                    )}
                    <p className="text-[11px] text-muted italic">
                      {selectedReport.proof_notes || 'Awaiting proof upload from assigned driver.'}
                    </p>
                  </div>
                </div>
              </div>

              {/* ACTION PANELS DEPENDING ON STATE */}

              {/* Case 1: Needs Driver Assignment */}
              {selectedReport.ui_state === 'Reported' && (
                <div className="p-4 rounded-card border border-accent/40 bg-accent/10 space-y-3">
                  <h4 className="text-xs font-bold text-accent flex items-center gap-1.5">
                    <UserPlus className="w-4 h-4" />
                    <span>Assign stop to driver</span>
                  </h4>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <select
                      value={selectedDriver}
                      onChange={(e) => setSelectedDriver(e.target.value)}
                      className="flex-1 p-2.5 rounded-full border border-line bg-bg text-ink text-xs focus:border-accent"
                    >
                      {availableDrivers.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                    <InteractiveHoverButton
                      type="button"
                      onClick={handleAssignDriver}
                      disabled={processing}
                      text={processing ? 'Assigning...' : 'Assign driver'}
                      className="w-auto py-2.5 px-6 font-semibold text-xs disabled:opacity-50 shadow-sm"
                    />
                  </div>
                </div>
              )}

              {/* Case 2: Proof Uploaded -> Can Verify or Reject */}
              {selectedReport.ui_state === 'Proof uploaded' && (
                <div className="space-y-3 pt-2">
                  <div className="flex items-center gap-3">
                    <InteractiveHoverButton
                      type="button"
                      onClick={handleVerify}
                      disabled={processing}
                      text={processing ? 'Verifying...' : 'Verify collection'}
                      className="flex-1 py-3 px-6 font-bold text-sm shadow-md"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRejectModal(true)}
                      disabled={processing}
                      className="py-3 px-6 rounded-full border border-line bg-glass hover:border-state-reported text-state-reported font-semibold text-sm transition-colors flex items-center justify-center gap-2"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>Reject proof</span>
                    </button>
                  </div>

                  {showRejectModal && (
                    <div className="p-4 rounded-card border border-state-reported/40 bg-glass space-y-3">
                      <label className="block text-xs font-semibold text-state-reported">
                        Mandatory justification reason for proof rejection:
                      </label>
                      <textarea
                        rows={2}
                        value={rejectionReason}
                        onChange={(e) => setRejectionReason(e.target.value)}
                        className="w-full p-2.5 rounded-xl border border-line bg-bg text-ink text-xs focus:border-state-reported"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowRejectModal(false)}
                          className="px-4 py-1.5 rounded-full border border-line text-xs text-muted hover:text-ink"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={handleReject}
                          className="px-5 py-1.5 rounded-full bg-state-reported text-white text-xs font-semibold hover:opacity-90 transition-opacity"
                        >
                          Confirm rejection
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Case 3: Already Verified */}
              {selectedReport.ui_state === 'Verified' && (
                <div className="p-4 rounded-card border border-state-verified/40 bg-state-verified/10 text-xs text-ink space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-state-verified">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Collection verified & audit locked</span>
                  </div>
                  <p className="text-muted leading-relaxed">
                    This stop has been inspected and approved. The audit trail is permanently preserved.
                  </p>
                </div>
              )}

              {/* Full Audit Trail Component */}
              <div className="pt-4 border-t border-line">
                <AuditTrail entries={selectedReport.audit_trail} />
              </div>
            </div>
          ) : (
            <div className="p-12 text-center rounded-panel border border-line glass-panel">
              <p className="text-sm text-muted">
                Select a record from the ward queue to inspect before/after photos and audit trail.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
