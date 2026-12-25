import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Compass, RefreshCw } from 'lucide-react';
import { apiClient } from '@/lib/api/client';
import { Card } from '@/shared/ui/Card';
import { Button } from '@/shared/ui/Button';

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
  const maxCount = Math.max(1, areas.hotspots[0]?.report_count || 1);
  for (const h of areas.hotspots) {
    points.push({
      lat: +h.latitude,
      lon: +h.longitude,
      title: h.report_count + ' reports',
      color: h.report_count >= 5 ? '#EF4444' : '#F59E0B',
      height: 12 + 90 * Math.sqrt(h.report_count / maxCount),
    });
  }
  for (const b of bins) {
    points.push({
      lat: +b.latitude,
      lon: +b.longitude,
      title: b.bin_code + ' · ' + b.fill_level_percentage + '% full',
      color: '#16A34A',
      height: 14,
    });
  }
  for (const v of vehicles) {
    if (v.current_latitude != null && v.current_longitude != null) {
      points.push({
        lat: +v.current_latitude,
        lon: +v.current_longitude,
        title: v.vehicle_number + (v.is_stale ? ' · stale GPS' : ' · latest GPS'),
        color: v.is_stale ? '#64748B' : '#3B82F6',
        height: 24,
      });
    }
  }
  return points;
}

function project(points: Pin[], angle: number) {
  if (!points.length) return [];
  const lat = points.map((p) => p.lat);
  const lon = points.map((p) => p.lon);
  const midLat = (Math.min(...lat) + Math.max(...lat)) / 2;
  const midLon = (Math.min(...lon) + Math.max(...lon)) / 2;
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
  const [days, setDays] = useState(30);
  const [angle, setAngle] = useState(0);
  const [selected, select] = useState('');

  const city = useQuery({
    queryKey: ['city-overview', days],
    queryFn: () => loadCity(days),
    refetchInterval: 30000,
  });

  const points = project(city.data ?? [], angle);
  const label = (p: Pin) => `${p.title} · ${p.lat.toFixed(5)}, ${p.lon.toFixed(5)}`;

  return (
    <section className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-border/60">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-primary flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5" /> Spatial Telemetry
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight font-display">
            3D Collection Activity View
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Real coordinates from hotspots, smart bins, and vehicle GPS pings (no simulated movement).
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => void city.refetch()} className="gap-1.5">
          <RefreshCw className={`w-3.5 h-3.5 ${city.isFetching ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      <Card className="p-4 flex flex-wrap gap-6 items-center text-sm">
        <label className="flex items-center gap-2 font-medium">
          <span>Report history</span>
          <select
            className="h-9 px-3 rounded-xl border border-border bg-card text-foreground text-xs"
            value={days}
            onChange={(e) => setDays(+e.target.value)}
          >
            {[7, 30, 90, 180].map((n) => (
              <option key={n} value={n}>
                {n} days
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 font-medium">
          <span>Rotate</span>
          <input
            aria-label="Rotate city"
            type="range"
            min="-180"
            max="180"
            value={angle}
            onChange={(e) => setAngle(+e.target.value)}
            className="accent-[#16A34A]"
          />
          <span className="font-mono text-xs text-muted-foreground w-10">{angle}°</span>
        </label>
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground ml-auto">
          <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#EF4444]" />Critical</span>
          <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" />Hotspot</span>
          <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#16A34A]" />Bin</span>
          <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#3B82F6]" />Vehicle</span>
          <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#64748B]" />Stale GPS</span>
        </div>
      </Card>

      <Card className="p-4 overflow-hidden">
        {city.isError ? (
          <p role="alert" className="py-12 text-center text-sm text-rose-600">
            Could not load collection data.
          </p>
        ) : !points.length ? (
          <p className="py-12 text-center text-sm text-muted-foreground">
            {city.isPending ? 'Loading live spatial coordinates…' : 'No locations recorded.'}
          </p>
        ) : (
          <svg
            viewBox="0 0 700 460"
            className="w-full rounded-2xl bg-secondary/40 border border-border/50"
            aria-label="Rotatable 3D view of report hotspots, vehicles and bins"
          >
            <g
              transform={`translate(350 267) scale(1 .54) rotate(${angle})`}
              stroke="currentColor"
              opacity=".14"
              fill="none"
            >
              {[70, 140, 210, 280].map((r) => (
                <circle key={r} r={r} />
              ))}
              <path d="M-300 0H300 M0 -300V300" />
              <text x="0" y="-300" textAnchor="middle" fill="currentColor" fontSize="14" fontWeight="700">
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
                transform={`translate(${p.x} ${p.y})`}
                className="cursor-pointer focus:outline-none"
              >
                <title>{label(p)}</title>
                <ellipse rx="11" ry="5" opacity=".14" />
                <rect x="-7" width="14" height={p.height} y={-p.height} fill={p.color} rx="2" />
                <rect width="7" height={p.height} y={-p.height} opacity=".16" />
                <ellipse cy={-p.height} rx="7" ry="4" fill={p.color} stroke="white" />
              </g>
            ))}
          </svg>
        )}

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <p role="status" className="font-mono font-medium text-foreground">
            {points.some((p) => label(p) === selected) ? selected : 'Select or hover a column to inspect coordinates.'}
          </p>
          <span className="text-muted-foreground">Up to 100 clusters, 100 bins, and active GPS vehicles.</span>
        </div>
      </Card>
    </section>
  );
}
