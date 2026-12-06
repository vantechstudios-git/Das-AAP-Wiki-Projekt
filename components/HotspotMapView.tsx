'use client';

import React, { useRef, useState } from 'react';
import { HotspotMap, WikiPage } from '@/types/wiki';
import { withBasePath } from '@/lib/assets';
import { ArrowRight, MapPin } from 'lucide-react';

interface HotspotMapViewProps {
  hotspotMap: HotspotMap;
  pages: WikiPage[];
  onNavigatePage: (slug: string) => void;
}

export function HotspotMapView({
  hotspotMap,
  pages: _pages,
  onNavigatePage,
}: HotspotMapViewProps) {
  const [selectedSpotId, setSelectedSpotId] = useState<string | null>(
    hotspotMap.spots[0]?.id || null
  );
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedSpot =
    hotspotMap.spots.find((s) => s.id === selectedSpotId) || hotspotMap.spots[0] || null;

  return (
    <section className="aap-top-accent overflow-hidden rounded-2xl border border-white/10 bg-[#131110]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 bg-white/[0.02] px-5 py-4">
        <div>
          <h3 className="font-display italic text-xl font-semibold text-[#F2EDE8]">
            {hotspotMap.title}
          </h3>
          <p className="mt-0.5 text-xs text-[#F2EDE8]/60">
            {hotspotMap.description}
          </p>
        </div>
        <span className="rounded-full border border-white/15 bg-[#0A0908] px-3.5 py-1 text-xs font-semibold text-[#5CD62E] tabular-nums">
          {hotspotMap.spots.length} Schauplätze markiert
        </span>
      </div>

      {/* Main Split */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px]">
        <div className="p-4 sm:p-5">
          <div
            ref={containerRef}
            className="relative aspect-[16/9] w-full overflow-hidden rounded-xl border border-white/10 bg-[#0A0908]"
          >
            <img
              src={withBasePath(hotspotMap.imageUrl)}
              alt={hotspotMap.title}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover select-none"
              draggable={false}
            />

            {hotspotMap.spots.map((spot, index) => {
              const isSelected = selectedSpot?.id === spot.id;
              return (
                <button
                  key={spot.id}
                  data-pin="true"
                  type="button"
                  onClick={() => setSelectedSpotId(spot.id)}
                  style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
                  className={`group absolute -translate-x-1/2 -translate-y-1/2 transition-transform duration-150 cursor-pointer ${
                    isSelected ? 'z-20 scale-110' : 'z-10 hover:scale-105'
                  }`}
                  aria-label={spot.label}
                >
                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-full border text-xs font-semibold tabular-nums shadow-lg ${
                      isSelected
                        ? 'aap-gradient-bg border-[#F2EDE8] text-white'
                        : 'border-white/40 bg-[#0A0908]/90 text-[#F2EDE8] group-hover:bg-[#C4170A]'
                    }`}
                  >
                    {index + 1}
                  </span>
                  <span className="pointer-events-none absolute top-full left-1/2 mt-1.5 -translate-x-1/2 rounded-md border border-white/10 bg-[#0A0908]/92 px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap text-[#F2EDE8]">
                    {spot.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Info Panel */}
        <div className="flex flex-col justify-between border-t border-white/10 bg-[#0A0908]/60 p-5 lg:border-t-0 lg:border-l">
          {selectedSpot ? (
            <div className="space-y-4">
              <div>
                <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#4AB91E]">
                  {selectedSpot.kind}
                </p>
                <h4 className="mt-1 font-display italic text-2xl font-semibold text-[#F2EDE8]">
                  {selectedSpot.label}
                </h4>
              </div>
              <p className="text-sm leading-relaxed text-[#F2EDE8]/70">
                {selectedSpot.summary}
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => onNavigatePage(selectedSpot.targetSlug)}
                  className="aap-gradient-bg inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Artikel im Wiki öffnen</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-10 text-center text-sm text-[#F2EDE8]/55">
              <MapPin className="mb-2 h-5 w-5" />
              <span>Wähle einen Punkt auf der Karte aus.</span>
            </div>
          )}

          <div className="mt-6 border-t border-white/10 pt-4">
            <span className="mb-2 block text-xs font-semibold text-[#F2EDE8]/60">
              Markierte Schauplätze ({hotspotMap.spots.length})
            </span>
            <div className="flex flex-wrap gap-1.5">
              {hotspotMap.spots.map((spot, i) => (
                <button
                  key={spot.id}
                  type="button"
                  onClick={() => setSelectedSpotId(spot.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium tabular-nums transition-colors cursor-pointer ${
                    selectedSpot?.id === spot.id
                      ? 'aap-gradient-bg text-white'
                      : 'border border-white/10 bg-[#131110] text-[#F2EDE8]/80 hover:border-white/30'
                  }`}
                >
                  {i + 1}. {spot.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
