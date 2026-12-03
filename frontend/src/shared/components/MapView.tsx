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
  onMove?: (position: {lat:number; lng:number}) => void;
  onClick?: () => void;
}

interface MapViewProps {
  center?: [number, number];
  zoom?: number;
  markers?: MapMarker[];
  className?: string;
  interactive?: boolean;
  fitMarkers?: boolean;
  onLocationSelect?: (position: { lat: number; lng: number }) => void;
}

export const MapView: React.FC<MapViewProps> = ({
  center = [12.9352, 77.6245], // Bengaluru Central
  zoom = 13,
  markers = [],
  className = 'h-64 md:h-80 w-full rounded-xl',
  interactive = true,
  fitMarkers = false,
  onLocationSelect,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const locationSelectRef = useRef(onLocationSelect);
  locationSelectRef.current = onLocationSelect;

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
      map.on('click', (event: L.LeafletMouseEvent) => {
        if (interactive) locationSelectRef.current?.(event.latlng.wrap());
      });
    } else {
      mapRef.current.setView(center, zoom);
    }
  }, [center[0], center[1], zoom, interactive]);

  useEffect(() => () => {
    mapRef.current?.remove();
    mapRef.current = null;
    markersLayerRef.current = null;
  }, []);

  // Update markers
  useEffect(() => {
    if (!mapRef.current || !markersLayerRef.current) return;

    markersLayerRef.current.clearLayers();

    const validMarkers = markers.filter(({ latitude, longitude }) =>
      Number.isFinite(latitude) && Math.abs(latitude) <= 90 &&
      Number.isFinite(longitude) && Math.abs(longitude) <= 180
    );
    validMarkers.forEach((m) => {

      const icon = createCustomIcon(m.color || '#10B981');
      const marker = L.marker([m.latitude, m.longitude], { icon, draggable: !!m.onMove });
      if (m.onMove) marker.on('dragend', () => m.onMove?.(marker.getLatLng().wrap()));

      if (typeof m.popupContent === 'string') {
        const popup = document.createElement('div');
        popup.textContent = m.popupContent;
        marker.bindPopup(popup);
      } else if (m.title) {
        const popup = document.createElement('div');
        const title = document.createElement('strong');
        title.textContent = m.title;
        popup.append(title);
        for (const line of [m.category, m.status && `Status: ${m.status.toUpperCase()}`]) {
          if (!line) continue;
          const detail = document.createElement('div');
          detail.textContent = line;
          popup.append(detail);
        }
        marker.bindPopup(popup);
      }

      if (m.onClick) {
        marker.on('click', m.onClick);
      }

      markersLayerRef.current?.addLayer(marker);
    });
    if (fitMarkers && validMarkers.length > 0) {
      const bounds = L.latLngBounds(validMarkers.map(({ latitude, longitude }) => L.latLng(latitude, longitude)));
      mapRef.current.fitBounds(bounds, { padding: [24, 24], maxZoom: zoom });
    }
  }, [fitMarkers, markers, zoom]);

  return (
    <div className={`relative isolate overflow-hidden border border-border ${className}`}>
      <div ref={containerRef} className="h-full w-full" />
    </div>
  );
};

