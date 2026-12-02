import { lazy, Suspense, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, ArrowUpRight, Camera, CircleCheck, MapPin, MapPinned, Newspaper, Recycle, Search, Trash2 } from 'lucide-react';
import { getPublicReportsFeed } from '@/lib/api';
import { formatDate } from '@/lib/utils';
import './landing.css';
import { CityStory, FeatureJourney } from './CityStory';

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
  const feed = useQuery({
    queryKey: ['cleanup-activity', 'resolved'],
    queryFn: () => getPublicReportsFeed({ status: 'resolved', sort: 'resolved_at', limit: 3 }),
    staleTime: 0,
  });
  const reports = feed.data?.items ?? [];
  const markers = reports
    .filter(({ latitude, longitude }) =>
      Number.isFinite(latitude) && Math.abs(latitude) <= 90 &&
      Number.isFinite(longitude) && Math.abs(longitude) <= 180
    )
    .map(report => ({
      id: report.id,
      latitude: report.latitude,
      longitude: report.longitude,
      title: report.address_description || report.report_number,
    }));
  const services = [
    { to: '/feed', icon: Newspaper, title: t('Neighborhood reports', 'ಸ್ಥಳೀಯ ವರದಿಗಳು'), detail: t('See what residents have reported and follow local cleanups.', 'ನಿಮ್ಮ ಪ್ರದೇಶದ ವರದಿಗಳು ಮತ್ತು ಸ್ವಚ್ಛತಾ ಪ್ರಗತಿಯನ್ನು ನೋಡಿ.'), tone: 'sage' },
    { to: '/bins', icon: Trash2, title: t('Smart bins', 'ಸ್ಮಾರ್ಟ್ ಬಿನ್‌ಗಳು'), detail: t('Find public bins and check how full they are.', 'ಸಾರ್ವಜನಿಕ ಬಿನ್‌ಗಳ ಸ್ಥಳ ಮತ್ತು ಭರ್ತಿ ಮಟ್ಟವನ್ನು ನೋಡಿ.'), tone: 'sand' },
    { to: '/categories', icon: Recycle, title: t('Waste guide', 'ತ್ಯಾಜ್ಯ ಮಾರ್ಗದರ್ಶಿ'), detail: t('Identify waste types and learn how to sort them.', 'ತ್ಯಾಜ್ಯದ ವಿಧಗಳು ಮತ್ತು ವಿಂಗಡಣೆ ಬಗ್ಗೆ ತಿಳಿಯಿರಿ.'), tone: 'sky' },
  ];
  return <div className="city-home" lang={kn ? 'kn' : 'en'}>
    <section className="city-hero">
      <div className="city-intro">
        <p className="city-location"><MapPin size={15}/> {t('Bengaluru, Karnataka', 'ಬೆಂಗಳೂರು, ಕರ್ನಾಟಕ')}</p>
        <h1>{t('Your street.', 'ಸ್ವಚ್ಛ ಬೀದಿಗಳು.')}<br/><em>{t('Our responsibility.', 'ಇಲ್ಲಿಂದ ಆರಂಭಿಸಿ.')}</em></h1>
        <p className="city-summary">{t('Spot waste on your street? Tell the city where it is and follow the cleanup. You can report without an account.', 'ನಿಮ್ಮ ಬೀದಿಯಲ್ಲಿ ತ್ಯಾಜ್ಯ ಕಂಡರೆ ಸ್ಥಳವನ್ನು ತಿಳಿಸಿ ಮತ್ತು ಸ್ವಚ್ಛತೆಯ ಪ್ರಗತಿಯನ್ನು ಗಮನಿಸಿ. ಖಾತೆ ಅಗತ್ಯವಿಲ್ಲ.')}</p>
        <div className="city-actions">
          <Link to="/report" className="city-cta"><Camera size={18}/>{t('Report an issue', 'ಸಮಸ್ಯೆ ವರದಿ ಮಾಡಿ')}</Link>
          <Link to="/track" className="city-ghost"><Search size={16}/>{t('Track a report', 'ವರದಿಯನ್ನು ಟ್ರ್ಯಾಕ್ ಮಾಡಿ')}</Link>
        </div>
      </div>
      <CityStory />
    </section>
    <FeatureJourney kn={kn} />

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
      <div className="city-heading">
        <h2 id="activity">{t('Cleanup activity', 'ಸ್ವಚ್ಛತಾ ಚಟುವಟಿಕೆ')}</h2>
        {markers.length > 0 && (
          <button type="button" aria-expanded={showMap} onClick={() => setShowMap(open => !open)}>
            <MapPinned size={17}/>{showMap ? t('Hide map', 'ನಕ್ಷೆ ಮರೆಮಾಡಿ') : t('Show map', 'ನಕ್ಷೆ ತೋರಿಸಿ')}
          </button>
        )}
      </div>
      {feed.data ? (
        <div className="city-activity">
          <div className="city-impact">
            <CircleCheck size={28}/>
            <strong>{feed.data.pagination.total.toLocaleString(kn ? 'kn-IN' : 'en-IN')}</strong>
            <span>{t('Resolved reports', 'ಪರಿಹರಿಸಿದ ವರದಿಗಳು')}</span>
          </div>
          <div className="city-list">
            {reports.length === 0 && <p>{t('No cleanups have been marked resolved yet.', 'ಇನ್ನೂ ಯಾವುದೇ ವರದಿ ಪರಿಹಾರಗೊಂಡಿಲ್ಲ.')}</p>}
            {reports.map(report => (
              <Link key={report.id} to={`/track/${encodeURIComponent(report.report_number)}`}>
                <div>
                  <strong>{report.address_description || report.category_name || report.report_number}</strong>
                  <small>{report.resolved_at ? t('Resolved', 'ಪರಿಹರಿಸಲಾಗಿದೆ') : t('Reported', 'ವರದಿ ಮಾಡಲಾಗಿದೆ')} · {formatDate(report.resolved_at || report.created_at)}</small>
                </div>
                <ArrowUpRight size={17} aria-hidden="true" className="shrink-0"/>
              </Link>
            ))}
          </div>
        </div>
      ) : (
        <div className="city-list" role="status">
          {feed.isError ? <p>{t('Cleanup activity is unavailable.', 'ಸ್ವಚ್ಛತಾ ಚಟುವಟಿಕೆಯ ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ.')} <button type="button" onClick={() => void feed.refetch()}>{t('Try again', 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ')}</button></p>
            : <p>{t('Loading cleanup activity…', 'ಸ್ವಚ್ಛತಾ ಮಾಹಿತಿ ಲೋಡ್ ಆಗುತ್ತಿದೆ…')}</p>}
        </div>
      )}
      {showMap && markers.length > 0 && (
        <div className="city-map">
          <Suspense fallback={<p>{t('Loading map…', 'ನಕ್ಷೆ ಲೋಡ್ ಆಗುತ್ತಿದೆ…')}</p>}>
            <MapView center={[markers[0].latitude, markers[0].longitude]} zoom={12} className="h-80 w-full" markers={markers} fitMarkers/>
          </Suspense>
        </div>
      )}
    </section>
    <footer className="city-footer"><strong>CleanCity</strong><Link to="/sign-in">{t('Staff sign in', 'ಸಿಬ್ಬಂದಿ ಲಾಗಿನ್')} <ArrowUpRight size={15}/></Link></footer>
  </div>;
}
