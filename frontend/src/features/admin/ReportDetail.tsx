import React from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getReport } from '@/lib/api';
import { useAuth } from '@/features/auth/AuthProvider';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { StatusTimeline } from '@/shared/components/StatusTimeline';
import { MapView } from '@/shared/components/MapView';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { formatDate } from '@/lib/utils';
import { generateWastePhotoSvg, generateProofPhotoSvg } from '@/lib/placeholders';
import { 
  ArrowLeft, 
  MapPin, 
  Truck, 
  AlertTriangle, 
  CheckCircle2, 
  ExternalLink,
  Clock,
  ShieldCheck,
  Send,
  Loader2
} from 'lucide-react';

export const ReportDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { role } = useAuth();

  const handleBack = () => {
    if (window.history.length > 2) {
      navigate(-1);
    } else {
      navigate('/admin/reports');
    }
  };

  const { data: report, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['admin-report-detail', id],
    queryFn: () => getReport(id!),
    enabled: !!id,
  });

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto py-8 space-y-6">
        <div className="h-8 w-48 bg-card border border-border rounded-xl animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="h-80 bg-card border border-border rounded-2xl animate-pulse" />
          <div className="md:col-span-2 h-80 bg-card border border-border rounded-2xl animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="max-w-md mx-auto py-16 text-center space-y-4">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-400 mx-auto">
          <AlertTriangle className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-foreground">Incident Ticket Not Found</h2>
        <p className="text-xs text-muted-foreground max-w-xs mx-auto">
          The requested municipal incident ticket does not exist or you do not have permission to inspect it.
        </p>
        <Button onClick={handleBack} variant="outline" className="gap-1.5 font-bold text-xs">
          <ArrowLeft className="w-4 h-4" /> Back to Incident Reports
        </Button>
      </div>
    );
  }

  const parseCoord = (val: unknown, fallback: number) => {
    if (typeof val === 'number') return val;
    const n = parseFloat(String(val));
    return isNaN(n) ? fallback : n;
  };

  const lat = parseCoord(report.latitude, 12.9716);
  const lng = parseCoord(report.longitude, 77.5946);

  const mapMarker = [
    {
      id: report.id,
      latitude: lat,
      longitude: lng,
      title: report.address_description || 'Waste Incident Location',
      category: report.category_name,
      color: report.category_color || '#10B981',
      status: report.status,
    },
  ];

  return (
    <div className="max-w-5xl mx-auto py-6 space-y-6 animate-in fade-in duration-200">
      {/* Top Bar with Navigation and Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-3xl bg-secondary/30 border border-border">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={handleBack}
            className="gap-1.5 text-xs font-semibold"
          >
            <ArrowLeft className="w-4 h-4" /> Back
          </Button>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-bold font-mono text-foreground">
                {report.report_number}
              </h1>
              <StatusBadge status={report.status} size="sm" />
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Registered on {formatDate(report.created_at)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            className="gap-1.5 text-xs"
          >
            {isFetching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
            Refresh
          </Button>
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Button variant="outline" size="sm" className="gap-1.5 text-xs">
              <ExternalLink className="w-3.5 h-3.5" /> External Maps
            </Button>
          </a>
          {(report.status === 'submitted' || report.status === 'verified') && (
            <Link to="/admin/triage">
              <Button size="sm" className="gap-1.5 text-xs bg-emerald-700 hover:bg-emerald-800 font-bold">
                <Send className="w-3.5 h-3.5" /> Open in Triage Desk
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Rejection Alert if rejected */}
      {report.status === 'rejected' && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 dark:bg-rose-950/40 dark:border-rose-900 text-rose-900 dark:text-rose-200">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-bold">Incident Rejected by Operations Command</h3>
              <p className="text-xs mt-1 text-rose-800 dark:text-rose-300">
                Reason: {report.rejection_reason || 'Site inspection determined this waste is on private property or sub-threshold.'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Main Grid: Status Timeline + Details */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Left Column: Timeline Stepper & Details */}
        <div className="md:col-span-1 space-y-6">
          <StatusTimeline
            currentStatus={report.status}
            rejectionReason={report.rejection_reason}
          />

          {/* Assigned Driver Card if assigned */}
          {report.driver_name && (
            <Card className="p-4 rounded-2xl border-border">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                Assigned Collection Team
              </div>
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-primary/10 text-primary">
                  <Truck className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-foreground">{report.driver_name}</div>
                  <div className="text-xs font-mono text-muted-foreground">
                    {report.vehicle_registration || 'Sanitation Fleet Compactor'}
                  </div>
                </div>
              </div>
            </Card>
          )}

          {/* Incident Details Summary */}
          <Card className="p-4 rounded-2xl border-border space-y-3 text-xs">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Incident Metadata
            </div>
            <div className="flex justify-between py-1 border-b border-border/60">
              <span className="text-muted-foreground">Oversight:</span>
              <span className="font-semibold text-foreground">Municipal Command</span>
            </div>
            <div className="flex justify-between py-1 border-b border-border/60">
              <span className="text-muted-foreground">Category:</span>
              <span className="font-semibold text-foreground flex items-center gap-1.5">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: report.category_color || '#10B981' }}
                />
                {report.category_name}
              </span>
            </div>
            <div className="flex justify-between py-1 border-b border-border/60">
              <span className="text-muted-foreground">Priority:</span>
              <span className="font-bold uppercase text-primary">{report.priority}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-border/60">
              <span className="text-muted-foreground">Reporter:</span>
              <span className="font-medium text-foreground">{report.reporter_name || 'Civic Resident'}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-muted-foreground">GPS Location:</span>
              <span className="font-mono text-[11px] text-foreground">
                {lat.toFixed(4)}° N, {lng.toFixed(4)}° E
              </span>
            </div>
          </Card>
        </div>

        {/* Right Column: Photos & Geotagged Map */}
        <div className="md:col-span-2 space-y-6">
          {/* Photographic Evidence Gallery */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Card className="overflow-hidden rounded-2xl border-border">
              <div className="p-3 bg-secondary/50 border-b border-border text-xs font-semibold flex items-center justify-between">
                <span>Citizen Reported Photo</span>
                <span className="text-[10px] text-muted-foreground font-mono">Original</span>
              </div>
              <img
                src={report.photo_url || generateWastePhotoSvg(report.category_name || 'GENERAL', report.report_number || 'CIVIC', report.status || 'submitted')}
                alt="Original waste report evidence"
                className="w-full h-56 object-cover"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = generateWastePhotoSvg(report.category_name || 'GENERAL', report.report_number || 'CIVIC', report.status || 'submitted');
                }}
              />
              <div className="p-3 text-xs text-muted-foreground">
                {report.description || report.address_description}
              </div>
            </Card>

            {report.proof_photo_url ? (
              <Card className="overflow-hidden rounded-2xl border-emerald-500/40">
                <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border-b border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center justify-between">
                  <span className="flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Driver Cleanup Proof
                  </span>
                  <span className="font-mono">{report.proof_weight_kg || 0} kg collected</span>
                </div>
                <img
                  src={report.proof_photo_url}
                  alt="Driver proof evidence"
                  className="w-full h-56 object-cover"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = generateProofPhotoSvg(report.report_number || 'CLEANUP', `${report.proof_weight_kg || 0} kg collected`);
                  }}
                />
                <div className="p-3 text-xs text-muted-foreground">
                  {report.proof_notes || 'Perimeter swept and sanitized by municipal crew.'}
                </div>
              </Card>
            ) : (
              <Card className="p-6 rounded-2xl flex flex-col items-center justify-center text-center border-dashed border-border bg-card/40">
                <Truck className="w-8 h-8 text-muted-foreground mb-2" />
                <h4 className="text-sm font-semibold text-foreground">Awaiting Cleanup Proof</h4>
                <p className="text-xs text-muted-foreground mt-1 max-w-xs">
                  Once the driver cleans the area, photographic evidence and collected waste weight will appear here.
                </p>
              </Card>
            )}
          </div>

          {/* Geotagged Map Location */}
          <Card className="overflow-hidden rounded-2xl border-border">
            <div className="p-3 bg-secondary/50 border-b border-border flex items-center justify-between text-xs font-semibold">
              <span className="flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-primary" /> Geotagged Location: {report.address_description}
              </span>
              <span className="text-[10px] font-mono text-muted-foreground">
                {lat.toFixed(4)}, {lng.toFixed(4)}
              </span>
            </div>
            <div className="p-2">
              <MapView
                center={[lat, lng]}
                zoom={14}
                markers={mapMarker}
                className="h-64 w-full rounded-xl"
              />
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};
