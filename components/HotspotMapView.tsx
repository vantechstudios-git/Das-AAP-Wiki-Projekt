'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { HotspotMap, HotspotSpot, WikiPage } from '@/types/wiki';
import { withBasePath } from '@/lib/assets';
import { useWikiAuth } from '@/lib/auth-context';
import { MediaPickerModal } from './MediaPickerModal';
import {
  ArrowRight,
  Check,
  Image as ImageIcon,
  Layers,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';

interface HotspotMapViewProps {
  hotspotMaps?: HotspotMap[];
  hotspotMap: HotspotMap;
  pages: WikiPage[];
  onNavigatePage: (slug: string) => void;
  onSaveMap?: (updatedMap: HotspotMap) => void;
}

export function HotspotMapView({
  hotspotMaps,
  hotspotMap,
  pages,
  onNavigatePage,
  onSaveMap,
}: HotspotMapViewProps) {
  const { permissions } = useWikiAuth();
  const canEditMap = permissions.canManageHotspots && !!onSaveMap;

  const availableMaps = useMemo(
    () => (hotspotMaps && hotspotMaps.length > 0 ? hotspotMaps : [hotspotMap]),
    [hotspotMaps, hotspotMap]
  );

  const [activeMapId, setActiveMapId] = useState<string>(availableMaps[0]?.id || hotspotMap.id);
  const currentMap = useMemo(
    () => availableMaps.find((m) => m.id === activeMapId) || availableMaps[0] || hotspotMap,
    [availableMaps, activeMapId, hotspotMap]
  );

  const [isEditing, setIsEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(currentMap.title);
  const [draftDescription, setDraftDescription] = useState(currentMap.description);
  const [draftImageUrl, setDraftImageUrl] = useState(currentMap.imageUrl);
  const [draftSpots, setDraftSpots] = useState<HotspotSpot[]>(currentMap.spots);
  const [clickMode, setClickMode] = useState<'select' | 'add' | 'move'>('select');
  const [selectedSpotId, setSelectedSpotId] = useState<string | null>(
    currentMap.spots[0]?.id || null
  );
  const [imagePickerOpen, setImagePickerOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleSwitchMap = (targetMap: HotspotMap) => {
    setActiveMapId(targetMap.id);
    setIsEditing(false);
    setClickMode('select');
    setDraftTitle(targetMap.title);
    setDraftDescription(targetMap.description);
    setDraftImageUrl(targetMap.imageUrl);
    setDraftSpots(structuredClone(targetMap.spots));
    setSelectedSpotId(targetMap.spots[0]?.id || null);
  };

  const activeSpots = isEditing ? draftSpots : currentMap.spots;
  const activeImageUrl = isEditing ? draftImageUrl : currentMap.imageUrl;
  const selectedSpot =
    activeSpots.find((s) => s.id === selectedSpotId) || activeSpots[0] || null;

  const startEditing = () => {
    setDraftTitle(currentMap.title);
    setDraftDescription(currentMap.description);
    setDraftImageUrl(currentMap.imageUrl);
    setDraftSpots(structuredClone(currentMap.spots));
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
      ...currentMap,
      title: draftTitle.trim() || currentMap.title,
      description: draftDescription.trim(),
      imageUrl: draftImageUrl || currentMap.imageUrl,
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
        kind: currentMap.realm === 'underworld' ? 'Unterwelt-Sektor' : 'Sektor & Schauplatz',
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
    <section className="aap-top-accent aap-shadow-panel overflow-hidden rounded-2xl bg-[#131110]">
      {/* Header + Right-Side Realm Switch (Oberwelt / Unterwelt) */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-black/80 bg-[#0A0908]/45 px-5 py-4">
        <div className="min-w-0 flex-1">
          {isEditing ? (
            <div className="space-y-1.5 max-w-xl">
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                className="aap-shadow-inset w-full rounded-lg bg-[#131110] px-3 py-1 font-display text-lg font-semibold text-[#F2EDE8]"
              />
              <input
                type="text"
                value={draftDescription}
                onChange={(e) => setDraftDescription(e.target.value)}
                placeholder="Kartenbeschreibung..."
                className="aap-shadow-inset w-full rounded-lg bg-[#131110] px-3 py-1 text-xs text-[#F2EDE8]/75"
              />
            </div>
          ) : (
            <>
              <h3 className="font-display text-xl font-semibold text-[#F2EDE8]">
                {currentMap.title}
              </h3>
              <p className="mt-0.5 text-xs text-[#F2EDE8]/60">
                {currentMap.description}
              </p>
            </>
          )}
        </div>

        {/* Right Side Controls & Oberwelt / Unterwelt Switch */}
        <div className="flex flex-wrap items-center justify-end gap-2.5">
          {availableMaps.length > 1 && (
            <div
              role="tablist"
              aria-label="Welt-Ebene umschalten"
              className="aap-shadow-inset flex items-center gap-1 rounded-xl bg-[#0A0908] p-1"
            >
              {availableMaps.map((m) => {
                const active = m.id === currentMap.id;
                const label =
                  m.realm === 'underworld'
                    ? 'Unterwelt'
                    : m.realm === 'overworld'
                    ? 'Oberwelt'
                    : m.title;
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleSwitchMap(m)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'aap-gradient-bg text-white shadow'
                        : 'text-[#F2EDE8]/65 hover:text-[#F2EDE8]'
                    }`}
                  >
                    <Layers className="h-3.5 w-3.5" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          )}

          <span className="text-xs font-semibold text-[#5CD62E] tabular-nums">
            {activeSpots.length} Schauplätze
          </span>

          {canEditMap && !isEditing && (
            <button
              type="button"
              onClick={startEditing}
              className="aap-shadow-control inline-flex items-center gap-1.5 rounded-full bg-[#0A0908] px-3.5 py-1.5 text-xs font-medium text-[#5CD62E] hover:border-[#4AB91E] whitespace-nowrap cursor-pointer"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Ebene bearbeiten</span>
            </button>
          )}

          {isEditing && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setImagePickerOpen(true)}
                className="aap-shadow-control inline-flex items-center gap-1 rounded-full bg-[#0A0908] px-3 py-1.5 text-xs font-medium text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
              >
                <ImageIcon className="h-3.5 w-3.5 text-[#5CD62E]" />
                <span>Kartenbild ändern</span>
              </button>
              <button
                type="button"
                onClick={() => setClickMode((m) => (m === 'add' ? 'select' : 'add'))}
                className={`aap-shadow-control inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                  clickMode === 'add'
                    ? 'aap-gradient-bg border-transparent text-white'
                    : 'bg-[#0A0908] text-[#F2EDE8] hover:border-[#4AB91E]'
                }`}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Neuer Pin</span>
              </button>
              <button
                type="button"
                onClick={cancelEditing}
                className="aap-shadow-control inline-flex items-center gap-1 rounded-full bg-[#0A0908] px-3 py-1.5 text-xs font-medium text-[#F2EDE8]/75 hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
                <span>Abbrechen</span>
              </button>
              <button
                type="button"
                onClick={commitEditing}
                className="aap-gradient-bg aap-shadow-control inline-flex items-center gap-1 rounded-full px-4 py-1.5 text-xs font-semibold text-white cursor-pointer"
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
          {isEditing && clickMode !== 'select' && (
            <p className="mb-2 text-xs font-medium text-[#5CD62E]">
              {clickMode === 'add'
                ? 'Klicke jetzt auf die Karte, um einen neuen Pin zu setzen.'
                : 'Klicke auf die Karte, um den ausgewählten Pin hierhin zu verschieben.'}
            </p>
          )}
          <div
            ref={containerRef}
            onClick={handleMapClick}
            className={`relative aspect-[16/9] w-full overflow-hidden rounded-xl bg-[#0A0908] ${
              isEditing && clickMode !== 'select'
                ? 'border border-[#4AB91E] cursor-crosshair'
                : 'aap-shadow-inset'
            }`}
          >
            <img
              src={withBasePath(activeImageUrl)}
              alt={currentMap.title}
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
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold tabular-nums shadow-lg ${
                      isSelected
                        ? 'aap-gradient-bg border border-[#4AB91E] text-white'
                        : 'aap-shadow-control bg-[#0A0908]/95 text-[#F2EDE8] group-hover:bg-[#C4170A]'
                    }`}
                  >
                    {index + 1}
                  </span>
                  <span className="aap-shadow-control pointer-events-none absolute top-full left-1/2 mt-1.5 -translate-x-1/2 rounded-md bg-[#0A0908]/95 px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap text-[#F2EDE8]">
                    {spot.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Info / Edit Panel */}
        <div className="flex flex-col justify-between border-t border-black/80 bg-[#0A0908]/60 p-5 lg:border-t-0 lg:border-l">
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
                    className={`aap-shadow-control rounded-lg px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                      clickMode === 'move'
                        ? 'border-[#4AB91E] bg-[#4AB91E]/20 text-[#5CD62E]'
                        : 'bg-[#131110] text-[#F2EDE8]/75'
                    }`}
                  >
                    {clickMode === 'move' ? 'Klicke auf Karte...' : 'Position ändern'}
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
                  className="aap-shadow-inset w-full rounded-lg bg-[#131110] px-3 py-1.5 text-xs text-[#F2EDE8]"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-[#F2EDE8]/60">Typ / Kategorie</label>
                <input
                  type="text"
                  value={selectedSpot.kind}
                  onChange={(e) => updateSelectedSpot({ kind: e.target.value })}
                  className="aap-shadow-inset w-full rounded-lg bg-[#131110] px-3 py-1.5 text-xs text-[#F2EDE8]"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-[#F2EDE8]/60">Kurzbeschreibung</label>
                <textarea
                  rows={3}
                  value={selectedSpot.summary}
                  onChange={(e) => updateSelectedSpot({ summary: e.target.value })}
                  className="aap-shadow-inset w-full rounded-lg bg-[#131110] px-3 py-1.5 text-xs text-[#F2EDE8]"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-[#F2EDE8]/60">
                  Verknüpfter Wiki-Artikel
                </label>
                <select
                  value={selectedSpot.targetSlug}
                  onChange={(e) => updateSelectedSpot({ targetSlug: e.target.value })}
                  className="aap-shadow-inset w-full rounded-lg bg-[#131110] px-3 py-1.5 text-xs text-[#F2EDE8]"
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
                <h4 className="mt-1 font-display text-2xl font-semibold text-[#F2EDE8]">
                  {selectedSpot.label}
                </h4>
              </div>
              <p className="text-sm leading-relaxed text-[#F2EDE8]/70">
                {selectedSpot.summary}
              </p>
              {selectedSpot.targetSlug && (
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
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-10 text-center text-sm text-[#F2EDE8]/55">
              <MapPin className="mb-2 h-5 w-5" />
              <span>
                {isEditing
                  ? 'Setze mit "Neuer Pin" den ersten Marker auf dieser Ebene.'
                  : 'Auf dieser Ebene sind noch keine Schauplätze markiert.'}
              </span>
            </div>
          )}

          <div className="mt-6 border-t border-black/80 pt-4">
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
                      ? 'aap-gradient-bg aap-shadow-control text-white'
                      : 'aap-shadow-control bg-[#131110] text-[#F2EDE8]/80 hover:border-[#4AB91E]'
                  }`}
                >
                  {i + 1}. {spot.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <MediaPickerModal
        isOpen={imagePickerOpen}
        initialCategory="map"
        selectedUrl={draftImageUrl}
        onClose={() => setImagePickerOpen(false)}
        onSelect={(asset) => {
          setDraftImageUrl(asset.url);
          setImagePickerOpen(false);
        }}
      />
    </section>
  );
}
