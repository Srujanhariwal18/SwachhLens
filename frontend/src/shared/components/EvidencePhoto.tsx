import React, { useState } from 'react';
import { cn } from '@/lib/utils';
import { MapPin, Calendar, ZoomIn, X } from 'lucide-react';

interface EvidencePhotoProps {
  src: string;
  alt: string;
  coordinates?: { lat: number; lng: number };
  wardName?: string;
  timestamp?: string;
  label?: string;
  className?: string;
  aspectRatio?: '4/3' | '16/9' | 'square';
}

export const EvidencePhoto: React.FC<EvidencePhotoProps> = ({
  src,
  alt,
  coordinates,
  wardName,
  timestamp,
  label,
  className,
  aspectRatio = '4/3',
}) => {
  const [isOpen, setIsOpen] = useState(false);

  const aspectClass = {
    '4/3': 'aspect-[4/3]',
    '16/9': 'aspect-[16/9]',
    'square': 'aspect-square',
  }[aspectRatio];

  return (
    <>
      <div
        className={cn(
          'group relative overflow-hidden rounded-md border border-border bg-stone-100 dark:bg-stone-900',
          aspectClass,
          className
        )}
      >
        <img
          src={src}
          alt={alt}
          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-102"
          loading="lazy"
        />

        {/* Audit Evidence Label (Top-Left) */}
        {label && (
          <div className="absolute left-2 top-2 z-10">
            <span className="inline-flex items-center rounded-[3px] bg-stone-950/80 px-2 py-0.5 text-[11px] font-medium tracking-wide text-white uppercase backdrop-blur-none">
              {label}
            </span>
          </div>
        )}

        {/* Zoom Lightbox Trigger (Top-Right) */}
        <button
          onClick={() => setIsOpen(true)}
          className="absolute right-2 top-2 z-10 rounded-[3px] bg-stone-950/70 p-1 text-white opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white"
          aria-label="Enlarge evidence photo"
        >
          <ZoomIn className="h-3.5 w-3.5 stroke-[1.75]" />
        </button>

        {/* Bottom Evidence Stamp Overlay */}
        {(coordinates || wardName || timestamp) && (
          <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-stone-950/85 via-stone-950/50 to-transparent p-2.5 pt-6 text-white">
            <div className="flex flex-col gap-0.5 font-mono text-[10px] leading-tight">
              {(coordinates || wardName) && (
                <div className="flex items-center gap-1.5 truncate">
                  <MapPin className="h-3 w-3 shrink-0 text-stone-300 stroke-[1.75]" />
                  <span className="truncate">
                    {coordinates && `${coordinates.lat.toFixed(4)}° N, ${coordinates.lng.toFixed(4)}° E`}
                    {coordinates && wardName && ' • '}
                    {wardName}
                  </span>
                </div>
              )}
              {timestamp && (
                <div className="flex items-center gap-1.5 text-stone-300">
                  <Calendar className="h-3 w-3 shrink-0 stroke-[1.75]" />
                  <span>{timestamp}</span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Enlarge Lightbox Modal */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-stone-950/90"
            onClick={() => setIsOpen(false)}
          />
          <div className="relative z-50 max-w-3xl overflow-hidden rounded-md border border-stone-800 bg-stone-950 p-2 shadow-sm">
            <div className="flex items-center justify-between pb-2 px-1 text-stone-300">
              <span className="font-mono text-xs font-medium">
                {label ? `${label} Evidence` : 'Audit Evidence Image'}
              </span>
              <button
                onClick={() => setIsOpen(false)}
                className="rounded p-1 text-stone-400 hover:text-white"
                aria-label="Close"
              >
                <X className="h-4 w-4 stroke-[1.75]" />
              </button>
            </div>
            <img src={src} alt={alt} className="max-h-[80vh] w-auto object-contain rounded" />
            {(coordinates || wardName || timestamp) && (
              <div className="mt-2 flex flex-wrap gap-3 font-mono text-[11px] text-stone-400 px-1">
                {coordinates && (
                  <span>GPS: {coordinates.lat.toFixed(5)}° N, {coordinates.lng.toFixed(5)}° E</span>
                )}
                {wardName && <span>Ward: {wardName}</span>}
                {timestamp && <span>Recorded: {timestamp}</span>}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};

