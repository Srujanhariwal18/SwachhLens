import React, { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { trackPublicReport } from '@/lib/api';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { MapView } from '@/shared/components/MapView';
import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Input';
import { Card } from '@/shared/ui/Card';
import { formatDate } from '@/lib/utils';
import { generateWastePhotoSvg } from '@/lib/placeholders';
import {
  Search,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Truck,
  Scale,
  MapPin,
  ExternalLink,
  Copy,
  Check,
  AlertTriangle,
  RefreshCw,
  Bell,
  Sparkles,
  ArrowRight,
  PlusCircle,
  FileText
} from 'lucide-react';

export const PublicTracker: React.FC = () => {
  const { identifier } = useParams<{ identifier?: string }>();
  const navigate = useNavigate();

  const [searchInput, setSearchInput] = useState<string>(identifier || '');
  const [copied, setCopied] = useState<boolean>(false);

  const activeIdentifier = identifier || '';

  const {
    data: report,
    isLoading,
    isError,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ['public-track-report', activeIdentifier],
    queryFn: () => trackPublicReport(activeIdentifier),
    enabled: !!activeIdentifier && activeIdentifier.trim().length > 0,
    retry: 1,
    refetchInterval: (query) => {
      // Auto-poll every 10 seconds if ticket is active (not resolved or rejected)
      const data = query.state.data;
      if (data && (data.status === 'resolved' || data.status === 'rejected')) {
        return false;
      }
      return 10000;
    },
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchInput.trim()) {
      navigate(`/track/${encodeURIComponent(searchInput.trim())}`);
    }
  };

  const handleCopyTicket = (ticket: string) => {
    navigator.clipboard.writeText(ticket);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const sampleTickets = [
    'REP-20261105-A022D153',
    'REP-20261107-B749E0A9',
    'REP-20261109-C318F921'
  ];

  const lat = typeof report?.latitude === 'number'
    ? report.latitude
    : (parseFloat(String(report?.latitude)) || 12.9716);
  const lng = typeof report?.longitude === 'number'
    ? report.longitude
    : (parseFloat(String(report?.longitude)) || 77.5946);

  const mapMarker = report
    ? [
        {
          id: report.id,
          latitude: lat,
          longitude: lng,
          title: report.address_description || 'Waste Incident Location',
          category: report.category_name,
          color: report.category_color,
          status: report.status,
        },
      ]
    : [];

  return (
    <div className="max-w-5xl mx-auto py-6 sm:py-8 space-y-8 animate-in fade-in duration-300">
      {/* Header Banner & Live Tracker Search */}
      <div className="relative overflow-hidden rounded-3xl bg-linear-to-b from-primary/15 via-primary/5 to-transparent border border-primary/20 p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-primary/20 text-primary shadow-xs">
              <Sparkles className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground font-display">
                Public Complaint Live Status Tracker
              </h1>
              <p className="text-xs text-muted-foreground mt-0.5">
                Real-time municipal tracking with transparent photographic evidence & stage notifications
              </p>
            </div>
          </div>

          <Link to="/report">
            <Button size="sm" className="gap-2 font-bold shadow-md shadow-emerald-600/20 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl">
              <PlusCircle className="w-4 h-4" /> File New Complaint
            </Button>
          </Link>
        </div>

        {/* Search Bar */}
        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2 max-w-2xl">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Enter Ticket Number (e.g. REP-20261105-A022D153)..."
              className="pl-10 font-mono text-xs sm:text-sm bg-card/90 border-primary/30 focus:border-primary rounded-xl h-11"
            />
          </div>
          <Button type="submit" className="font-bold shrink-0 gap-1.5 h-11 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer shadow-xs">
            Track Incident <ArrowRight className="w-4 h-4" />
          </Button>
        </form>

        {/* Quick Demo Sample Pills */}
        <div className="mt-3.5 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-muted-foreground text-[11px] font-medium">Quick Demo Tickets:</span>
          {sampleTickets.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setSearchInput(t);
                navigate(`/track/${t}`);
              }}
              className="font-mono text-[11px] px-2.5 py-1 rounded-lg bg-secondary/80 hover:bg-emerald-500/15 hover:text-emerald-700 dark:hover:text-emerald-300 border border-border/70 text-foreground transition-all cursor-pointer font-bold"
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* When no identifier is provided */}
      {!activeIdentifier && (
        <Card className="p-12 text-center border-dashed border-border/80">
          <div className="w-16 h-16 rounded-2xl bg-primary/10 text-primary mx-auto flex items-center justify-center mb-4">
            <Search className="w-8 h-8" />
          </div>
          <h2 className="text-lg font-bold text-foreground">Enter a Ticket ID to View Live Operations</h2>
          <p className="text-xs text-muted-foreground max-w-md mx-auto mt-1 mb-6">
            Citizens can track any waste complaint publicly without logging in. View live status transitions,
            field driver proof photos, collected weights, and stage completion alerts.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link to="/feed">
              <Button variant="outline" className="gap-2 text-xs">
                <FileText className="w-4 h-4" /> Browse Public Feed
              </Button>
            </Link>
            <Link to="/report">
              <Button className="gap-2 text-xs">
                <PlusCircle className="w-4 h-4" /> Report Waste Now
              </Button>
            </Link>
          </div>
        </Card>
      )}

      {/* Loading State */}
      {activeIdentifier && isLoading && (
        <div className="space-y-6">
          <div className="h-28 rounded-2xl bg-card border border-border animate-pulse" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="h-96 rounded-2xl bg-card border border-border animate-pulse md:col-span-1" />
            <div className="h-96 rounded-2xl bg-card border border-border animate-pulse md:col-span-2" />
          </div>
        </div>
      )}

      {/* Error / Not Found State */}
      {activeIdentifier && isError && (
        <Card className="p-10 text-center border-rose-500/30 bg-rose-500/5">
          <AlertTriangle className="w-12 h-12 text-rose-500 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-foreground">Ticket Not Found</h2>
          <p className="text-xs text-muted-foreground max-w-md mx-auto mt-1 mb-6">
            We couldn't locate a complaint with identifier <code className="font-mono text-foreground font-bold px-1.5 py-0.5 rounded bg-muted">{activeIdentifier}</code>.
            Please verify the ticket code or check your submission receipt.
          </p>
          <div className="flex justify-center gap-3">
            <Button variant="outline" onClick={() => setSearchInput('')}>
              Clear Search
            </Button>
            <Link to="/report">
              <Button>File New Complaint</Button>
            </Link>
          </div>
        </Card>
      )}

      {/* Loaded Complaint Content */}
      {report && (
        <div className="space-y-6">
          {/* Main Ticket Banner */}
          <Card className="p-6 border-primary/30 bg-linear-to-r from-card via-card to-primary/5 shadow-sm">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs uppercase font-mono font-bold tracking-wider text-muted-foreground">
                    Public Civic Ticket
                  </span>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-secondary border border-border text-foreground font-mono font-extrabold text-sm sm:text-base">
                    <span>{report.report_number}</span>
                    <button
                      onClick={() => handleCopyTicket(report.report_number)}
                      title="Copy Ticket ID"
                      className="p-1 hover:text-primary transition-colors"
                    >
                      {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                  <StatusBadge status={report.status} />
                  {isFetching && (
                    <span className="flex items-center gap-1 text-[11px] text-muted-foreground animate-spin">
                      <RefreshCw className="w-3 h-3" />
                    </span>
                  )}
                </div>

                <div className="text-base sm:text-lg font-bold text-foreground">
                  {report.address_description || 'Geotagged Waste Incident'}
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span>
                    Logged on <strong className="text-foreground">{formatDate(report.created_at)}</strong>
                  </span>
                  <span>•</span>
                  <span>
                    Oversight: <strong className="text-foreground">Operations Command (Admin)</strong>
                  </span>
                  <span>•</span>
                  <span className="flex items-center gap-1">
                    Category:
                    <span
                      className="inline-block w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: report.category_color }}
                    />
                    <strong className="text-foreground">{report.category_name}</strong>
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 self-start lg:self-center shrink-0">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => refetch()}
                  className="gap-1.5 text-xs font-semibold"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} /> Refresh Live
                </Button>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Button variant="outline" size="sm" className="gap-1.5 text-xs font-semibold">
                    <ExternalLink className="w-3.5 h-3.5" /> Open Map
                  </Button>
                </a>
              </div>
            </div>
          </Card>

          {/* Rejection Notification if Rejected */}
          {report.status === 'rejected' && (
            <div className="p-5 rounded-2xl bg-rose-50 border border-rose-200 dark:bg-rose-950/40 dark:border-rose-900 text-rose-900 dark:text-rose-200">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-bold">Complaint Rejected by Head of Operations</h3>
                  <p className="text-xs mt-1 text-rose-800 dark:text-rose-300 leading-relaxed">
                    Reason: {report.rejection_reason || 'Site inspection determined this waste is on private property, already scheduled for regular door-to-door clearance, or non-conforming.'}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* 5-Stage Visual Progress Bar */}
          <Card className="p-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-sm font-bold text-foreground">Municipal Operational Progress</h3>
                <p className="text-xs text-muted-foreground">
                  Direct dispatch & clearance managed by Head of Operations (Admin)
                </p>
              </div>
              <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-primary/10 text-primary font-bold">
                Auto-Updating
              </span>
            </div>

            {/* Stepper Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
              {[
                {
                  id: 'submitted',
                  num: '1',
                  label: 'Submitted',
                  sub: 'Citizen Lodged',
                  icon: <Clock className="w-4 h-4" />,
                  isCompleted: ['submitted', 'verified', 'assigned', 'in_progress', 'resolved'].includes(report.status),
                  isActive: report.status === 'submitted',
                },
                {
                  id: 'verified',
                  num: '2',
                  label: 'Operations Verified',
                  sub: 'Admin Approved',
                  icon: <ShieldCheck className="w-4 h-4" />,
                  isCompleted: ['verified', 'assigned', 'in_progress', 'resolved'].includes(report.status),
                  isActive: report.status === 'verified',
                },
                {
                  id: 'assigned',
                  num: '3',
                  label: 'Driver Dispatched',
                  sub: 'Vehicle Assigned',
                  icon: <Truck className="w-4 h-4" />,
                  isCompleted: ['assigned', 'in_progress', 'resolved'].includes(report.status),
                  isActive: report.status === 'assigned',
                },
                {
                  id: 'in_progress',
                  num: '4',
                  label: 'Collection Active',
                  sub: 'Loading Waste',
                  icon: <Scale className="w-4 h-4" />,
                  isCompleted: ['in_progress', 'resolved'].includes(report.status),
                  isActive: report.status === 'in_progress',
                },
                {
                  id: 'resolved',
                  num: '5',
                  label: 'Cleaned & Resolved',
                  sub: 'Proof Verified',
                  icon: <CheckCircle2 className="w-4 h-4" />,
                  isCompleted: report.status === 'resolved',
                  isActive: report.status === 'resolved',
                },
              ].map((stage) => (
                <div
                  key={stage.id}
                  className={`p-3.5 rounded-2xl border transition-all flex flex-col justify-between ${
                    stage.isActive
                      ? 'border-primary bg-primary/10 shadow-sm ring-2 ring-primary/20'
                      : stage.isCompleted
                      ? 'border-emerald-500/40 bg-emerald-500/5 text-foreground'
                      : 'border-border bg-card/40 opacity-60'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span
                      className={`w-6 h-6 rounded-full text-xs font-black flex items-center justify-center font-mono ${
                        stage.isActive
                          ? 'bg-primary text-primary-foreground'
                          : stage.isCompleted
                          ? 'bg-emerald-500 text-white'
                          : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {stage.isCompleted && !stage.isActive ? (
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      ) : (
                        stage.num
                      )}
                    </span>
                    <div
                      className={`${
                        stage.isActive
                          ? 'text-primary'
                          : stage.isCompleted
                          ? 'text-emerald-500'
                          : 'text-muted-foreground'
                      }`}
                    >
                      {stage.icon}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs font-bold leading-tight">{stage.label}</div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">{stage.sub}</div>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Main 2-Column Split: Notifications & Timeline (Left) + Proof Photos & Map (Right) */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left Column: Stage Notifications & Assigned Driver */}
            <div className="lg:col-span-1 space-y-6">
              {/* Stage Completion Notification Feed */}
              <Card className="p-5">
                <div className="flex items-center gap-2 mb-4">
                  <div className="p-1.5 rounded-lg bg-primary/10 text-primary">
                    <Bell className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">
                      In-App Stage Notifications
                    </h4>
                    <p className="text-[11px] text-muted-foreground">
                      Live alerts update automatically as stages complete
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  {report.notifications && report.notifications.length > 0 ? (
                    report.notifications.map((n, idx) => (
                      <div
                        key={idx}
                        className={`p-3 rounded-xl border transition-all text-xs ${
                          n.completed
                            ? 'border-emerald-500/30 bg-emerald-500/5'
                            : 'border-border/60 bg-muted/20 opacity-60'
                        }`}
                      >
                        <div className="flex items-center justify-between font-semibold mb-1">
                          <span className="flex items-center gap-1.5 text-foreground">
                            {n.completed ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                            ) : (
                              <Clock className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                            )}
                            {n.title}
                          </span>
                          {n.completed && (
                            <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-bold uppercase">
                              Done
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-muted-foreground leading-relaxed">
                          {n.message}
                        </p>
                        {n.timestamp && (
                          <div className="text-[10px] font-mono text-muted-foreground/80 mt-1.5">
                            {formatDate(n.timestamp)}
                          </div>
                        )}
                      </div>
                    ))
                  ) : (
                    <div className="text-xs text-muted-foreground italic">
                      Incident logged. Notifications will populate as stages are cleared.
                    </div>
                  )}
                </div>
              </Card>

              {/* Direct Collection Team Card */}
              {report.driver_name ? (
                <Card className="p-5 border-primary/30">
                  <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3 flex items-center justify-between">
                    <span>Field Collection Unit</span>
                    <span className="text-[10px] text-primary font-mono font-bold">Admin Direct Dispatch</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="p-3 rounded-xl bg-primary/10 text-primary">
                      <Truck className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-foreground">{report.driver_name}</div>
                      <div className="text-xs font-mono text-muted-foreground">
                        {report.vehicle_registration || 'Sanitation Fleet Truck'}
                      </div>
                      <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-0.5">
                        Reporting directly to Head of Operations
                      </div>
                    </div>
                  </div>
                </Card>
              ) : (
                <Card className="p-5 border-dashed border-border/80 text-center">
                  <Truck className="w-6 h-6 text-muted-foreground mx-auto mb-2" />
                  <div className="text-xs font-semibold text-foreground">Driver Dispatch Pending</div>
                  <p className="text-[11px] text-muted-foreground mt-1">
                    Head of Operations is reviewing this ticket to assign an available compactor driver.
                  </p>
                </Card>
              )}

              {/* Incident Details Summary */}
              <Card className="p-5 space-y-2.5 text-xs">
                <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-1">
                  Incident Information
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
                <div className="flex justify-between py-1 border-b border-border/60">
                  <span className="text-muted-foreground">Reporter Identity:</span>
                  <span className="font-medium text-foreground">100% Anonymous Citizen</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-muted-foreground">Notification Mode:</span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">In-App Live Alerts Only</span>
                </div>
              </Card>
            </div>

            {/* Right Column: Side-by-side Evidence Photos & Map */}
            <div className="lg:col-span-2 space-y-6">
              {/* Photo Evidence Pair */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Before Photo */}
                <Card className="overflow-hidden">
                  <div className="p-3 bg-secondary/50 border-b border-border text-xs font-semibold flex items-center justify-between">
                    <span>Citizen Incident Evidence</span>
                    <span className="text-[10px] text-muted-foreground font-mono">Stage 1: Before</span>
                  </div>
                  <img
                    src={
                      report.photo_url ||
                      generateWastePhotoSvg(
                        report.category_name || 'GENERAL',
                        report.report_number || 'CIVIC',
                        report.status || 'submitted'
                      )
                    }
                    alt="Original reported waste"
                    className="w-full h-56 object-cover"
                  />
                  <div className="p-3 text-xs text-muted-foreground leading-relaxed">
                    <strong className="text-foreground">Citizen Notes: </strong>
                    {report.description || 'Public waste overflow reported.'}
                  </div>
                </Card>

                {/* Driver Proof Photo */}
                {report.proof_photo_url ? (
                  <Card className="overflow-hidden border-emerald-500/40">
                    <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border-b border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center justify-between">
                      <span className="flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Driver Cleanup Proof
                      </span>
                      <span className="font-mono">{report.proof_weight_kg || '0'} kg collected</span>
                    </div>
                    <img
                      src={report.proof_photo_url}
                      alt="Driver cleanup proof"
                      className="w-full h-56 object-cover"
                    />
                    <div className="p-3 text-xs text-muted-foreground leading-relaxed">
                      <strong className="text-foreground">Driver Report: </strong>
                      {report.proof_notes || 'Perimeter swept and sanitized by municipal crew.'}
                    </div>
                  </Card>
                ) : (
                  <Card className="p-6 flex flex-col items-center justify-center text-center border-dashed border-border bg-card/40 min-h-[260px]">
                    <div className="p-3 rounded-2xl bg-secondary text-muted-foreground mb-3">
                      <Truck className="w-8 h-8" />
                    </div>
                    <h4 className="text-sm font-semibold text-foreground">Driver Cleanup Proof Pending</h4>
                    <p className="text-xs text-muted-foreground mt-1 max-w-xs leading-relaxed">
                      When the driver completes the on-site clearance, geotagged proof photographs and collected waste weight in kg will be published here.
                    </p>
                  </Card>
                )}
              </div>

              {/* Geotagged Map Location */}
              <Card className="overflow-hidden">
                <div className="p-3 bg-secondary/50 border-b border-border flex items-center justify-between text-xs font-semibold">
                  <span className="flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-primary" /> Incident Location: {report.address_description}
                  </span>
                  <span className="font-mono text-muted-foreground">
                    {lat.toFixed(5)}, {lng.toFixed(5)}
                  </span>
                </div>
                <MapView
                  center={[lat, lng]}
                  zoom={16}
                  markers={mapMarker}
                  className="h-72 w-full"
                />
              </Card>

              {/* Chronological Audit Log */}
              {report.history && report.history.length > 0 && (
                <Card className="p-5">
                  <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">
                    Cryptographic Operations History
                  </div>
                  <div className="space-y-2 text-xs">
                    {report.history.map((h, i) => (
                      <div
                        key={i}
                        className="flex flex-col sm:flex-row sm:items-center justify-between py-2 border-b border-border/50 gap-1"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] text-muted-foreground">
                            {formatDate(h.created_at)}
                          </span>
                          <span className="font-semibold text-foreground">
                            Transitioned to <strong className="uppercase text-primary">{h.new_status}</strong>
                          </span>
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {h.changed_by_name ? `By ${h.changed_by_name} (${h.changed_by_role || 'Operations'})` : 'System Verified'}
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

