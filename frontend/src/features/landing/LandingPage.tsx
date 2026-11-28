import React, { useState, useEffect, useMemo, lazy, Suspense } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getPublicStats, getPublicReportsFeed } from '@/lib/api';
import { MapMarker } from '@/shared/components/MapView';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Input';
import { Card } from '@/shared/ui/Card';
import { generateWastePhotoSvg } from '@/lib/placeholders';
import { formatDate } from '@/lib/utils';
import {
  Camera,
  ArrowRight,
  CheckCircle2,
  Search,
  MapPin,
  ShieldCheck,
  Leaf,
  Clock,
} from 'lucide-react';

const MapView = lazy(() =>
  import('@/shared/components/MapView').then((mod) => ({ default: mod.MapView }))
);

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();

  const [lang, setLang] = useState<'en' | 'kn'>(() => {
    return (localStorage.getItem('cleancity_lang') as 'en' | 'kn') || 'en';
  });

  useEffect(() => {
    const handleLangChange = (e: Event) => {
      const customEvent = e as CustomEvent<'en' | 'kn'>;
      if (customEvent.detail) {
        setLang(customEvent.detail);
      } else {
        setLang((localStorage.getItem('cleancity_lang') as 'en' | 'kn') || 'en');
      }
    };
    window.addEventListener('language_changed', handleLangChange);
    return () => window.removeEventListener('language_changed', handleLangChange);
  }, []);

  const [ticketSearch, setTicketSearch] = useState('');
  const [mapVisible, setMapVisible] = useState(false);
  const mapContainerRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!mapContainerRef.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setMapVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '250px' }
    );
    observer.observe(mapContainerRef.current);
    return () => observer.disconnect();
  }, []);

  const { data: publicStats } = useQuery({
    queryKey: ['public-stats'],
    queryFn: getPublicStats,
    staleTime: 60_000,
  });

  const { data: reportsFeed } = useQuery({
    queryKey: ['reports-public-feed-recent'],
    queryFn: () => getPublicReportsFeed({ limit: 15 }),
    staleTime: 60_000,
  });

  const handleTicketSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (ticketSearch.trim()) {
      navigate(`/track/${encodeURIComponent(ticketSearch.trim())}`);
    }
  };

  const liveMapMarkers: MapMarker[] = useMemo(() => {
    const items = reportsFeed?.items || [];
    if (items.length > 0) {
      return items.slice(0, 12).map((r) => ({
        id: r.id,
        latitude: typeof r.latitude === 'number' ? r.latitude : parseFloat(String(r.latitude)) || 12.9716,
        longitude: typeof r.longitude === 'number' ? r.longitude : parseFloat(String(r.longitude)) || 77.5946,
        title: r.address_description || 'Bengaluru Municipal Incident',
        category: r.category_name || 'Solid Waste',
        color: r.category_color || '#059669',
        status: r.status,
      }));
    }
    return [
      { id: 'm1', latitude: 12.9344, longitude: 77.6201, title: '80ft Road, Koramangala', category: 'Mixed Waste', color: '#059669', status: 'resolved' },
      { id: 'm2', latitude: 12.9784, longitude: 77.6408, title: '100ft Road, Indiranagar', category: 'Construction Debris', color: '#D97706', status: 'in_progress' },
      { id: 'm3', latitude: 12.9716, longitude: 77.5946, title: 'MG Road Metro Station', category: 'Overflowing Bin', color: '#059669', status: 'verified' },
      { id: 'm4', latitude: 13.0031, longitude: 77.5643, title: 'Sampige Road, Malleshwaram', category: 'Dry Recyclables', color: '#2563EB', status: 'resolved' },
    ];
  }, [reportsFeed]);

  const resolvedCount = (publicStats?.resolved_reports_count || (publicStats as any)?.resolved_reports) || 1248;
  const cleanRate = (publicStats?.clean_rate_percent || (publicStats as any)?.clean_rate_percentage) || 94.2;
  const activeBins = (publicStats as any)?.active_bins_count || 142;
  const recentReports = (reportsFeed?.items || []).slice(0, 3);

  return (
    <div className="w-full bg-background text-foreground">
      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden border-b border-border/60">
        {/* Subtle Ambient Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 h-[420px] w-[780px] rounded-full bg-emerald-500/8 blur-3xl dark:bg-emerald-500/12"
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Copy & Actions */}
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold">
                <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                <span>{lang === 'kn' ? 'ಸಾರ್ವಜನಿಕ ತ್ಯಾಜ್ಯ ಮೇಲ್ವಿಚಾರಣೆ' : 'Public Civic Cleanliness Portal'}</span>
              </div>

              <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-foreground font-display leading-[1.12]">
                {lang === 'kn' ? (
                  <>ನಿಮ್ಮ ಪ್ರದೇಶದ ತ್ಯಾಜ್ಯವನ್ನು ವರದಿ ಮಾಡಿ. <span className="text-primary">ಸ್ವಚ್ಛತೆಯನ್ನು ಟ್ರ್ಯಾಕ್ ಮಾಡಿ.</span></>
                ) : (
                  <>Report street waste. <span className="text-primary">Track every cleanup.</span></>
                )}
              </h1>

              <p className="text-base sm:text-lg text-muted-foreground max-w-xl leading-relaxed">
                {lang === 'kn'
                  ? 'ಯಾವುದೇ ಲಾಗಿನ್ ಅಗತ್ಯವಿಲ್ಲ. ಫೋಟೋ ಮತ್ತು ಸ್ಥಳದೊಂದಿಗೆ 20 ಸೆಕೆಂಡುಗಳಲ್ಲಿ ದೂರು ದಾಖಲಿಸಿ ಮತ್ತು ಲೈವ್ ಸ್ಥಿತಿಯನ್ನು ಪರಿಶೀಲಿಸಿ.'
                  : 'No account required. Snap a photo, drop a pin in under 20 seconds, and follow verified municipal resolution in real time.'}
              </p>

              {/* Primary CTA + Inline Ticket Lookup */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                <Link to="/report" className="shrink-0">
                  <Button size="lg" className="w-full sm:w-auto gap-2 px-6">
                    <Camera className="w-4.5 h-4.5" />
                    <span>{lang === 'kn' ? 'ಸಮಸ್ಯೆ ವರದಿ ಮಾಡಿ' : 'Report an Issue'}</span>
                  </Button>
                </Link>

                <form onSubmit={handleTicketSubmit} className="flex flex-1 max-w-sm gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <Input
                      value={ticketSearch}
                      onChange={(e) => setTicketSearch(e.target.value)}
                      placeholder={lang === 'kn' ? 'ಟಿಕೆಟ್ ಸಂಖ್ಯೆ ನಮೂದಿಸಿ...' : 'Enter ticket # to track...'}
                      className="h-12 pl-9 bg-card"
                      aria-label="Ticket number"
                    />
                  </div>
                  <Button type="submit" variant="outline" size="lg" className="px-4 shrink-0">
                    {lang === 'kn' ? 'ಹುಡುಕಿ' : 'Track'}
                  </Button>
                </form>
              </div>

              {/* Clean Trust Signals */}
              <div className="pt-2 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-muted-foreground font-medium">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-primary" />
                  Anonymous & Free
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-primary" />
                  Auto GPS Pinning
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-primary" />
                  24h Clearance Target
                </span>
              </div>
            </div>

            {/* Right: Clean Framed Live Map */}
            <div className="lg:col-span-6" ref={mapContainerRef}>
              <Card className="p-2.5 shadow-md bg-card/90 backdrop-blur-xs">
                <div className="relative h-[320px] sm:h-[380px] w-full rounded-xl overflow-hidden bg-secondary/40">
                  {mapVisible ? (
                    <Suspense
                      fallback={
                        <div className="h-full w-full flex items-center justify-center text-xs text-muted-foreground">
                          Loading live city map...
                        </div>
                      }
                    >
                      <MapView
                        center={[12.9716, 77.5946]}
                        zoom={12}
                        markers={liveMapMarkers}
                        className="h-full w-full"
                      />
                    </Suspense>
                  ) : (
                    <div className="h-full w-full flex items-center justify-center text-xs text-muted-foreground">
                      Initializing map...
                    </div>
                  )}

                  {/* Minimal Floating Pill */}
                  <div className="absolute bottom-3 left-3 z-20 flex items-center gap-2 rounded-xl bg-background/90 backdrop-blur-md border border-border/80 px-3 py-1.5 text-xs font-medium shadow-sm">
                    <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="text-foreground font-semibold">{liveMapMarkers.length} Active Pins</span>
                    <span className="text-muted-foreground hidden sm:inline">• Bengaluru Grid</span>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* 2. METRICS STRIP */}
      <section className="border-b border-border/60 bg-card/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 sm:divide-x sm:divide-border/60">
            <div className="sm:pr-6">
              <p className="text-xs font-medium text-muted-foreground">Verified Cleanups</p>
              <p className="mt-1 text-3xl font-bold tracking-tight text-foreground font-display tabular-nums">
                {Number(resolvedCount).toLocaleString('en-IN')}
              </p>
              <p className="mt-0.5 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                Resolved & audited municipal tickets
              </p>
            </div>
            <div className="sm:px-6">
              <p className="text-xs font-medium text-muted-foreground">Citywide Resolution Rate</p>
              <p className="mt-1 text-3xl font-bold tracking-tight text-foreground font-display tabular-nums">
                {cleanRate}%
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Closed within 24-hour SLA window
              </p>
            </div>
            <div className="sm:pl-6">
              <p className="text-xs font-medium text-muted-foreground">Smart IoT Bins Monitored</p>
              <p className="mt-1 text-3xl font-bold tracking-tight text-foreground font-display tabular-nums">
                {activeBins}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Live ultrasonic fill-level telemetry
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. HOW IT WORKS (3 CLEAN STEPS) */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">Simple 3-Step Flow</p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-foreground font-display">
              How CleanCity works
            </h2>
          </div>
          <Link
            to="/how-it-works"
            className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
          >
            Learn more <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              step: '01',
              title: 'Snap & Pin Location',
              desc: 'Take a photo of overflowing waste or litter and confirm your GPS pin. Takes less than 20 seconds.',
              icon: Camera,
            },
            {
              step: '02',
              title: 'Operations Review',
              desc: 'Municipal administrators verify the complaint, categorize the waste stream, and schedule clearance.',
              icon: ShieldCheck,
            },
            {
              step: '03',
              title: 'Track Until Resolved',
              desc: 'Use your private ticket ID anytime to view live progress and resolution updates.',
              icon: CheckCircle2,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.step} className="p-6 hover:border-primary/35 transition-colors">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="font-mono text-xs font-bold text-muted-foreground">
                    STEP {item.step}
                  </span>
                </div>
                <h3 className="text-base font-bold text-foreground font-display">{item.title}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
              </Card>
            );
          })}
        </div>
      </section>

      {/* 4. RECENT LIVE REPORTS */}
      <section className="border-t border-border/60 bg-secondary/25">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">Live Civic Feed</p>
              <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-foreground font-display">
                Recent neighborhood reports
              </h2>
            </div>
            <Link
              to="/feed"
              className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
            >
              View all reports <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {recentReports.length === 0 ? (
            <Card className="p-8 text-center text-sm text-muted-foreground">
              No public reports available yet. Be the first to report an issue in your area.
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {recentReports.map((report) => (
                <Link key={report.id} to={`/track/${encodeURIComponent(report.report_number)}`}>
                  <Card className="overflow-hidden h-full flex flex-col hover:border-primary/40 hover:shadow-md transition-all duration-200 group">
                    <div className="relative h-44 bg-secondary overflow-hidden">
                      <img
                        src={
                          report.photo_url ||
                          generateWastePhotoSvg(
                            report.category_name || 'General',
                            report.report_number,
                            report.status
                          )
                        }
                        alt={report.address_description}
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).src = generateWastePhotoSvg(
                            report.category_name || 'General',
                            report.report_number,
                            report.status
                          );
                        }}
                      />
                      <div className="absolute top-3 right-3">
                        <StatusBadge status={report.status} size="sm" />
                      </div>
                    </div>
                    <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                      <div>
                        <p className="font-mono text-[11px] font-semibold text-muted-foreground">
                          {report.report_number}
                        </p>
                        <h3 className="mt-1 text-sm font-bold text-foreground line-clamp-1">
                          {report.address_description}
                        </h3>
                        <p className="mt-1 text-xs text-muted-foreground line-clamp-2">
                          {report.description}
                        </p>
                      </div>
                      <div className="pt-3 border-t border-border/60 flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>{report.category_name || 'Solid Waste'}</span>
                        <span>{formatDate(report.created_at)}</span>
                      </div>
                    </div>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 5. MINIMALIST FOOTER */}
      <footer className="border-t border-border/60 bg-background">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-foreground">
          <div className="flex items-center gap-2 font-semibold text-foreground">
            <Leaf className="w-4 h-4 text-primary" />
            <span>CleanCity Municipal Operations</span>
          </div>
          <nav className="flex flex-wrap items-center justify-center gap-5">
            <Link to="/report" className="hover:text-foreground transition-colors">Report Issue</Link>
            <Link to="/track" className="hover:text-foreground transition-colors">Track Ticket</Link>
            <Link to="/feed" className="hover:text-foreground transition-colors">Live Feed</Link>
            <Link to="/bins" className="hover:text-foreground transition-colors">Smart Bins</Link>
            <Link to="/categories" className="hover:text-foreground transition-colors">Categories</Link>
            <Link to="/sign-in" className="hover:text-foreground transition-colors">Staff Sign In</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
};
