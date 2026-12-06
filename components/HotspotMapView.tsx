'use client';

import React, { useRef, useState } from 'react';
import { HotspotMap, HotspotSpot, WikiPage } from '@/types/wiki';
import { withBasePath } from '@/lib/assets';
import { useWikiAuth } from '@/lib/auth-context';
import { ArrowRight, Check, MapPin, Pencil, Plus, Trash2, X } from 'lucide-react';

interface HotspotMapViewProps {
  hotspotMap: HotspotMap;
  pages: WikiPage[];
  onNavigatePage: (slug: string) => void;
  onSaveMap?: (updatedMap: HotspotMap) => void;
}

export function HotspotMapView({
  hotspotMap,
  pages,
  onNavigatePage,
  onSaveMap,
}: HotspotMapViewProps) {
  const { permissions } = useWikiAuth();
  const canEditMap = permissions.canManageHotspots && !!onSaveMap;

  const [isEditing, setIsEditing] = useState(false);
  const [draftSpots, setDraftSpots] = useState<HotspotSpot[]>(hotspotMap.spots);
  const [clickMode, setClickMode] = useState<'select' | 'add' | 'move'>('select');
  const [selectedSpotId, setSelectedSpotId] = useState<string | null>(
    hotspotMap.spots[0]?.id || null
  );
  const containerRef = useRef<HTMLDivElement>(null);

  const activeSpots = isEditing ? draftSpots : hotspotMap.spots;
  const selectedSpot =
    activeSpots.find((s) => s.id === selectedSpotId) || activeSpots[0] || null;

  const startEditing = () => {
    setDraftSpots(structuredClone(hotspotMap.spots));
    setClickMode('select');
    setIsEditing(true);
  };

  const cancelEditing = () => {
    setIsEditing(false);
    setClickMode('select');
  };

  const commitEditing = () => {
    if (!onSaveMap) return;
    onSaveMap({
      ...hotspotMap,
      spots: draftSpots,
      updatedAt: new Date().toISOString(),
    });
    setIsEditing(false);
    setClickMode('select');
  };

  const handleMapClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isEditing || clickMode === 'select' || !containerRef.current) return;
    if ((e.target as HTMLElement).closest('button[data-pin="true"]')) return;

    const rect = containerRef.current.getBoundingClientRect();
    const x = Math.max(4, Math.min(96, Math.round(((e.clientX - rect.left) / rect.width) * 100)));
    const y = Math.max(6, Math.min(94, Math.round(((e.clientY - rect.top) / rect.height) * 100)));

    if (clickMode === 'add') {
      const newSpot: HotspotSpot = {
        id: `spot-${Date.now().toString(36)}`,
        x,
        y,
        label: 'Neuer Schauplatz',
        summary: 'Kurzbeschreibung des neuen Gebiets oder Bauwerks.',
        targetSlug: pages[0]?.slug || 'rodriguez-sanchez',
        kind: 'Sektor & Schauplatz',
      };
      setDraftSpots((prev) => [...prev, newSpot]);
      setSelectedSpotId(newSpot.id);
      setClickMode('select');
    } else if (clickMode === 'move' && selectedSpot) {
      setDraftSpots((prev) =>
        prev.map((s) => (s.id === selectedSpot.id ? { ...s, x, y } : s))
      );
      setClickMode('select');
    }
  };

  const updateSelectedSpot = (patch: Partial<HotspotSpot>) => {
    if (!selectedSpot) return;
    setDraftSpots((prev) =>
      prev.map((s) => (s.id === selectedSpot.id ? { ...s, ...patch } : s))
    );
  };

  const deleteSelectedSpot = () => {
    if (!selectedSpot) return;
    const remaining = draftSpots.filter((s) => s.id !== selectedSpot.id);
    setDraftSpots(remaining);
    setSelectedSpotId(remaining[0]?.id || null);
  };

  return (
    <section className="aap-top-accent overflow-hidden rounded-2xl border border-white/10 bg-[#131110]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 bg-white/[0.02] px-5 py-4">
        <div>
          <h3 className="font-display italic text-xl font-semibold text-[#F2EDE8]">
            {hotspotMap.title}
          </h3>
          <p className="mt-0.5 text-xs text-[#F2EDE8]/60">
            {isEditing
              ? clickMode === 'add'
                ? 'Klicke auf die Karte, um einen neuen Pin zu setzen.'
                : clickMode === 'move'
                ? 'Klicke auf die Karte, um den ausgewählten Pin zu verschieben.'
                : 'Wähle einen Pin rechts zum Bearbeiten oder setze einen neuen Pin.'
              : hotspotMap.description}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-xs font-semibold text-[#5CD62E] tabular-nums">
            {activeSpots.length} Schauplätze markiert
          </span>

          {canEditMap && !isEditing && (
            <button
              type="button"
              onClick={startEditing}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#0A0908] px-3.5 py-1.5 text-xs font-medium text-[#5CD62E] hover:border-[#4AB91E] whitespace-nowrap cursor-pointer"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Orte bearbeiten</span>
            </button>
          )}

          {isEditing && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setClickMode((m) => (m === 'add' ? 'select' : 'add'))}
                className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                  clickMode === 'add'
                    ? 'aap-gradient-bg border-transparent text-white'
                    : 'border-white/15 bg-[#0A0908] text-[#F2EDE8] hover:border-[#4AB91E]'
                }`}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Neuer Pin</span>
              </button>
              <button
                type="button"
                onClick={cancelEditing}
                className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-[#0A0908] px-3 py-1.5 text-xs font-medium text-[#F2EDE8]/75 hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
                <span>Abbrechen</span>
              </button>
              <button
                type="button"
                onClick={commitEditing}
                className="aap-gradient-bg inline-flex items-center gap-1 rounded-full px-4 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Speichern</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main Split */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px]">
        <div className="p-4 sm:p-5">
          <div
            ref={containerRef}
            onClick={handleMapClick}
            className={`relative aspect-[16/9] w-full overflow-hidden rounded-xl border bg-[#0A0908] ${
              isEditing && clickMode !== 'select'
                ? 'border-[#4AB91E] cursor-crosshair'
                : 'border-white/10'
            }`}
          >
            <img
              src={withBasePath(hotspotMap.imageUrl)}
              alt={hotspotMap.title}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover select-none"
              draggable={false}
            />

            {activeSpots.map((spot, index) => {
              const isSelected = selectedSpot?.id === spot.id;
              return (
                <button
                  key={spot.id}
                  data-pin="true"
                  type="button"
                  onClick={() => {
                    setSelectedSpotId(spot.id);
                    setClickMode('select');
                  }}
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

        {/* Right Info / Edit Panel */}
        <div className="flex flex-col justify-between border-t border-white/10 bg-[#0A0908]/60 p-5 lg:border-t-0 lg:border-l">
          {isEditing && selectedSpot ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#5CD62E] uppercase tracking-wider">
                  Pin bearbeiten
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setClickMode((m) => (m === 'move' ? 'select' : 'move'))
                    }
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                      clickMode === 'move'
                        ? 'border-[#4AB91E] bg-[#4AB91E]/20 text-[#5CD62E]'
                        : 'border-white/15 bg-[#131110] text-[#F2EDE8]/75'
                    }`}
                  >
                    {clickMode === 'move' ? 'Klicke auf Karte…' : 'Position ändern'}
                  </button>
                  <button
                    type="button"
                    onClick={deleteSelectedSpot}
                    title="Pin löschen"
                    className="rounded-lg border border-[#C4170A]/40 p-1.5 text-[#F0715E] hover:bg-[#C4170A] hover:text-white cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-[#F2EDE8]/60">Bezeichnung</label>
                <input
                  type="text"
                  value={selectedSpot.label}
                  onChange={(e) => updateSelectedSpot({ label: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-[#131110] px-3 py-1.5 text-xs text-[#F2EDE8]"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-[#F2EDE8]/60">Typ / Kategorie</label>
                <input
                  type="text"
                  value={selectedSpot.kind}
                  onChange={(e) => updateSelectedSpot({ kind: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-[#131110] px-3 py-1.5 text-xs text-[#F2EDE8]"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-[#F2EDE8]/60">Kurzbeschreibung</label>
                <textarea
                  rows={3}
                  value={selectedSpot.summary}
                  onChange={(e) => updateSelectedSpot({ summary: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-[#131110] px-3 py-1.5 text-xs text-[#F2EDE8]"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-[#F2EDE8]/60">
                  Verknüpfter Wiki-Artikel
                </label>
                <select
                  value={selectedSpot.targetSlug}
                  onChange={(e) => updateSelectedSpot({ targetSlug: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-[#131110] px-3 py-1.5 text-xs text-[#F2EDE8]"
                >
                  {pages.map((p) => (
                    <option key={p.slug} value={p.slug}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : selectedSpot ? (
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
              Markierte Schauplätze ({activeSpots.length})
            </span>
            <div className="flex flex-wrap gap-1.5">
              {activeSpots.map((spot, i) => (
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
