'use client';

import React, { useRef, useState } from 'react';
import { HotspotMap, HotspotSpot, WikiPage } from '@/types/wiki';
import { withBasePath } from '@/lib/assets';
import { ArrowRight, MapPin, Pencil, Plus, Save, Trash2, X } from 'lucide-react';

interface HotspotMapViewProps {
  hotspotMap: HotspotMap;
  pages: WikiPage[];
  onNavigatePage: (slug: string) => void;
  onSaveMap: (updated: HotspotMap) => Promise<void>;
  allowEdit?: boolean;
}

export function HotspotMapView({
  hotspotMap,
  pages,
  onNavigatePage,
  onSaveMap,
  allowEdit = true,
}: HotspotMapViewProps) {
  const [selectedSpotId, setSelectedSpotId] = useState<string | null>(
    hotspotMap.spots[0]?.id || null
  );
  const [editMode, setEditMode] = useState(false);
  const [draftMap, setDraftMap] = useState<HotspotMap>(hotspotMap);
  const [saving, setSaving] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const activeMap = editMode ? draftMap : hotspotMap;
  const selectedSpot =
    activeMap.spots.find((s) => s.id === selectedSpotId) || activeMap.spots[0] || null;

  const handleToggleEdit = () => {
    if (!editMode) {
      setDraftMap(structuredClone(hotspotMap));
      setEditMode(true);
    } else {
      setEditMode(false);
    }
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!editMode || !containerRef.current) return;
    if ((e.target as HTMLElement).closest('[data-pin="true"]')) return;

    const rect = containerRef.current.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * 1000) / 10;
    const y = Math.round(((e.clientY - rect.top) / rect.height) * 1000) / 10;

    const newSpot: HotspotSpot = {
      id: `spot-${Date.now()}`,
      x: Math.max(2, Math.min(98, x)),
      y: Math.max(2, Math.min(98, y)),
      label: 'Neuer Ortspunkt',
      summary: 'Kurze Beschreibung für diesen markierten Bereich.',
      targetSlug: pages[0]?.slug || 'untergrundreich-bad-voslau',
      kind: 'Schauplatz',
    };

    setDraftMap((prev) => ({
      ...prev,
      spots: [...prev.spots, newSpot],
    }));
    setSelectedSpotId(newSpot.id);
  };

  const updateSelectedSpot = (patch: Partial<HotspotSpot>) => {
    if (!selectedSpot) return;
    setDraftMap((prev) => ({
      ...prev,
      spots: prev.spots.map((s) => (s.id === selectedSpot.id ? { ...s, ...patch } : s)),
    }));
  };

  const deleteSpot = (id: string) => {
    setDraftMap((prev) => ({
      ...prev,
      spots: prev.spots.filter((s) => s.id !== id),
    }));
    if (selectedSpotId === id) {
      setSelectedSpotId(null);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveMap(draftMap);
      setEditMode(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="aap-top-accent overflow-hidden rounded-2xl border border-white/10 bg-[#131110]">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 bg-white/[0.02] px-5 py-4">
        <div>
          <h3 className="font-display italic text-xl font-semibold text-[#F2EDE8]">
            {activeMap.title}
          </h3>
          <p className="mt-0.5 text-xs text-[#F2EDE8]/60">
            {editMode
              ? 'Bearbeitungsmodus: Klicke direkt auf die Karte, um einen neuen Hotspot-Pin zu setzen.'
              : activeMap.description}
          </p>
        </div>

        {allowEdit && (
          <div className="flex items-center gap-2">
            {editMode ? (
              <>
                <button
                  type="button"
                  onClick={() => setEditMode(false)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#0A0908] px-3.5 py-2 text-xs font-medium text-[#F2EDE8] hover:border-white/30 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Abbrechen</span>
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  className="aap-gradient-bg inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{saving ? 'Speichert…' : 'Hotspots speichern'}</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleToggleEdit}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#0A0908] px-4 py-2 text-xs font-semibold text-[#F2EDE8] hover:border-[#C4170A]/60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>Hotspots bearbeiten</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Main Split */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px]">
        <div className="p-4 sm:p-5">
          <div
            ref={containerRef}
            onClick={handleCanvasClick}
            className={`relative aspect-[16/9] w-full overflow-hidden rounded-xl border border-white/10 bg-[#0A0908] ${
              editMode ? 'cursor-crosshair' : ''
            }`}
          >
            <img
              src={withBasePath(activeMap.imageUrl)}
              alt={activeMap.title}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover select-none"
              draggable={false}
            />

            {activeMap.spots.map((spot, index) => {
              const isSelected = selectedSpot?.id === spot.id;
              return (
                <button
                  key={spot.id}
                  data-pin="true"
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedSpotId(spot.id);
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

        {/* Right Panel */}
        <div className="flex flex-col justify-between border-t border-white/10 bg-[#0A0908]/60 p-5 lg:border-t-0 lg:border-l">
          {selectedSpot ? (
            editMode ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                  <span className="text-xs font-semibold text-[#F2EDE8]/60 tabular-nums">
                    Pin ({selectedSpot.x}% · {selectedSpot.y}%)
                  </span>
                  <button
                    type="button"
                    onClick={() => deleteSpot(selectedSpot.id)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#F0715E] hover:underline cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Entfernen</span>
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#F2EDE8]/80">
                    Bezeichnung
                  </label>
                  <input
                    type="text"
                    value={selectedSpot.label}
                    onChange={(e) => updateSelectedSpot({ label: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-[#131110] px-3 py-2 text-sm text-[#F2EDE8] focus:border-[#C4170A] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#F2EDE8]/80">
                    Typ / Bereich
                  </label>
                  <input
                    type="text"
                    value={selectedSpot.kind}
                    onChange={(e) => updateSelectedSpot({ kind: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-[#131110] px-3 py-2 text-sm text-[#F2EDE8] focus:border-[#C4170A] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#F2EDE8]/80">
                    Verknüpfter Wiki-Artikel
                  </label>
                  <select
                    value={selectedSpot.targetSlug}
                    onChange={(e) => updateSelectedSpot({ targetSlug: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-[#131110] px-3 py-2 text-sm text-[#F2EDE8] focus:border-[#C4170A] focus:outline-none"
                  >
                    {pages.map((p) => (
                      <option key={p.slug} value={p.slug}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#F2EDE8]/80">
                    Kurzbeschreibung
                  </label>
                  <textarea
                    rows={3}
                    value={selectedSpot.summary}
                    onChange={(e) => updateSelectedSpot({ summary: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-[#131110] px-3 py-2 text-sm text-[#F2EDE8] focus:border-[#C4170A] focus:outline-none"
                  />
                </div>
              </div>
            ) : (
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
                    <span>Artikel öffnen</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )
          ) : (
            <div className="flex flex-col items-center justify-center py-10 text-center text-sm text-[#F2EDE8]/55">
              <MapPin className="mb-2 h-5 w-5" />
              <span>Wähle einen Punkt auf der Karte aus.</span>
            </div>
          )}

          <div className="mt-6 border-t border-white/10 pt-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-[#F2EDE8]/60">
                Markierte Punkte ({activeMap.spots.length})
              </span>
              {editMode && (
                <span className="inline-flex items-center gap-1 text-[11px] text-[#4AB91E]">
                  <Plus className="h-3 w-3" /> Klick auf Karte
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {activeMap.spots.map((spot, i) => (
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
