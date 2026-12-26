import { LiveCamera } from '@/shared/LiveCamera';
import { PhotoAdvice } from '@/shared/PhotoAdvice';
import { useEffect, useId, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Camera } from 'lucide-react';
import { apiClient } from '@/lib/api/client';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Input } from '@/shared/ui/Input';

const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
const maxPhotoBytes = 5 * 1024 * 1024;

export function CleanupPhotoCard({
  reportId,
  worker,
  initialWeight,
  version,
  onViewed,
  before,
  historicalPhoto,
  kind = 'cleanup',
  readOnly = false,
  onReadyChange,
}: {
  before?: string | null;
  reportId: string;
  worker?: boolean;
  initialWeight?: string | number | null;
  version?: string;
  onViewed?: () => void;
  historicalPhoto?: string | null;
  kind?: 'cleanup' | 'review';
  readOnly?: boolean;
  onReadyChange?: (ready: boolean) => void;
}) {
  const fileInputId = useId();
  const weightId = useId();
  const [weight, setWeight] = useState(String(initialWeight ?? ''));
  const queryClient = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string>();
  const [validationError, setValidationError] = useState('');
  const label = kind === 'cleanup' ? 'Cleanup photo' : 'Review photo';
  const endpoint = `/reports/${reportId}/${kind}-photo`;
  const queryKey = ['report-photo', reportId, kind, version, worker];
  const photo = useQuery({
    queryKey,
    enabled: !worker,
    queryFn: async ({ signal }) =>
      (await apiClient<Blob | undefined>(endpoint, { signal })) ?? null,
  });
  const upload = useMutation({
    mutationFn: async (image: File) => {
      let url = endpoint;
      if (kind === 'cleanup') {
        if (worker && !/^\d{1,8}(?:\.\d{1,2})?$/.test(weight)) {
          throw new Error('Enter the collected weight in kg using up to two decimal places.');
        }
        if (!navigator.geolocation) {
          throw new Error('Location services are unavailable in this browser.');
        }
        const { coords } = await new Promise<GeolocationPosition>((resolve, reject) =>
          navigator.geolocation.getCurrentPosition(
            resolve,
            (geoError) => {
              const messages: Record<number, string> = {
                1: 'Location permission denied. Allow location access in your browser settings and try again.',
                2: 'Current location is unavailable. Enable GPS/Location services and try again.',
                3: 'Location request timed out. Move near a window or enable GPS and try again.',
              };
              reject(
                new Error(messages[geoError.code] || 'Could not determine your current location.'),
              );
            },
            { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 },
          ),
        );
        if (!Number.isFinite(coords.accuracy) || coords.accuracy > 50) {
          throw new Error('GPS accuracy must be 50 m or better. Move outdoors and try again.');
        }
        url += `?lat=${coords.latitude}&lng=${coords.longitude}&accuracy=${coords.accuracy}`;
        if (worker) url += `&kg=${encodeURIComponent(weight)}`;
      }
      return apiClient<void>(url, {
        method: 'PUT',
        headers: { 'Content-Type': image.type },
        body: image,
      });
    },
    onSuccess: (_, image) => {
      if (worker) void queryClient.invalidateQueries({ queryKey: ['field-mine'] });
      else queryClient.setQueryData(queryKey, image);
      setFile(null);
    },
  });
  const visibleImage = file ?? photo.data;
  const isSaved = Boolean(photo.data) && !file && !upload.isPending;

  useEffect(() => {
    onReadyChange?.(isSaved);
  }, [onReadyChange, isSaved]);

  useEffect(() => {
    if (!visibleImage) {
      setPreview(undefined);
      return;
    }
    const url = URL.createObjectURL(visibleImage);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [visibleImage]);

  const source = preview || historicalPhoto;
  const error = validationError || upload.error?.message || photo.error?.message;
  if (readOnly && !source)
    return version ? <p>{photo.error?.message || 'Loading evidence...'}</p> : null;

  return (
    <Card className="overflow-hidden">
      <div className="p-2.5 bg-secondary/50 border-b border-border text-xs font-semibold flex items-center justify-between">
        <span>{label}</span>
        <span className="text-[10px] text-muted-foreground">
          {file
            ? 'Preview'
            : photo.data
              ? 'Saved evidence'
              : historicalPhoto
                ? 'Historical proof'
                : null}
        </span>
      </div>
      {kind === 'cleanup' && source && (
        <PhotoAdvice
          key={source}
          source={source}
          before={before}
          labels={['A clean site', 'Scattered litter or piled garbage', 'An unrelated scene']}
        />
      )}
      {source ? (
        <img
          onLoad={onViewed}
          src={source}
          alt={
            kind === 'cleanup' ? 'Waste site after cleanup' : 'Evidence for the rejection review'
          }
          className="w-full h-44 object-cover"
        />
      ) : (
        <div className="h-44 flex flex-col items-center justify-center gap-2 text-xs text-muted-foreground bg-secondary/20">
          <Camera className="w-6 h-6" aria-hidden="true" />
          {!worker && photo.isPending ? 'Loading photo…' : 'No photo saved'}
        </div>
      )}
      {!readOnly && (
        <div className="p-3 space-y-2">
          {kind === 'cleanup' && (
            <p className="text-xs">
              Saving submits for officer approval and checks your location within 50 m of the pin
              with GPS accuracy of 50 m or better. Approved photos appear on the public tracker.
            </p>
          )}
          {worker && (
            <>
              <label className="block text-xs font-semibold" htmlFor={weightId}>
                Collected weight (kg)
              </label>
              <Input
                id={weightId}
                type="number"
                inputMode="decimal"
                min="0"
                max="99999999.99"
                step="0.01"
                required
                disabled={upload.isPending}
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
              />
            </>
          )}
          {worker ? (
            <LiveCamera
              disabled={upload.isPending}
              onCapture={(image) => {
                upload.reset();
                setValidationError('');
                setFile(image);
              }}
            />
          ) : (
            <>
              <label htmlFor={fileInputId} className="block text-xs font-semibold">
                {photo.data || historicalPhoto
                  ? `Replace ${label.toLowerCase()}`
                  : `Choose a ${label.toLowerCase()}`}
              </label>
              <Input
                id={fileInputId}
                type="file"
                capture={kind === 'cleanup' ? 'environment' : undefined}
                accept={allowedTypes.join(',')}
                disabled={upload.isPending || (!worker && photo.isPending)}
                onChange={(event) => {
                  const selected = event.currentTarget.files?.[0];
                  event.currentTarget.value = '';
                  if (!selected) return;
                  upload.reset();
                  setValidationError('');
                  if (
                    !allowedTypes.includes(selected.type) ||
                    selected.size === 0 ||
                    selected.size > maxPhotoBytes
                  ) {
                    setFile(null);
                    setValidationError('Choose a JPEG, PNG, or WebP image under 5 MB.');
                    return;
                  }
                  setFile(selected);
                }}
              />
            </>
          )}
          <p className="text-xs text-muted-foreground">
            {file?.name ?? 'JPEG, PNG, or WebP · Up to 5 MB'}
          </p>
          {error && (
            <p role="alert" className="text-xs text-rose-600">
              {error}
            </p>
          )}
          {upload.isSuccess && (
            <p role="status" className="text-xs text-emerald-700 dark:text-emerald-400">
              Photo saved.
            </p>
          )}
          {file && (
            <Button size="sm" isLoading={upload.isPending} onClick={() => upload.mutate(file)}>
              Save photo
            </Button>
          )}
        </div>
      )}
    </Card>
  );
}
