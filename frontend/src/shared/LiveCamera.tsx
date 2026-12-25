import { useEffect, useRef, useState } from 'react';
import { Button } from '@/shared/ui/Button';
export function LiveCamera({
  onCapture,
  disabled,
  inline = false,
}: {
  onCapture: (file: File) => void;
  disabled?: boolean;
  inline?: boolean;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream>();
  const active = useRef(true);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const stop = () => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = undefined;
    setReady(false);
  };
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      stream.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);
  async function open() {
    setBusy(true);
    setError('');
    try {
      if (!navigator.mediaDevices?.getUserMedia)
        throw Error('Camera requires HTTPS and a supported browser.');
      const media = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } },
        audio: false,
      });
      if (!active.current) {
        media.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = media;
      if (video.current) {
        video.current.srcObject = media;
        await video.current.play();
        setReady(true);
      }
    } catch (e) {
      stop();
      setError((e as Error).message);
    } finally {
      if (active.current) setBusy(false);
    }
  }
  function capture() {
    const v = video.current;
    if (!v?.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = Math.min(v.videoWidth, 1280);
    canvas.height = Math.round((v.videoHeight * canvas.width) / v.videoWidth);
    canvas.getContext('2d')?.drawImage(v, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob || !active.current) return;
        onCapture(new File([blob], 'onsite-cleanup.jpg', { type: 'image/jpeg' }));
        stop();
      },
      'image/jpeg',
      0.85,
    );
  }
  return (
    <div className={inline && !ready ? 'inline' : 'space-y-2'}>
      <video
        ref={video}
        playsInline
        muted
        aria-label="Live cleanup camera"
        className={ready ? 'w-full rounded-lg max-h-72' : 'hidden'}
      />
      {!ready ? (
        inline ? (
          <button
            type="button"
            className="hover:underline"
            disabled={disabled || busy}
            onClick={() => void open()}
          >
            {busy ? 'Opening camera...' : 'Take a photo'}
          </button>
        ) : (
          <Button type="button" disabled={disabled || busy} onClick={() => void open()}>
            {busy ? 'Opening camera...' : 'Open live camera'}
          </Button>
        )
      ) : (
        <div className="flex gap-2">
          <Button type="button" disabled={disabled} onClick={capture}>
            Capture photo
          </Button>
          <Button type="button" variant="outline" onClick={stop}>
            Close camera
          </Button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
