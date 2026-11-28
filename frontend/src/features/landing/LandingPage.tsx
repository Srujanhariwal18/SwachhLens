import { lazy, Suspense, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, ArrowUpRight, Camera, CircleCheck, MapPin, MapPinned, Newspaper, Recycle, Search, Trash2 } from 'lucide-react';
import { getPublicReportsFeed, getPublicStats } from '@/lib/api';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { formatDate } from '@/lib/utils';
import './landing.css';

const MapView = lazy(() => import('@/shared/components/MapView').then(module => ({ default: module.MapView })));

export function LandingPage() {
  const [kn, setKn] = useState(() => localStorage.getItem('cleancity_lang') === 'kn');
  const [showMap, setShowMap] = useState(false);
  useEffect(() => {
    const update = () => setKn(localStorage.getItem('cleancity_lang') === 'kn');
    window.addEventListener('language_changed', update);
    return () => window.removeEventListener('language_changed', update);
  }, []);
  const t = (en: string, kannada: string) => kn ? kannada : en;
  const stats = useQuery({ queryKey: ['public-stats'], queryFn: getPublicStats, staleTime: 60_000 });
  const feed = useQuery({ queryKey: ['reports-public-feed-recent'], queryFn: () => getPublicReportsFeed({ limit: 12 }), staleTime: 60_000 });
  const reports = feed.data?.items ?? [];
  const services = [
    { to: '/feed', icon: Newspaper, title: t('Neighborhood reports', 'ಸ್ಥಳೀಯ ವರದಿಗಳು'), detail: t('See what residents have reported and follow local cleanups.', 'ನಿಮ್ಮ ಪ್ರದೇಶದ ವರದಿಗಳು ಮತ್ತು ಸ್ವಚ್ಛತಾ ಪ್ರಗತಿಯನ್ನು ನೋಡಿ.'), tone: 'sage' },
    { to: '/bins', icon: Trash2, title: t('Smart bins', 'ಸ್ಮಾರ್ಟ್ ಬಿನ್‌ಗಳು'), detail: t('Find public bins and check how full they are.', 'ಸಾರ್ವಜನಿಕ ಬಿನ್‌ಗಳ ಸ್ಥಳ ಮತ್ತು ಭರ್ತಿ ಮಟ್ಟವನ್ನು ನೋಡಿ.'), tone: 'sand' },
    { to: '/categories', icon: Recycle, title: t('Waste guide', 'ತ್ಯಾಜ್ಯ ಮಾರ್ಗದರ್ಶಿ'), detail: t('Identify waste types and learn how to sort them.', 'ತ್ಯಾಜ್ಯದ ವಿಧಗಳು ಮತ್ತು ವಿಂಗಡಣೆ ಬಗ್ಗೆ ತಿಳಿಯಿರಿ.'), tone: 'sky' },
  ];
  return <div className="city-home" lang={kn ? 'kn' : 'en'}>
    <section className="city-hero">
      <div className="city-intro">
        <p className="city-location"><MapPin size={15}/> {t('Bengaluru, Karnataka', 'ಬೆಂಗಳೂರು, ಕರ್ನಾಟಕ')}</p>
        <h1>{t('Cleaner streets.', 'ಸ್ವಚ್ಛ ಬೀದಿಗಳು.')}<br/><em>{t('Start here.', 'ಇಲ್ಲಿಂದ ಆರಂಭಿಸಿ.')}</em></h1>
        <p className="city-summary">{t('Spot waste on your street? Tell the city where it is and follow the cleanup. You can report without an account.', 'ನಿಮ್ಮ ಬೀದಿಯಲ್ಲಿ ತ್ಯಾಜ್ಯ ಕಂಡರೆ ಸ್ಥಳವನ್ನು ತಿಳಿಸಿ ಮತ್ತು ಸ್ವಚ್ಛತೆಯ ಪ್ರಗತಿಯನ್ನು ಗಮನಿಸಿ. ಖಾತೆ ಅಗತ್ಯವಿಲ್ಲ.')}</p>
        <div className="city-actions">
          <Link to="/report" className="city-cta"><Camera size={18}/>{t('Report an issue', 'ಸಮಸ್ಯೆ ವರದಿ ಮಾಡಿ')}</Link>
          <Link to="/track" className="city-ghost"><Search size={16}/>{t('Track a report', 'ವರದಿಯನ್ನು ಟ್ರ್ಯಾಕ್ ಮಾಡಿ')}</Link>
        </div>
      </div>
    </section>

    <section className="city-section" aria-labelledby="services">
      <div className="city-heading"><h2 id="services">{t('City services', 'ನಗರ ಸೇವೆಗಳು')}</h2>
        <Link to="/how-it-works">{t('How it works', 'ಇದು ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ')} <ArrowRight size={16}/></Link></div>
      <div className="city-services">{services.map(({ to, title, detail, icon: Icon, tone }) =>
        <Link key={to} to={to} className="city-service">
          <div className="city-service-top"><span className={`city-icon ${tone}`}><Icon size={23}/></span><ArrowUpRight size={18}/></div>
          <h3>{title}</h3><p>{detail}</p>
        </Link>)}</div>
    </section>

    <section className="city-section" aria-labelledby="activity">
      <div className="city-heading"><h2 id="activity">{t('Cleanup activity', 'ಸ್ವಚ್ಛತಾ ಚಟುವಟಿಕೆ')}</h2><button type="button" aria-expanded={showMap} onClick={() => setShowMap(!showMap)}><MapPinned size={17}/>{showMap ? t('Hide map', 'ನಕ್ಷೆ ಮರೆಮಾಡಿ') : t('Show map', 'ನಕ್ಷೆ ತೋರಿಸಿ')}</button></div>
      <div className="city-activity"><div className="city-impact"><CircleCheck size={28}/><strong>{stats.data?.resolved_reports_count?.toLocaleString(kn ? 'kn-IN' : 'en-IN') ?? '—'}</strong><span>{t('Resolved reports', 'ಪರಿಹರಿಸಿದ ವರದಿಗಳು')}</span></div>
      <div className="city-list">
        {feed.isLoading ? <p role="status">{t('Loading reports…', 'ವರದಿಗಳು ಲೋಡ್ ಆಗುತ್ತಿವೆ…')}</p> : feed.isError ? <p role="status">{t('Reports are unavailable.', 'ವರದಿಗಳು ಲಭ್ಯವಿಲ್ಲ.')} <button onClick={() => void feed.refetch()}>{t('Try again', 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ')}</button></p> : !reports.length ? <p>{t('No reports yet.', 'ಇನ್ನೂ ವರದಿಗಳಿಲ್ಲ.')}</p> : reports.slice(0,3).map(report =>
          <Link key={report.id} to={`/track/${encodeURIComponent(report.report_number)}`}><div><strong>{report.address_description || report.category_name}</strong><small>{report.category_name} · {formatDate(report.created_at)}</small></div><StatusBadge status={report.status}/></Link>)}
      </div></div>
      {showMap && <div className="city-map"><Suspense fallback={<p>{t('Loading map…', 'ನಕ್ಷೆ ಲೋಡ್ ಆಗುತ್ತಿದೆ…')}</p>}><MapView center={[12.9716,77.5946]} zoom={12} className="h-80 w-full" markers={reports.filter(r => Number.isFinite(r.latitude) && Number.isFinite(r.longitude)).map(r => ({ id:r.id, latitude:r.latitude, longitude:r.longitude, title:r.address_description, category:r.category_name, status:r.status }))}/></Suspense></div>}
    </section>
    <footer className="city-footer"><strong>CleanCity</strong><Link to="/sign-in">{t('Staff sign in', 'ಸಿಬ್ಬಂದಿ ಲಾಗಿನ್')} <ArrowUpRight size={15}/></Link></footer>
  </div>;
}
