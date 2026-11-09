import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getReport } from '@/lib/api';
import { useAuth } from '@/features/auth/AuthProvider';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { StatusTimeline } from '@/shared/components/StatusTimeline';
import { MapView } from '@/shared/components/MapView';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { formatDate } from '@/lib/utils';
import { generateWastePhotoSvg } from '@/lib/placeholders';
import { 
  ArrowLeft, 
  MapPin, 
  Truck, 
  AlertTriangle, 
  CheckCircle2, 
  ExternalLink 
} from 'lucide-react';

export const ReportDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const handleBack = () => {
    if (window.history.length > 2) {
      navigate(-1);
    } else if (user?.role === 'admin') {
      navigate('/admin/reports');
    } else if (user?.role === 'supervisor') {
      navigate('/supervisor/reports');
    } else {
      navigate('/citizen/reports');
    }
  };

  const { data: report, isLoading, error } = useQuery({
    queryKey: ['report-detail', id],
    queryFn: () => getReport(id!),
    enabled: !!id,
  });

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto py-8 space-y-4">
        <div className="h-8 w-48 bg-card border border-border rounded-lg animate-pulse" />
        <div className="h-96 bg-card border border-border rounded-2xl animate-pulse" />
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="max-w-md mx-auto py-16 text-center">
        <AlertTriangle className="w-12 h-12 text-rose-500 mx-auto mb-3" />
        <h2 className="text-xl font-bold text-foreground">Report Not Found</h2>
        <p className="text-sm text-muted-foreground mt-1 mb-6">
          The requested ticket does not exist or has been removed.
        </p>
        <Button onClick={handleBack}>Back to Reports</Button>
      </div>
    );
  }

  const lat = typeof report.latitude === 'number'
    ? report.latitude
    : (parseFloat(String(report.latitude)) || 12.9716);
  const lng = typeof report.longitude === 'number'
    ? report.longitude
    : (parseFloat(String(report.longitude)) || 77.5946);

  const mapMarker = [
    {
      id: report.id,
      latitude: lat,
      longitude: lng,
      title: report.address_description || 'Waste Incident Location',
      category: report.category_name,
      color: report.category_color,
      status: report.status,
    },
  ];

  return (
    <div className="max-w-4xl mx-auto py-4 space-y-6">
      {/* Navigation & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={handleBack}
            className="gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" /> Back
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold font-mono text-foreground">
                {report.report_number}
              </h1>
              <StatusBadge status={report.status} />
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Logged on {formatDate(report.created_at)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Button variant="outline" size="sm" className="gap-1.5 text-xs">
              <ExternalLink className="w-3.5 h-3.5" /> Open in Google Maps
            </Button>
          </a>
        </div>
      </div>

      {/* Rejection Alert if rejected */}
      {report.status === 'rejected' && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 dark:bg-rose-950/40 dark:border-rose-900 text-rose-900 dark:text-rose-200">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-bold">Ticket Rejected by Operations Command</h3>
              <p className="text-xs mt-1 text-rose-800 dark:text-rose-300">
                Reason: {report.rejection_reason || 'Site inspection determined this waste is on private property or sub-threshold.'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Main Grid: Status Timeline + Metadata */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Left Column: Timeline Stepper & Details */}
        <div className="md:col-span-1 space-y-6">
          <StatusTimeline
            currentStatus={report.status}
            rejectionReason={report.rejection_reason}
          />

          {/* Assigned Driver Card if assigned */}
          {report.driver_name && (
            <Card className="p-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                Assigned Collection Team
              </div>
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-primary/10 text-primary">
                  <Truck className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-foreground">{report.driver_name}</div>
                  <div className="text-xs font-mono text-muted-foreground">
                    {report.vehicle_registration || 'Sanitation Fleet Truck'}
                  </div>
                </div>
              </div>
            </Card>
          )}

          {/* Incident Details Summary */}
          <Card className="p-4 space-y-3 text-xs">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Incident Metadata
            </div>
            <div className="flex justify-between py-1 border-b border-border/60">
              <span className="text-muted-foreground">Oversight:</span>
              <span className="font-semibold text-foreground">Operations Command (Admin)</span>
            </div>
            <div className="flex justify-between py-1 border-b border-border/60">
              <span className="text-muted-foreground">Category:</span>
              <span className="font-semibold text-foreground flex items-center gap-1.5">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: report.category_color }}
                />
                {report.category_name}
              </span>
            </div>
            <div className="flex justify-between py-1 border-b border-border/60">
              <span className="text-muted-foreground">Priority:</span>
              <span className="font-bold uppercase text-primary">{report.priority}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-muted-foreground">Reporter:</span>
              <span className="font-medium text-foreground">{report.reporter_name || 'Resident'}</span>
            </div>
          </Card>
        </div>

        {/* Right Column: Photos & Geotagged Map */}
        <div className="md:col-span-2 space-y-6">
          {/* Photographic Evidence Gallery */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Card className="overflow-hidden">
              <div className="p-3 bg-secondary/50 border-b border-border text-xs font-semibold flex items-center justify-between">
                <span>Citizen Reported Photo</span>
                <span className="text-[10px] text-muted-foreground font-mono">Original</span>
              </div>
              <img
                src={report.photo_url || generateWastePhotoSvg(report.category_name || 'GENERAL', report.report_number || 'CIVIC', report.status || 'submitted')}
                alt="Original waste report evidence"
                className="w-full h-56 object-cover"
              />
              <div className="p-3 text-xs text-muted-foreground">
                {report.description}
              </div>
            </Card>

            {report.proof_photo_url ? (
              <Card className="overflow-hidden border-emerald-500/40">
                <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border-b border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center justify-between">
                  <span className="flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Driver Cleanup Proof
                  </span>
                  <span className="font-mono">{report.proof_weight_kg} kg collected</span>
                </div>
                <img
                  src={report.proof_photo_url}
                  alt="Driver proof evidence"
                  className="w-full h-56 object-cover"
                />
                <div className="p-3 text-xs text-muted-foreground">
                  {report.proof_notes || 'Perimeter swept and sanitized by municipal crew.'}
                </div>
              </Card>
            ) : (
              <Card className="p-6 flex flex-col items-center justify-center text-center border-dashed border-border bg-card/40">
                <Truck className="w-8 h-8 text-muted-foreground mb-2" />
                <h4 className="text-sm font-semibold text-foreground">Awaiting Cleanup Proof</h4>
                <p className="text-xs text-muted-foreground mt-1 max-w-xs">
                  Once the driver cleans the area, photographic evidence and collected waste weight will appear here.
                </p>
              </Card>
            )}
          </div>

          {/* Geotagged Map Location */}
          <Card className="overflow-hidden">
            <div className="p-3 bg-secondary/50 border-b border-border flex items-center justify-between text-xs font-semibold">
              <span className="flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-primary" /> Geotagged Location: {report.address_description}
              </span>
              <span className="font-mono text-muted-foreground">
                {lat.toFixed(5)}, {lng.toFixed(5)}
              </span>
            </div>
            <MapView
              center={[lat, lng]}
              zoom={16}
              markers={mapMarker}
              className="h-64 w-full"
            />
          </Card>
        </div>
      </div>
    </div>
  );
};
