import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';

type Hotspot = { latitude: number; longitude: number; report_count: number };
type Vehicle = {
  vehicle_number: string;
  current_latitude: number | null;
  current_longitude: number | null;
  is_stale: boolean;
};
type Bin = { bin_code: string; latitude: number; longitude: number; fill_level_percentage: number };
type Pin = { lat: number; lon: number; title: string; color: string; height: number };
async function loadCity(days: number) {
  const [areas, vehicles, bins] = await Promise.all([
    apiClient<{ hotspots: Hotspot[] }>('/analytics/hotspots?days=' + days),
    apiClient<Vehicle[]>('/vehicles/locations'),
    apiClient<Bin[]>('/bins?limit=100'),
  ]);
  const points: Pin[] = [];
  for (const h of areas.hotspots)
    points.push({
      lat: +h.latitude,
      lon: +h.longitude,
      title: h.report_count + ' reports',
      color: h.report_count >= 5 ? '#e76743' : '#e3a031',
      height: 12 + 90 * Math.sqrt(h.report_count / areas.hotspots[0].report_count),
    });
  for (const b of bins)
    points.push({
      lat: +b.latitude,
      lon: +b.longitude,
      title: b.bin_code + ' · ' + b.fill_level_percentage + '% full',
      color: '#168b69',
      height: 14,
    });
  for (const v of vehicles)
    if (v.current_latitude != null && v.current_longitude != null)
      points.push({
        lat: +v.current_latitude,
        lon: +v.current_longitude,
        title: v.vehicle_number + (v.is_stale ? ' · stale GPS' : ' · latest GPS'),
        color: v.is_stale ? '#79868d' : '#2563eb',
        height: 24,
      });
  return points;
}
// Local equirectangular projection, then rotate around vertical and tilt toward the viewer.
function project(points: Pin[], angle: number) {
  const lat = points.map((p) => p.lat),
    lon = points.map((p) => p.lon);
  const midLat = (Math.min(...lat) + Math.max(...lat)) / 2,
    midLon = (Math.min(...lon) + Math.max(...lon)) / 2;
  const local = points.map((p) => ({
    ...p,
    east: (p.lon - midLon) * Math.cos((midLat * Math.PI) / 180),
    south: midLat - p.lat,
  }));
  const scale = 280 / Math.max(0.0001, ...local.map((p) => Math.hypot(p.east, p.south)));
  const a = (angle * Math.PI) / 180;
  return local
    .map((p) => ({
      ...p,
      x: 350 + scale * (p.east * Math.cos(a) - p.south * Math.sin(a)),
      y: 267 + 0.54 * scale * (p.east * Math.sin(a) + p.south * Math.cos(a)),
    }))
    .sort((a, b) => a.y - b.y);
}
export default function CityView() {
  const [days, setDays] = useState(30),
    [angle, setAngle] = useState(0);
  const [selected, select] = useState('');
  const city = useQuery({
    queryKey: ['city-overview', days],
    queryFn: () => loadCity(days),
    refetchInterval: 30000,
  });
  const points = project(city.data ?? [], angle);
  const label = (p: Pin) => p.title + ' · ' + p.lat.toFixed(5) + ', ' + p.lon.toFixed(5);
  return (
    <section className="max-w-5xl mx-auto p-5 space-y-4">
      <h1 className="text-2xl font-bold">Collection activity</h1>
      <div className="flex flex-wrap gap-6 items-center">
        <label>
          Report history{' '}
          <select className="bg-background" value={days} onChange={(e) => setDays(+e.target.value)}>
            {[7, 30, 90, 180].map((n) => (
              <option key={n} value={n}>
                {n} days
              </option>
            ))}
          </select>
        </label>
        <label>
          Rotate{' '}
          <input
            aria-label="Rotate city"
            type="range"
            min="-180"
            max="180"
            value={angle}
            onChange={(e) => setAngle(+e.target.value)}
          />{' '}
          {angle}°
        </label>
      </div>
      <p className="text-sm">
        Amber and red columns show report counts. Green marks bins, blue marks vehicles and gray marks
        stale GPS. North is up at 0°.
      </p>
      {city.isError ? (
        <p role="alert">Could not load collection data.</p>
      ) : !points.length ? (
        <p>{city.isPending ? 'Loading…' : 'No locations recorded.'}</p>
      ) : (
        <svg
          viewBox="0 0 700 460"
          className="w-full rounded-2xl bg-secondary/50"
          aria-label="Rotatable 3D view of report hotspots, vehicles and bins"
        >
          <g
            transform={'translate(350 267) scale(1 .54) rotate(' + angle + ')'}
            stroke="currentColor"
            opacity=".13"
            fill="none"
          >
            {[70, 140, 210, 280].map((r) => (
              <circle key={r} r={r} />
            ))}
            <path d="M-300 0H300 M0 -300V300" />
            <text x="0" y="-300" textAnchor="middle" fill="currentColor">
              N
            </text>
          </g>
          {points.map((p, i) => (
            <g
              key={i}
              tabIndex={0}
              role="button"
              aria-label={label(p)}
              onFocus={() => select(label(p))}
              onClick={() => select(label(p))}
              onMouseEnter={() => select(label(p))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') select(label(p));
              }}
              transform={'translate(' + p.x + ' ' + p.y + ')'}
              className="cursor-pointer"
            >
              <title>{label(p)}</title>
              <ellipse rx="11" ry="5" opacity=".12" />
              <rect x="-7" width="14" height={p.height} y={-p.height} fill={p.color} />
              <rect width="7" height={p.height} y={-p.height} opacity=".18" />
              <ellipse cy={-p.height} rx="7" ry="4" fill={p.color} stroke="white" />
            </g>
          ))}
        </svg>
      )}
      <p role="status">
        {points.some((p) => label(p) === selected) ? selected : 'Select a location to see its details.'}
      </p>
      <p className="text-xs text-muted-foreground">
        Shows up to 100 report clusters, the first 100 bins, and vehicles with GPS coordinates.
      </p>
    </section>
  );
}
