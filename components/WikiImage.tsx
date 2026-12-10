'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ImageAspectRatio, ImageFitMode } from '@/types/wiki';
import { withBasePath } from '@/lib/assets';
import { ImageOff, Maximize2, X } from 'lucide-react';

interface WikiImageProps {
  src: string;
  alt: string;
  caption?: string;
  className?: string;
  aspectClass?: string;
  aspectRatio?: ImageAspectRatio;
  customHeightPx?: number;
  fitMode?: ImageFitMode;
  noBackground?: boolean;
  hideCaption?: boolean;
  enableLightbox?: boolean;
}

const ASPECT_CLASS_MAP: Record<Exclude<ImageAspectRatio, 'auto' | 'custom'>, string> = {
  '1:1': 'aspect-square',
  '4:3': 'aspect-[4/3]',
  '16:9': 'aspect-[16/9]',
  '3:4': 'aspect-[3/4]',
};

export function WikiImage({
  src,
  alt,
  caption,
  className = '',
  aspectClass = 'aspect-[3/4]',
  aspectRatio,
  customHeightPx,
  fitMode = 'cover',
  noBackground = false,
  hideCaption = false,
  enableLightbox = true,
}: WikiImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = failedSrc === src;
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    if (!lightboxOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [lightboxOpen]);

  const isAutoAspect = aspectRatio === 'auto';
  const isCustomAspect = aspectRatio === 'custom' && (customHeightPx || 0) > 0;
  const resolvedAspectClass =
    aspectRatio && aspectRatio !== 'auto' && aspectRatio !== 'custom'
      ? ASPECT_CLASS_MAP[aspectRatio]
      : isAutoAspect || isCustomAspect
      ? ''
      : aspectClass;

  const containerStyle: React.CSSProperties | undefined = isCustomAspect
    ? { height: `${customHeightPx}px` }
    : undefined;

  const objectFitClass =
    fitMode === 'contain' || isAutoAspect ? 'object-contain' : 'object-cover';

  return (
    <>
      <figure className={`group ${className}`}>
        <div
          style={containerStyle}
          className={`relative overflow-hidden rounded-xl ${resolvedAspectClass} ${
            noBackground
              ? 'bg-transparent border-0 shadow-none'
              : 'aap-shadow-panel bg-[#131110]'
          }`}
        >
          {!failed && src ? (
            <>
              <img
                src={withBasePath(src)}
                alt={alt}
                referrerPolicy="no-referrer"
                onError={() => setFailedSrc(src)}
                className={`${
                  isAutoAspect ? 'h-auto w-full' : 'h-full w-full'
                } ${objectFitClass} transition-transform duration-300 group-hover:scale-[1.03]`}
              />
              {enableLightbox && (
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  aria-label={`${alt} vergrößern`}
                  className="aap-shadow-control absolute right-2.5 bottom-2.5 inline-flex items-center gap-1.5 rounded-lg bg-[#0A0908]/90 px-2.5 py-1.5 text-xs font-medium text-[#F2EDE8] opacity-0 backdrop-blur-xs transition-opacity duration-150 group-hover:opacity-100 focus-visible:opacity-100 cursor-pointer"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span>Vollbild</span>
                </button>
              )}
            </>
          ) : (
            <div className="flex min-h-[160px] h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#171411] via-[#131110] to-[#0A0908] p-6 text-center">
              <ImageOff className="mb-2 h-6 w-6 text-[#F2EDE8]/45" />
              <span className="font-display text-lg font-semibold text-[#F2EDE8]">
                {alt}
              </span>
              <span className="mt-1 text-xs text-[#F2EDE8]/50">Archiv-Medium</span>
            </div>
          )}
        </div>
        {!hideCaption && caption && (
          <figcaption className="mt-2 font-display text-xs opacity-70">
            {caption}
          </figcaption>
        )}
      </figure>

      {lightboxOpen &&
        !failed &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={alt}
            onClick={() => setLightboxOpen(false)}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-[#050403]/90 p-6 backdrop-blur-sm"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="aap-top-accent aap-shadow-panel relative max-h-[90vh] max-w-4xl overflow-hidden rounded-2xl bg-[#131110] p-3"
            >
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                aria-label="Schließen"
                className="aap-shadow-control absolute top-4 right-4 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#0A0908]/90 text-[#F2EDE8] transition-colors hover:bg-[#C4170A] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
              <img
                src={withBasePath(src)}
                alt={alt}
                referrerPolicy="no-referrer"
                className="max-h-[78vh] w-auto max-w-full rounded-lg object-contain"
              />
              {!hideCaption && caption && (
                <p className="mt-2.5 text-center font-display text-sm text-[#F2EDE8]/80">
                  {caption}
                </p>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
