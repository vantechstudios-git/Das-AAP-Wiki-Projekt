'use client';

import React, { useState } from 'react';
import { withBasePath } from '@/lib/assets';
import { ImageOff, Maximize2, X } from 'lucide-react';

interface WikiImageProps {
  src: string;
  alt: string;
  caption?: string;
  className?: string;
  aspectClass?: string;
  enableLightbox?: boolean;
}

export function WikiImage({
  src,
  alt,
  caption,
  className = '',
  aspectClass = 'aspect-[3/4]',
  enableLightbox = true,
}: WikiImageProps) {
  const [failed, setFailed] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  return (
    <>
      <figure className={`group ${className}`}>
        <div
          className={`relative overflow-hidden rounded-xl border border-white/10 bg-[#131110] ${aspectClass}`}
        >
          {!failed && src ? (
            <>
              <img
                src={withBasePath(src)}
                alt={alt}
                referrerPolicy="no-referrer"
                onError={() => setFailed(true)}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
              {enableLightbox && (
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  aria-label={`${alt} vergrößern`}
                  className="absolute right-2.5 bottom-2.5 inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0A0908]/85 px-2.5 py-1.5 text-xs font-medium text-[#F2EDE8] opacity-0 backdrop-blur-xs transition-opacity duration-150 group-hover:opacity-100 focus-visible:opacity-100 cursor-pointer"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span>Vollbild</span>
                </button>
              )}
            </>
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#171411] via-[#131110] to-[#0A0908] p-6 text-center">
              <ImageOff className="mb-2 h-6 w-6 text-[#F2EDE8]/45" />
              <span className="font-display italic text-lg font-semibold text-[#F2EDE8]">
                {alt}
              </span>
              <span className="mt-1 text-xs text-[#F2EDE8]/50">Archiv-Medium</span>
            </div>
          )}
        </div>
        {caption && (
          <figcaption className="mt-2 font-display italic text-xs text-[#F2EDE8]/65">
            {caption}
          </figcaption>
        )}
      </figure>

      {lightboxOpen && !failed && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={alt}
          onClick={() => setLightboxOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#050403]/90 p-6 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="aap-top-accent relative max-h-[90vh] max-w-4xl overflow-hidden rounded-2xl border border-white/15 bg-[#131110] p-3"
          >
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              aria-label="Schließen"
              className="absolute top-4 right-4 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-[#0A0908]/85 text-[#F2EDE8] transition-colors hover:bg-[#C4170A] cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={withBasePath(src)}
              alt={alt}
              referrerPolicy="no-referrer"
              className="max-h-[78vh] w-auto max-w-full rounded-lg object-contain"
            />
            {caption && (
              <p className="mt-2.5 text-center font-display italic text-sm text-[#F2EDE8]/80">
                {caption}
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
