import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Button } from '@/shared/ui/Button';
import { Navigation, MapPin } from 'lucide-react';

const pinSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 36" width="28" height="42">
  <path fill="#EF4444" stroke="#7F1D1D" stroke-width="1.5" d="M12 0C5.373 0 0 5.373 0 12c0 9 12 24 12 24s12-15 12-24c0-6.627-5.373-12-12-12z"/>
  <circle cx="12" cy="12" r="5" fill="#FFFFFF"/>
</svg>`;

const pinIcon = L.icon({
  iconUrl: `data:image/svg+xml;utf8,${encodeURIComponent(pinSvg)}`,
  iconSize: [28, 42],
  iconAnchor: [14, 42],
  popupAnchor: [0, -36],
});

interface LocationPickerProps {
  initialLat?: number;
  initialLng?: number;
  onChange: (coords: { lat: number; lng: number; address?: string }) => void;
  className?: string;
}

export const LocationPicker: React.FC<LocationPickerProps> = ({
  initialLat = 12.9352,
  initialLng = 77.6245,
  onChange,
  className = 'h-72 w-full rounded-xl',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: initialLat,
    lng: initialLng,
  });
  const [locating, setLocating] = useState<boolean>(false);

  useEffect(() => {
    if (!containerRef.current) return;

    if (!mapRef.current) {
      const map = L.map(containerRef.current).setView([coords.lat, coords.lng], 15);

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map);

      const marker = L.marker([coords.lat, coords.lng], {
        icon: pinIcon,
        draggable: true,
      }).addTo(map);

      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        setCoords({ lat: pos.lat, lng: pos.lng });
        onChange({ lat: pos.lat, lng: pos.lng });
      });

      map.on('click', (e: L.LeafletMouseEvent) => {
        marker.setLatLng(e.latlng);
        setCoords({ lat: e.latlng.lat, lng: e.latlng.lng });
        onChange({ lat: e.latlng.lat, lng: e.latlng.lng });
      });

      mapRef.current = map;
      markerRef.current = marker;
    }
  }, []);

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser');
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const newCoords = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        };
        setCoords(newCoords);
        if (mapRef.current && markerRef.current) {
          mapRef.current.setView([newCoords.lat, newCoords.lng], 16);
          markerRef.current.setLatLng([newCoords.lat, newCoords.lng]);
        }
        onChange(newCoords);
        setLocating(false);
      },
      (err) => {
        console.warn('Geolocation error', err);
        setLocating(false);
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  return (
    <div className="space-y-2">
      <div className={`relative overflow-hidden border border-border shadow-xs ${className}`}>
        <div ref={containerRef} className="h-full w-full" />
        <div className="absolute top-3 right-3 z-20">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={handleUseCurrentLocation}
            isLoading={locating}
            className="bg-card/90 backdrop-blur-xs text-foreground shadow-sm hover:bg-card flex items-center gap-1.5"
          >
            <Navigation className="h-3.5 w-3.5 text-primary" />
            <span>Use My GPS</span>
          </Button>
        </div>
      </div>
      <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
        <span className="flex items-center gap-1">
          <MapPin className="h-3.5 w-3.5 text-primary" /> Drag pin or tap map to adjust location
        </span>
        <span className="font-mono font-medium text-foreground">
          {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
        </span>
      </div>
    </div>
  );
};

