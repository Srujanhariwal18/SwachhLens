import { lazy, Suspense, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Bell,
  Camera,
  ChevronDown,
  CircleCheck,
  History,
  MapPin,
  MapPinned,
  Newspaper,
  Recycle,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Truck,
} from 'lucide-react';
import { getPublicReportsFeed } from '@/lib/api';
import { formatDate } from '@/lib/utils';
import './landing.css';
import { FeatureJourney } from './CityStory';
import type { CityStage } from '@/scene/HeroCity3D';

const HeroCity3D = lazy(() =>
  import('@/scene/HeroCity3D').then((m) => ({ default: m.HeroCity3D }))
);
const MapView = lazy(() =>
  import('@/shared/components/MapView').then((module) => ({ default: module.MapView }))
);

const FAQS = [
  {
    q: 'Do I need an account to report waste?',
    a: 'No. You can report waste directly from the Report Issue page with location details and an optional photo. Sign in when you want to support existing nearby reports or access municipal operations.',
  },
  {
    q: 'How is cleanup verified?',
    a: 'On-site cleanup photographs are reviewed by a municipal administrator before a report is marked Resolved. Initial acceptance does not count as final cleanup approval.',
  },
  {
    q: 'Can I track my complaint status?',
    a: 'Yes. Every submitted report generates a tracking ticket number that you can look up anytime on the Track page.',
  },
  {
    q: 'How does the smart bin and waste guide help?',
    a: 'Use the Smart Bins map to inspect public bin fill levels and the Waste Guide to sort organic, dry recyclable, construction, general, and hazardous waste properly.',
  },
];

export function LandingPage() {
  const [kn, setKn] = useState(() => localStorage.getItem('cleancity_lang') === 'kn');
  const [showCity, setShowCity] = useState(() => {
    const connection = (navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }).connection;
    return !connection?.saveData && !['slow-2g', '2g', '3g'].includes(connection?.effectiveType ?? '')
      && !window.matchMedia('(max-width: 768px), (prefers-reduced-motion: reduce)').matches;
  });
  const [showMap, setShowMap] = useState(false);
  const [activeStage, setActiveStage] = useState<CityStage | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    const update = () => setKn(localStorage.getItem('cleancity_lang') === 'kn');
    window.addEventListener('language_changed', update);
    return () => window.removeEventListener('language_changed', update);
  }, []);

  const t = (en: string, kannada: string) => (kn ? kannada : en);

  const feed = useQuery({
    queryKey: ['cleanup-activity', 'resolved'],
    queryFn: () => getPublicReportsFeed({ status: 'resolved', sort: 'resolved_at', limit: 3 }),
    staleTime: 0,
  });

  const reports = feed.data?.items ?? [];
  const markers = reports
    .filter(
      ({ latitude, longitude }) =>
        Number.isFinite(latitude) &&
        Math.abs(latitude) <= 90 &&
        Number.isFinite(longitude) &&
        Math.abs(longitude) <= 180
    )
    .map((report) => ({
      id: report.id,
      latitude: report.latitude,
      longitude: report.longitude,
      title: report.address_description || report.report_number,
    }));

  const services = [
    {
      to: '/feed',
      icon: Newspaper,
      title: t('Neighborhood reports', 'ಸ್ಥಳೀಯ ವರದಿಗಳು'),
      detail: t(
        'See what residents have reported and follow verified local cleanups.',
        'ನಿಮ್ಮ ಪ್ರದೇಶದ ವರದಿಗಳು ಮತ್ತು ಸ್ವಚ್ಛತಾ ಪ್ರಗತಿಯನ್ನು ನೋಡಿ.'
      ),
      tone: 'sage',
    },
    {
      to: '/bins',
      icon: Trash2,
      title: t('Smart bins', 'ಸ್ಮಾರ್ಟ್ ಬಿನ್‌ಗಳು'),
      detail: t(
        'Find public bins and check fill level status across the city.',
        'ಸಾರ್ವಜನಿಕ ಬಿನ್‌ಗಳ ಸ್ಥಳ ಮತ್ತು ಭರ್ತಿ ಮಟ್ಟವನ್ನು ನೋಡಿ.'
      ),
      tone: 'sand',
    },
    {
      to: '/categories',
      icon: Recycle,
      title: t('Waste guide', 'ತ್ಯಾಜ್ಯ ಮಾರ್ಗದರ್ಶಿ'),
      detail: t(
        'Identify waste types and learn how to sort them responsibly.',
        'ತ್ಯಾಜ್ಯದ ವಿಧಗಳು ಮತ್ತು ವಿಂಗಡಣೆ ಬಗ್ಗೆ ತಿಳಿಯಿರಿ.'
      ),
      tone: 'sky',
    },
  ];

  const features = [
    { icon: MapPin, title: t('GPS waste reporting', 'GPS ತ್ಯಾಜ್ಯ ವರದಿ'), desc: 'Pin exact coordinates with reverse geocoding and manual adjustment.' },
    { icon: Search, title: t('Real-time tracking', 'ನೇರ ಟ್ರ್ಯಾಕಿಂಗ್'), desc: 'Check live complaint progress using your server-generated ticket ID.' },
    { icon: Sparkles, title: t('Smart photo guidance', 'ಸ್ಮಾರ್ಟ್ ಫೋಟೋ ಸಲಹೆ'), desc: 'Optional waste classification tips help residents select the right category.' },
    { icon: Camera, title: t('Photographic proof', 'ಫೋಟೋ ಸಾಕ್ಷಿ'), desc: 'Cleanup evidence is uploaded and audited before marking issues resolved.' },
    { icon: Truck, title: t('Fleet telemetry', 'ವಾಹನ ಮೇಲ್ವಿಚಾರಣೆ'), desc: 'Monitor real registered collection vehicle locations and stale GPS flags.' },
    { icon: BarChart3, title: t('Operational analytics', 'ವಿಶ್ಲೇಷಣಾ ವರದಿ'), desc: 'Track status breakdowns, triage priorities, and export compliance CSVs.' },
    { icon: Bell, title: t('Live notifications', 'ನೇರ ಸೂಚನೆಗಳು'), desc: 'In-app updates keep officers and residents informed of status changes.' },
    { icon: History, title: t('Transparent audit trail', 'ಪಾರದರ್ಶಕ ಆಡಿಟ್'), desc: 'Every status change and rejection reason is recorded chronologically.' },
  ];

  return (
    <div className="city-home" lang={kn ? 'kn' : 'en'}>
      {/* Split-Screen Hero with Interactive 3D Smart City */}
      <section className="city-hero">
        <div className="city-intro">
          <div className="city-badge">
            <span className="city-badge-dot" />
            <span>{t('Smart City Waste Management', 'ಸ್ಮಾರ್ಟ್ ಸಿಟಿ ತ್ಯಾಜ್ಯ ನಿರ್ವಹಣೆ')}</span>
          </div>

          <h1>
            {t('Cleaner Cities.', 'ಸ್ವಚ್ಛ ನಗರಗಳು.')}
            <br />
            <em>{t('Smarter Waste Management.', 'ಸ್ಮಾರ್ಟ್ ತ್ಯಾಜ್ಯ ನಿರ್ವಹಣೆ.')}</em>
          </h1>

          <p className="city-summary">
            {t(
              'Report waste issues, monitor collection progress and verify cleanups through one transparent municipal platform.',
              'ಒಂದು ಪಾರದರ್ಶಕ ನಗರಪಾಲಿಕೆ ವೇದಿಕೆಯ ಮೂಲಕ ತ್ಯಾಜ್ಯ ಸಮಸ್ಯೆಗಳನ್ನು ವರದಿ ಮಾಡಿ, ಸಂಗ್ರಹಣೆ ಪ್ರಗತಿಯನ್ನು ಗಮನಿಸಿ ಮತ್ತು ಸ್ವಚ್ಛತೆಯನ್ನು ದೃಢೀಕರಿಸಿ.'
            )}
          </p>

          <div className="city-actions">
            <Link to="/report" className="city-cta">
              <Camera size={17} />
              {t('Report Waste', 'ತ್ಯಾಜ್ಯ ವರದಿ ಮಾಡಿ')}
            </Link>
            <Link to="/feed" className="city-ghost">
              <MapPinned size={16} />
              {t('Explore Live Feed', 'ನೇರ ವರದಿಗಳನ್ನು ನೋಡಿ')}
            </Link>
          </div>

          <p className="city-tagline">
            <ShieldCheck size={15} className="text-primary" />
            <span>{t('Report waste. Track collection. Verify cleanliness.', 'ತ್ಯಾಜ್ಯ ವರದಿ ಮಾಡಿ. ಸಂಗ್ರಹಣೆ ಟ್ರ್ಯಾಕ್ ಮಾಡಿ. ಸ್ವಚ್ಛತೆ ದೃಢೀಕರಿಸಿ.')}</span>
          </p>
        </div>

        {showCity ? <Suspense
          fallback={
            <div className="h-[420px] rounded-3xl border border-border bg-secondary/40 animate-pulse" />
          }
        >
          <HeroCity3D activeStage={activeStage} />
        </Suspense> : (
          <button type="button" className="city-ghost justify-self-center" onClick={() => setShowCity(true)}>
            {t('Load interactive 3D city', '3D ನಗರವನ್ನು ನೋಡಿ')}
          </button>
        )}
      </section>

      {/* Live API-Driven Cleanup Activity */}
      <section className="city-section" aria-labelledby="activity">
        <div className="city-heading">
          <h2 id="activity">{t('Live cleanup activity', 'ಸ್ವಚ್ಛತಾ ಚಟುವಟಿಕೆ')}</h2>
          {markers.length > 0 && (
            <button type="button" aria-expanded={showMap} onClick={() => setShowMap((open) => !open)}>
              <MapPinned size={17} />
              {showMap ? t('Hide map', 'ನಕ್ಷೆ ಮರೆಮಾಡಿ') : t('Show map', 'ನಕ್ಷೆ ತೋರಿಸಿ')}
            </button>
          )}
        </div>
        {feed.data ? (
          <div className="city-activity">
            <div className="city-impact">
              <CircleCheck size={28} />
              <strong>{feed.data.pagination.total.toLocaleString(kn ? 'kn-IN' : 'en-IN')}</strong>
              <span>{t('Verified resolved reports', 'ಪರಿಹರಿಸಿದ ವರದಿಗಳು')}</span>
            </div>
            <div className="city-list">
              {reports.length === 0 && (
                <p>{t('No cleanups have been marked resolved yet.', 'ಇನ್ನೂ ಯಾವುದೇ ವರದಿ ಪರಿಹಾರಗೊಂಡಿಲ್ಲ.')}</p>
              )}
              {reports.map((report) => (
                <Link key={report.id} to={`/track/${encodeURIComponent(report.report_number)}`}>
                  <div>
                    <strong>{report.address_description || report.category_name || report.report_number}</strong>
                    <small>
                      {report.resolved_at ? t('Resolved', 'ಪರಿಹರಿಸಲಾಗಿದೆ') : t('Reported', 'ವರದಿ ಮಾಡಲಾಗಿದೆ')} ·{' '}
                      {formatDate(report.resolved_at || report.created_at)}
                    </small>
                  </div>
                  <ArrowUpRight size={17} aria-hidden="true" className="shrink-0" />
                </Link>
              ))}
            </div>
          </div>
        ) : (
          <div className="city-list" role="status">
            {feed.isError ? (
              <p>
                {t('Cleanup activity is unavailable.', 'ಸ್ವಚ್ಛತಾ ಚಟುವಟಿಕೆಯ ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ.')}{' '}
                <button type="button" onClick={() => void feed.refetch()}>
                  {t('Try again', 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ')}
                </button>
              </p>
            ) : (
              <p>{t('Loading cleanup activity…', 'ಸ್ವಚ್ಛತಾ ಮಾಹಿತಿ ಲೋಡ್ ಆಗುತ್ತಿದೆ…')}</p>
            )}
          </div>
        )}
        {showMap && markers.length > 0 && (
          <div className="city-map">
            <Suspense fallback={<p className="p-6 text-sm">{t('Loading map…', 'ನಕ್ಷೆ ಲೋಡ್ ಆಗುತ್ತಿದೆ…')}</p>}>
              <MapView
                center={[markers[0].latitude, markers[0].longitude]}
                zoom={12}
                className="h-80 w-full"
                markers={markers}
                fitMarkers
              />
            </Suspense>
          </div>
        )}
      </section>

      {/* Interactive 4-Stage Journey synced with 3D Smart City */}
      <FeatureJourney kn={kn} onStageChange={setActiveStage} />

      {/* City Services */}
      <section className="city-section" aria-labelledby="services">
        <div className="city-heading">
          <h2 id="services">{t('City services', 'ನಗರ ಸೇವೆಗಳು')}</h2>
          <Link to="/how-it-works">
            {t('How it works', 'ಇದು ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ')} <ArrowRight size={16} />
          </Link>
        </div>
        <div className="city-services">
          {services.map(({ to, title, detail, icon: Icon, tone }) => (
            <Link key={to} to={to} className="city-service">
              <div className="city-service-top">
                <span className={`city-icon ${tone}`}>
                  <Icon size={22} />
                </span>
                <ArrowUpRight size={18} />
              </div>
              <h3>{title}</h3>
              <p>{detail}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Platform Features */}
      <section className="city-section" aria-labelledby="features-heading">
        <div className="city-heading">
          <h2 id="features-heading">{t('Platform capabilities', 'ವೇದಿಕೆಯ ವೈಶಿಷ್ಟ್ಯಗಳು')}</h2>
          <Link to="/track">
            {t('Track a report', 'ವರದಿ ಟ್ರ್ಯಾಕ್ ಮಾಡಿ')} <ArrowRight size={16} />
          </Link>
        </div>
        <div className="city-features-grid">
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="city-feature-card">
                <span className="city-icon sage">
                  <Icon size={19} />
                </span>
                <h3>{f.title}</h3>
                <p>{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* FAQ */}
      <section className="city-faq" aria-labelledby="faq-heading">
        <h2 id="faq-heading" className="text-center font-display font-extrabold text-2xl sm:text-3xl mb-6">
          {t('Frequently asked questions', 'ಸಾಮಾನ್ಯ ಪ್ರಶ್ನೆಗಳು')}
        </h2>
        {FAQS.map((item, idx) => {
          const isOpen = openFaq === idx;
          return (
            <div key={item.q} className="city-faq-item">
              <button
                type="button"
                className="city-faq-btn"
                aria-expanded={isOpen}
                onClick={() => setOpenFaq(isOpen ? null : idx)}
              >
                <span>{item.q}</span>
                <ChevronDown size={17} className={`shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
              </button>
              {isOpen && <div className="city-faq-body">{item.a}</div>}
            </div>
          );
        })}
      </section>

      {/* CTA Banner */}
      <section className="my-10 rounded-3xl bg-gradient-to-br from-[#064E3B] to-[#071A14] text-white p-8 sm:p-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 border border-emerald-500/20">
        <div className="space-y-2 max-w-xl">
          <h2 className="font-display font-extrabold text-2xl sm:text-3xl">
            {t('Spotted an unserviced dustbin?', 'ತ್ಯಾಜ್ಯ ಸಮಸ್ಯೆ ಕಂಡುಬಂದಿದೆಯೇ?')}
          </h2>
          <p className="text-sm text-emerald-100/85">
            {t(
              'Submit a waste report in under a minute and track every step until municipal review confirms cleanup.',
              'ಒಂದು ನಿಮಿಷದಲ್ಲಿ ವರದಿ ಸಲ್ಲಿಸಿ ಮತ್ತು ಸ್ವಚ್ಛತೆ ದೃಢೀಕರಿಸುವವರೆಗೂ ಪ್ರತಿ ಹಂತವನ್ನು ಗಮನಿಸಿ.'
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link to="/report" className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-500 text-[#071A14] font-bold text-sm hover:bg-emerald-400 transition-colors">
            <Camera size={17} /> {t('Report Waste Now', 'ಈಗಲೇ ವರದಿ ಮಾಡಿ')}
          </Link>
          <Link to="/sign-in" className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-white/25 text-white font-semibold text-sm hover:bg-white/10 transition-colors">
            {t('Staff Sign In', 'ಸಿಬ್ಬಂದಿ ಲಾಗಿನ್')}
          </Link>
        </div>
      </section>

      <footer className="city-footer">
        <div>
          <strong className="font-display">CleanCity</strong>
          <span className="ml-2 text-xs text-muted-foreground">Public Waste Collection Monitoring System</span>
        </div>
        <div className="flex items-center gap-4 text-xs font-semibold">
          <Link to="/how-it-works">{t('How it works', 'ಕಾರ್ಯವಿಧಾನ')}</Link>
          <Link to="/bins">{t('Smart Bins', 'ಸ್ಮಾರ್ಟ್ ಬಿನ್‌ಗಳು')}</Link>
          <Link to="/sign-in">
            {t('Staff sign in', 'ಸಿಬ್ಬಂದಿ ಲಾಗಿನ್')} <ArrowUpRight size={14} />
          </Link>
        </div>
      </footer>
    </div>
  );
}
