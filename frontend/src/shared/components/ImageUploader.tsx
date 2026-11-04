import React, { useState, useRef } from 'react';
import { Camera, Upload, X, Check, Image as ImageIcon } from 'lucide-react';
import { Button } from '@/shared/ui/Button';
import { generateWastePhotoSvg } from '@/lib/placeholders';

interface ImageUploaderProps {
  value?: string;
  onChange: (dataUrl: string) => void;
  category?: string;
  label?: string;
}

export const ImageUploader: React.FC<ImageUploaderProps> = ({
  value,
  onChange,
  category = 'GENERAL',
  label = 'Upload Photographic Evidence',
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [compressing, setCompressing] = useState<boolean>(false);

  // Client-side canvas compression to optimize photo size
  const processImageFile = (file: File) => {
    setCompressing(true);
    const reader = new FileReader();

    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 1024;
        const MAX_HEIGHT = 1024;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width *= MAX_HEIGHT / height;
            height = MAX_HEIGHT;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.82);
          onChange(compressedDataUrl);
        }
        setCompressing(false);
      };
      img.src = e.target?.result as string;
    };

    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processImageFile(e.target.files[0]);
    }
  };

  const handleUseDemoPlaceholder = () => {
    const placeholder = generateWastePhotoSvg(
      category,
      `NEW-${Math.floor(1000 + Math.random() * 9000)}`,
      'submitted'
    );
    onChange(placeholder);
  };

  return (
    <div className="space-y-2">
      <span className="text-sm font-medium text-foreground block">{label}</span>

      {value ? (
        <div className="relative rounded-xl overflow-hidden border border-border bg-card">
          <img
            src={value}
            alt="Report evidence preview"
            className="w-full h-56 object-cover"
          />
          <div className="absolute top-2 right-2 flex gap-2">
            <button
              type="button"
              onClick={() => onChange('')}
              className="p-1.5 rounded-full bg-slate-900/80 text-white hover:bg-slate-900 transition-colors shadow-sm"
              aria-label="Remove image"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-2 bg-card/90 backdrop-blur-xs border-t border-border flex items-center justify-between text-xs text-muted-foreground">
            <span className="flex items-center gap-1 text-emerald-600 font-medium">
              <Check className="w-3.5 h-3.5" /> Photo compressed & attached
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              className="h-7 text-xs"
            >
              Replace
            </Button>
          </div>
        </div>
      ) : (
        <div className="border-2 border-dashed border-border rounded-xl p-6 text-center bg-card/40 hover:bg-card/70 transition-colors">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary mb-3">
            <Camera className="h-6 w-6" />
          </div>
          <p className="text-sm font-semibold text-foreground">
            Snap photo with camera or upload file
          </p>
          <p className="text-xs text-muted-foreground mt-1 mb-4">
            JPEG, PNG or WebP • Automatically compressed
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button
              type="button"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              isLoading={compressing}
              className="flex items-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5" /> Choose Photo
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleUseDemoPlaceholder}
              className="flex items-center gap-1.5"
            >
              <ImageIcon className="w-3.5 h-3.5 text-primary" /> Use Demo Civic Photo
            </Button>
          </div>
        </div>
      )}

      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept="image/*"
        capture="environment"
        className="hidden"
      />
    </div>
  );
};

