import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix Leaflet's default icon path issue in Vite
const createCustomIcon = (color: string = '#10B981') => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 36" width="24" height="36">
    <path fill="${color}" stroke="#FFFFFF" stroke-width="1.5" d="M12 0C5.373 0 0 5.373 0 12c0 9 12 24 12 24s12-15 12-24c0-6.627-5.373-12-12-12z"/>
    <circle cx="12" cy="12" r="5" fill="#FFFFFF"/>
  </svg>`;

  return L.icon({
    iconUrl: `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`,
    iconSize: [24, 36],
    iconAnchor: [12, 36],
    popupAnchor: [0, -32],
  });
};

export interface MapMarker {
  id: string;
  latitude: number;
  longitude: number;
  title: string;
  category?: string;
  color?: string;
  status?: string;
  popupContent?: React.ReactNode | string;
  onClick?: () => void;
}

interface MapViewProps {
  center?: [number, number];
  zoom?: number;
  markers?: MapMarker[];
  className?: string;
  interactive?: boolean;
}

export const MapView: React.FC<MapViewProps> = ({
  center = [12.9352, 77.6245], // Bengaluru Central
  zoom = 13,
  markers = [],
  className = 'h-64 md:h-80 w-full rounded-xl',
  interactive = true,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    if (!mapRef.current) {
      const map = L.map(containerRef.current, {
        zoomControl: interactive,
        dragging: interactive,
        scrollWheelZoom: false,
      }).setView(center, zoom);

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map);

      markersLayerRef.current = L.layerGroup().addTo(map);
      mapRef.current = map;
    } else {
      mapRef.current.setView(center, zoom);
    }

    return () => {
      // Leave cleanup to unmount
    };
  }, [center[0], center[1], zoom, interactive]);

  // Update markers
  useEffect(() => {
    if (!mapRef.current || !markersLayerRef.current) return;

    markersLayerRef.current.clearLayers();

    markers.forEach((m) => {
      if (!m.latitude || !m.longitude) return;

      const icon = createCustomIcon(m.color || '#10B981');
      const marker = L.marker([m.latitude, m.longitude], { icon });

      if (typeof m.popupContent === 'string') {
        marker.bindPopup(m.popupContent);
      } else if (m.title) {
        marker.bindPopup(`
          <div style="font-family: system-ui; padding: 2px;">
            <strong style="font-size: 13px;">${m.title}</strong><br/>
            ${m.category ? `<span style="font-size: 11px; color: #64748b;">${m.category}</span><br/>` : ''}
            ${m.status ? `<span style="font-size: 11px; font-weight: 600;">Status: ${m.status.toUpperCase()}</span>` : ''}
          </div>
        `);
      }

      if (m.onClick) {
        marker.on('click', m.onClick);
      }

      markersLayerRef.current?.addLayer(marker);
    });
  }, [markers]);

  return (
    <div className={`relative overflow-hidden border border-border ${className}`}>
      <div ref={containerRef} className="h-full w-full" />
    </div>
  );
};

