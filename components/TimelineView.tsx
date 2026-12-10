'use client';

import React, { useMemo, useState } from 'react';
import { TimelineEntry, WikiPage, WikiTimeline } from '@/types/wiki';
import { InlineWikiText } from '@/lib/inline-markup';
import { withBasePath } from '@/lib/assets';
import { useWikiAuth } from '@/lib/auth-context';
import { WikiImage } from './WikiImage';
import { MediaPickerModal } from './MediaPickerModal';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Check,
  Clock,
  Image as ImageIcon,
  Layers,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';

interface VerticalTimelineRendererProps {
  title?: string;
  description?: string;
  layout?: 'vertical' | 'alternating' | 'compact';
  entries: TimelineEntry[];
  knownSlugs: Map<string, string>;
  onNavigatePage: (slug: string, missingTitle?: string) => void;
  knownCategories?: string[] | Map<string, string>;
  onNavigateCategory?: (categoryName: string) => void;
  className?: string;
}

export function VerticalTimelineRenderer({
  title,
  description,
  layout = 'vertical',
  entries,
  knownSlugs,
  onNavigatePage,
  knownCategories,
  onNavigateCategory,
  className = '',
}: VerticalTimelineRendererProps) {
  if (entries.length === 0) {
    return (
      <section
        className={`aap-themed-card aap-shadow-panel my-6 clear-both rounded-2xl bg-[#0A0908]/92 p-6 text-center text-xs text-[#F2EDE8]/60 ${className}`}
      >
        Noch keine Einträge auf diesem Zeitstrahl vorhanden.
      </section>
    );
  }

  const isCompact = layout === 'compact';
  const isAlternating = layout === 'alternating';

  return (
    <section
      className={`aap-themed-card aap-shadow-panel my-8 clear-both rounded-2xl bg-[#0A0908]/92 p-5 sm:p-6 ${className}`}
    >
      {(title || description) && (
        <div className="mb-6 border-b border-black/80 pb-4">
          {title && (
            <div className="flex items-center gap-2.5">
              <Clock className="h-4 w-4 shrink-0 text-[#F0715E]" />
              <h4 className="font-display text-2xl font-semibold text-[#F2EDE8]">
                {title}
              </h4>
            </div>
          )}
          {description && (
            <p className="mt-1.5 text-xs leading-relaxed text-[#F2EDE8]/65">
              {description}
            </p>
          )}
        </div>
      )}

      {isCompact ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {entries.map((entry, idx) => (
            <article
              key={entry.id}
              className="aap-shadow-control flex flex-col justify-between gap-3 rounded-xl bg-[#131110]/90 p-4"
              style={
                entry.accentColor
                  ? { borderLeftColor: entry.accentColor, borderLeftWidth: '3px' }
                  : undefined
              }
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-[11px] font-semibold tracking-wider uppercase tabular-nums text-[#5CD62E]"
                    style={entry.accentColor ? { color: entry.accentColor } : undefined}
                  >
                    {entry.era}
                  </span>
                  <span className="font-mono text-[10px] text-[#F2EDE8]/40 tabular-nums">
                    #{idx + 1}
                  </span>
                </div>
                <h5 className="mt-1 font-display text-lg font-semibold text-[#F2EDE8]">
                  {entry.title}
                </h5>
                {entry.imageUrl && (
                  <div className="mt-3">
                    <WikiImage
                      src={entry.imageUrl}
                      alt={entry.imageCaption || entry.title}
                      caption={entry.imageCaption}
                      aspectClass="aspect-[16/9]"
                      enableLightbox
                    />
                  </div>
                )}
                {entry.detail && (
                  <p className="mt-2.5 text-xs leading-relaxed text-[#F2EDE8]/80 whitespace-pre-line">
                    <InlineWikiText
                      text={entry.detail}
                      knownSlugs={knownSlugs}
                      onNavigatePage={onNavigatePage}
                      knownCategories={knownCategories}
                      onNavigateCategory={onNavigateCategory}
                    />
                  </p>
                )}
              </div>

              {entry.linkSlug && (
                <div className="border-t border-black/80 pt-2.5">
                  <button
                    type="button"
                    onClick={() => onNavigatePage(entry.linkSlug!)}
                    className="aap-wiki-link inline-flex items-center gap-1 text-[11px] font-semibold text-[#5CD62E] hover:underline cursor-pointer"
                  >
                    <span>Artikel öffnen</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      ) : isAlternating ? (
        <div className="relative py-2">
          {/* Central Spine (Desktop) / Left Spine (Mobile) */}
          <div
            aria-hidden="true"
            className="absolute top-2 bottom-2 left-4 w-0.5 md:left-1/2 md:-translate-x-1/2"
            style={{
              background:
                'linear-gradient(180deg, #C4170A 0%, #8B4319 50%, #4AB91E 100%)',
            }}
          />

          <ol className="space-y-8">
            {entries.map((entry, idx) => {
              const isLeft = idx % 2 === 0;
              return (
                <li
                  key={entry.id}
                  className="relative grid grid-cols-1 pl-11 md:grid-cols-2 md:gap-10 md:pl-0"
                >
                  {/* Spine Node Dot */}
                  <span
                    aria-hidden="true"
                    className={`${
                      entry.accentColor ? '' : 'aap-gradient-bg'
                    } absolute left-[9px] top-5 z-10 h-4 w-4 rounded-full ring-4 ring-[#0A0908] shadow-lg md:left-1/2 md:-translate-x-1/2`}
                    style={
                      entry.accentColor
                        ? { backgroundColor: entry.accentColor }
                        : undefined
                    }
                  />

                  <div
                    className={`${
                      isLeft
                        ? 'md:col-start-1 md:pr-4'
                        : 'md:col-start-2 md:pl-4'
                    }`}
                  >
                    <article className="aap-shadow-panel aap-top-accent overflow-hidden rounded-2xl bg-[#131110]/95 p-4 sm:p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className="inline-flex items-center gap-1.5 rounded-md bg-[#0A0908] px-2.5 py-0.5 text-[11px] font-semibold tracking-wider uppercase tabular-nums text-[#5CD62E]"
                          style={
                            entry.accentColor ? { color: entry.accentColor } : undefined
                          }
                        >
                          {entry.era}
                        </span>
                        <span className="font-mono text-[10px] text-[#F2EDE8]/40 tabular-nums">
                          #{String(idx + 1).padStart(2, '0')}
                        </span>
                      </div>

                      <h5 className="font-display text-xl font-semibold leading-snug text-[#F2EDE8]">
                        {entry.title}
                      </h5>

                      {entry.imageUrl && (
                        <WikiImage
                          src={entry.imageUrl}
                          alt={entry.imageCaption || entry.title}
                          caption={entry.imageCaption}
                          aspectClass="aspect-[16/9]"
                          enableLightbox
                        />
                      )}

                      {entry.detail && (
                        <p className="text-xs leading-relaxed text-[#F2EDE8]/82 whitespace-pre-line">
                          <InlineWikiText
                            text={entry.detail}
                            knownSlugs={knownSlugs}
                            onNavigatePage={onNavigatePage}
                            knownCategories={knownCategories}
                            onNavigateCategory={onNavigateCategory}
                          />
                        </p>
                      )}

                      {entry.linkSlug && (
                        <div className="border-t border-black/80 pt-2.5">
                          <button
                            type="button"
                            onClick={() => onNavigatePage(entry.linkSlug!)}
                            className="aap-wiki-link inline-flex items-center gap-1.5 text-xs font-semibold text-[#5CD62E] hover:underline cursor-pointer"
                          >
                            <span>Artikel im Wiki öffnen</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </article>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      ) : (
        <div className="relative pl-7 sm:pl-9">
          {/* Top-to-Bottom Vertical Spine */}
          <div
            aria-hidden="true"
            className="absolute top-2 bottom-2 left-2.5 w-0.5 sm:left-3.5"
            style={{
              background:
                'linear-gradient(180deg, #C4170A 0%, #8B4319 50%, #4AB91E 100%)',
            }}
          />

          <ol className="space-y-6">
            {entries.map((entry, idx) => (
              <li key={entry.id} className="relative">
                <span
                  aria-hidden="true"
                  className={`${
                    entry.accentColor ? '' : 'aap-gradient-bg'
                  } absolute -left-[25px] sm:-left-[29px] top-5 z-10 h-3.5 w-3.5 rounded-full ring-4 ring-[#0A0908] shadow-md`}
                  style={
                    entry.accentColor
                      ? { backgroundColor: entry.accentColor }
                      : undefined
                  }
                />

                <article className="aap-shadow-panel overflow-hidden rounded-2xl bg-[#131110]/92 p-4 sm:p-5">
                  <div
                    className={`grid grid-cols-1 gap-4 ${
                      entry.imageUrl ? 'md:grid-cols-[1fr_240px] md:items-start' : ''
                    }`}
                  >
                    <div className="min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span
                          className="inline-flex items-center rounded-md bg-[#0A0908] px-2.5 py-0.5 text-[11px] font-semibold tracking-wider uppercase aap-themed-accent text-[#5CD62E] tabular-nums"
                          style={
                            entry.accentColor
                              ? { color: entry.accentColor }
                              : undefined
                          }
                        >
                          {entry.era}
                        </span>
                        <span className="font-mono text-[10px] text-[#F2EDE8]/40 tabular-nums">
                          Eintrag {idx + 1}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <h5 className="font-display text-xl font-semibold text-[#F2EDE8]">
                          {entry.title}
                        </h5>
                        {entry.linkSlug && (
                          <button
                            type="button"
                            onClick={() => onNavigatePage(entry.linkSlug!)}
                            className="aap-wiki-link inline-flex items-center gap-1 text-xs font-semibold text-[#5CD62E] hover:underline cursor-pointer"
                          >
                            <span>Artikel</span>
                            <ArrowRight className="h-3 w-3" />
                          </button>
                        )}
                      </div>

                      {entry.detail && (
                        <p className="text-xs sm:text-sm leading-relaxed text-[#F2EDE8]/82 whitespace-pre-line">
                          <InlineWikiText
                            text={entry.detail}
                            knownSlugs={knownSlugs}
                            onNavigatePage={onNavigatePage}
                            knownCategories={knownCategories}
                            onNavigateCategory={onNavigateCategory}
                          />
                        </p>
                      )}
                    </div>

                    {entry.imageUrl && (
                      <div className="w-full">
                        <WikiImage
                          src={entry.imageUrl}
                          alt={entry.imageCaption || entry.title}
                          caption={entry.imageCaption}
                          aspectClass="aspect-[4/3]"
                          enableLightbox
                        />
                      </div>
                    )}
                  </div>
                </article>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}

interface TimelineViewProps {
  timelines: WikiTimeline[];
  pages: WikiPage[];
  knownSlugs: Map<string, string>;
  onNavigatePage: (slug: string, missingTitle?: string) => void;
  onSaveTimelines?: (nextTimelines: WikiTimeline[]) => void;
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function TimelineView({
  timelines,
  pages,
  knownSlugs,
  onNavigatePage,
  onSaveTimelines,
}: TimelineViewProps) {
  const { canEdit } = useWikiAuth();
  const canEditTimeline = canEdit && Boolean(onSaveTimelines);

  const safeTimelines = useMemo<WikiTimeline[]>(() => {
    if (timelines.length > 0) return timelines;
    return [
      {
        id: 'tl-default',
        title: 'AAP Haupt-Zeitstrahl',
        description: 'Chronologische Ereignisse des AAP-Universums.',
        layout: 'vertical',
        entries: [],
        updatedAt: new Date().toISOString(),
      },
    ];
  }, [timelines]);

  const [activeId, setActiveId] = useState<string>(safeTimelines[0].id);
  const currentTimeline = useMemo(
    () => safeTimelines.find((t) => t.id === activeId) || safeTimelines[0],
    [safeTimelines, activeId]
  );

  const [isEditing, setIsEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(currentTimeline.title);
  const [draftDescription, setDraftDescription] = useState(currentTimeline.description);
  const [draftLayout, setDraftLayout] = useState<'vertical' | 'alternating' | 'compact'>(
    currentTimeline.layout || 'vertical'
  );
  const [draftEntries, setDraftEntries] = useState<TimelineEntry[]>(currentTimeline.entries);
  const [imagePickerEntryId, setImagePickerEntryId] = useState<string | null>(null);
  const [previewLayoutOverride, setPreviewLayoutOverride] = useState<
    'vertical' | 'alternating' | 'compact' | null
  >(null);

  const selectTimeline = (tl: WikiTimeline) => {
    setActiveId(tl.id);
    setIsEditing(false);
    setPreviewLayoutOverride(null);
    setDraftTitle(tl.title);
    setDraftDescription(tl.description);
    setDraftLayout(tl.layout || 'vertical');
    setDraftEntries(structuredClone(tl.entries));
  };

  const startEditing = () => {
    setDraftTitle(currentTimeline.title);
    setDraftDescription(currentTimeline.description);
    setDraftLayout(currentTimeline.layout || 'vertical');
    setDraftEntries(structuredClone(currentTimeline.entries));
    setIsEditing(true);
  };

  const handleCreateTimeline = () => {
    if (!onSaveTimelines) return;
    const newTl: WikiTimeline = {
      id: uid('tl'),
      title: `Neuer Zeitstrahl ${safeTimelines.length + 1}`,
      description: 'Von oben nach unten aufgebaute Chronik mit Bildern und Artikellinks.',
      layout: 'vertical',
      updatedAt: new Date().toISOString(),
      entries: [
        {
          id: uid('tle'),
          era: 'Phase I / Jahr',
          title: 'Erster Meilenstein',
          detail: 'Beschreibung des Ereignisses...',
          accentColor: '#4AB91E',
        },
      ],
    };
    const nextList = [...safeTimelines, newTl];
    onSaveTimelines(nextList);
    setActiveId(newTl.id);
    setDraftTitle(newTl.title);
    setDraftDescription(newTl.description);
    setDraftLayout('vertical');
    setDraftEntries(structuredClone(newTl.entries));
    setIsEditing(true);
  };

  const handleDeleteTimeline = () => {
    if (!onSaveTimelines || safeTimelines.length <= 1) return;
    const nextList = safeTimelines.filter((t) => t.id !== currentTimeline.id);
    onSaveTimelines(nextList);
    selectTimeline(nextList[0]);
  };

  const commitEditing = () => {
    if (!onSaveTimelines) return;
    const updated: WikiTimeline = {
      ...currentTimeline,
      title: draftTitle.trim() || currentTimeline.title,
      description: draftDescription.trim(),
      layout: draftLayout,
      entries: draftEntries,
      updatedAt: new Date().toISOString(),
    };
    const exists = safeTimelines.some((t) => t.id === updated.id);
    const nextList = exists
      ? safeTimelines.map((t) => (t.id === updated.id ? updated : t))
      : [...safeTimelines, updated];
    onSaveTimelines(nextList);
    setIsEditing(false);
    setPreviewLayoutOverride(null);
  };

  const addEntryAfter = (afterIdx?: number) => {
    const newEntry: TimelineEntry = {
      id: uid('tle'),
      era: 'Jahr / Epoche',
      title: 'Neuer Meilenstein',
      detail: '',
      accentColor: '#4AB91E',
    };
    setDraftEntries((prev) => {
      if (typeof afterIdx !== 'number' || afterIdx < 0 || afterIdx >= prev.length) {
        return [...prev, newEntry];
      }
      const copy = [...prev];
      copy.splice(afterIdx + 1, 0, newEntry);
      return copy;
    });
  };

  const updateEntry = (entryId: string, patch: Partial<TimelineEntry>) => {
    setDraftEntries((prev) =>
      prev.map((en) => (en.id === entryId ? { ...en, ...patch } : en))
    );
  };

  const moveEntry = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draftEntries.length) return;
    setDraftEntries((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const deleteEntry = (entryId: string) => {
    setDraftEntries((prev) => prev.filter((en) => en.id !== entryId));
  };

  const displayLayout = previewLayoutOverride || currentTimeline.layout || 'vertical';

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-black/80 pb-5">
        <div>
          <p className="grad-text inline-block text-xs font-semibold tracking-[0.2em] uppercase">
            Zeitstrahl-Werkzeug · Von oben nach unten
          </p>
          <h1 className="mt-1 font-display text-4xl font-semibold text-[#F2EDE8] sm:text-5xl">
            {isEditing ? draftTitle || 'Zeitstrahl bearbeiten' : currentTimeline.title}
          </h1>
          {!isEditing && currentTimeline.description && (
            <p className="mt-2 max-w-3xl text-sm text-[#F2EDE8]/70">
              {currentTimeline.description}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isEditing && (
            <div className="aap-shadow-inset flex items-center gap-1 rounded-xl bg-[#0A0908] p-1">
              {(
                [
                  ['vertical', 'Vertikal'],
                  ['alternating', 'Zentral-Abwechselnd'],
                  ['compact', 'Kompakt'],
                ] as const
              ).map(([modeKey, modeLabel]) => {
                const active = displayLayout === modeKey;
                return (
                  <button
                    key={modeKey}
                    type="button"
                    onClick={() => setPreviewLayoutOverride(modeKey)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                      active
                        ? 'aap-gradient-bg text-white shadow'
                        : 'text-[#F2EDE8]/65 hover:text-[#F2EDE8]'
                    }`}
                  >
                    {modeLabel}
                  </button>
                );
              })}
            </div>
          )}

          {canEditTimeline && !isEditing && (
            <>
              <button
                type="button"
                onClick={startEditing}
                className="aap-shadow-control inline-flex items-center gap-1.5 rounded-full bg-[#0A0908] px-4 py-2 text-xs font-semibold text-[#5CD62E] hover:border-[#4AB91E] whitespace-nowrap cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>Zeitstrahl bearbeiten</span>
              </button>
              <button
                type="button"
                onClick={handleCreateTimeline}
                className="aap-gradient-bg aap-shadow-control inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Neuer Zeitstrahl</span>
              </button>
            </>
          )}

          {isEditing && (
            <div className="flex flex-wrap items-center gap-2">
              {safeTimelines.length > 1 && (
                <button
                  type="button"
                  onClick={handleDeleteTimeline}
                  className="aap-shadow-control inline-flex items-center gap-1 rounded-full border border-[#C4170A]/45 bg-[#1a0b0a] px-3.5 py-1.5 text-xs font-medium text-[#F0715E] hover:bg-[#C4170A] hover:text-white cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Zeitstrahl löschen</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="aap-shadow-control inline-flex items-center gap-1 rounded-full bg-[#0A0908] px-3.5 py-1.5 text-xs font-medium text-[#F2EDE8]/75 hover:text-white cursor-pointer"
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

      {/* Timeline Switcher if multiple timelines exist */}
      {safeTimelines.length > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          {safeTimelines.map((tl) => {
            const active = tl.id === currentTimeline.id;
            return (
              <button
                key={tl.id}
                type="button"
                onClick={() => selectTimeline(tl)}
                className={`aap-shadow-control inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                  active
                    ? 'aap-gradient-bg text-white'
                    : 'bg-[#0A0908] text-[#F2EDE8]/75 hover:border-[#4AB91E]'
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                <span>{tl.title}</span>
                <span className="opacity-70 tabular-nums">({tl.entries.length})</span>
              </button>
            );
          })}
        </div>
      )}

      {isEditing ? (
        <div className="space-y-6">
          {/* Timeline Meta Settings */}
          <div className="aap-shadow-panel rounded-2xl bg-[#0A0908]/85 p-5 space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_240px]">
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#F2EDE8]/60">
                  Zeitstrahl-Titel
                </label>
                <input
                  type="text"
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  className="aap-shadow-inset w-full rounded-xl bg-[#131110] px-3.5 py-2 text-sm font-semibold text-[#F2EDE8]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#F2EDE8]/60">
                  Standard-Darstellung
                </label>
                <select
                  value={draftLayout}
                  onChange={(e) =>
                    setDraftLayout(
                      e.target.value as 'vertical' | 'alternating' | 'compact'
                    )
                  }
                  className="aap-shadow-inset w-full rounded-xl bg-[#131110] px-3 py-2 text-xs text-[#F2EDE8]"
                >
                  <option value="vertical">Vertikal (Von oben nach unten)</option>
                  <option value="alternating">Zentral-Abwechselnd (Oben → Unten)</option>
                  <option value="compact">Kompakt-Karten</option>
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#F2EDE8]/60">
                Beschreibung
              </label>
              <input
                type="text"
                value={draftDescription}
                onChange={(e) => setDraftDescription(e.target.value)}
                placeholder="Kurzbeschreibung des Zeitstrahls..."
                className="aap-shadow-inset w-full rounded-xl bg-[#131110] px-3.5 py-2 text-xs text-[#F2EDE8]"
              />
            </div>
          </div>

          {/* Entries Editor */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#5CD62E]">
                Einträge von oben nach unten ({draftEntries.length})
              </span>
              <button
                type="button"
                onClick={() => addEntryAfter()}
                className="aap-gradient-bg aap-shadow-control inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Neuen Eintrag hinzufügen</span>
              </button>
            </div>

            {draftEntries.map((entry, idx) => (
              <div
                key={entry.id}
                className="aap-shadow-panel aap-top-accent overflow-hidden rounded-2xl bg-[#0A0908]/95 p-4 sm:p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/80 pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-[#5CD62E] tabular-nums">
                      #{idx + 1}
                    </span>
                    <input
                      type="color"
                      value={entry.accentColor || '#4AB91E'}
                      onChange={(e) =>
                        updateEntry(entry.id, { accentColor: e.target.value })
                      }
                      title="Marker-Farbe"
                      className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => addEntryAfter(idx)}
                      title="Neuen Eintrag direkt danach einfügen"
                      className="aap-shadow-control inline-flex items-center gap-1 rounded-lg bg-[#131110] px-2.5 py-1 text-[11px] font-medium text-[#5CD62E] hover:border-[#4AB91E] cursor-pointer"
                    >
                      <Plus className="h-3 w-3" />
                      <span>Danach</span>
                    </button>
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveEntry(idx, -1)}
                      title="Nach oben"
                      className="aap-shadow-control rounded-lg bg-[#131110] p-1.5 text-[#F2EDE8]/70 hover:text-white disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === draftEntries.length - 1}
                      onClick={() => moveEntry(idx, 1)}
                      title="Nach unten"
                      className="aap-shadow-control rounded-lg bg-[#131110] p-1.5 text-[#F2EDE8]/70 hover:text-white disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteEntry(entry.id)}
                      title="Eintrag löschen"
                      className="rounded-lg border border-[#C4170A]/40 p-1.5 text-[#F0715E] hover:bg-[#C4170A] hover:text-white cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-[200px_1fr_220px]">
                  <div>
                    <label className="mb-1 block text-[11px] text-[#F2EDE8]/55">
                      Jahr / Epoche / Datum
                    </label>
                    <input
                      type="text"
                      value={entry.era}
                      onChange={(e) => updateEntry(entry.id, { era: e.target.value })}
                      placeholder="z. B. 2025 · Phase II"
                      className="aap-shadow-inset w-full rounded-lg bg-[#131110] px-3 py-1.5 text-xs font-semibold text-[#5CD62E]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-[#F2EDE8]/55">
                      Ereignistitel
                    </label>
                    <input
                      type="text"
                      value={entry.title}
                      onChange={(e) => updateEntry(entry.id, { title: e.target.value })}
                      placeholder="Titel des Ereignisses..."
                      className="aap-shadow-inset w-full rounded-lg bg-[#131110] px-3 py-1.5 text-xs font-semibold text-[#F2EDE8]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-[#F2EDE8]/55">
                      Verknüpfter Artikel (optional)
                    </label>
                    <select
                      value={entry.linkSlug || ''}
                      onChange={(e) =>
                        updateEntry(entry.id, {
                          linkSlug: e.target.value || undefined,
                        })
                      }
                      className="aap-shadow-inset w-full rounded-lg bg-[#131110] px-2.5 py-1.5 text-xs text-[#5CD62E]"
                    >
                      <option value="">Kein Artikellink</option>
                      {pages.map((p) => (
                        <option key={p.slug} value={p.slug}>
                          {p.title}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_280px]">
                  <div>
                    <label className="mb-1 block text-[11px] text-[#F2EDE8]/55">
                      Beschreibung (unterstützt [[Wiki-Links]] &amp; **Fett**)
                    </label>
                    <textarea
                      rows={3}
                      value={entry.detail}
                      onChange={(e) => updateEntry(entry.id, { detail: e.target.value })}
                      placeholder="Was geschieht an diesem Punkt des Zeitstrahls?"
                      className="aap-shadow-inset w-full rounded-lg bg-[#131110] px-3 py-2 text-xs text-[#F2EDE8]/90"
                    />
                  </div>

                  {/* Per-Entry Image Picker */}
                  <div className="aap-shadow-inset rounded-xl bg-[#131110] p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[#F2EDE8]/70">
                        Bild zum Eintrag
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setImagePickerEntryId(entry.id)}
                          className="aap-shadow-control inline-flex items-center gap-1 rounded-lg bg-[#0A0908] px-2.5 py-1 text-[11px] font-semibold text-[#5CD62E] hover:border-[#4AB91E] cursor-pointer"
                        >
                          <ImageIcon className="h-3 w-3" />
                          <span>{entry.imageUrl ? 'Ändern' : 'Bild wählen'}</span>
                        </button>
                        {entry.imageUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              updateEntry(entry.id, {
                                imageUrl: undefined,
                                imageCaption: undefined,
                              })
                            }
                            title="Bild entfernen"
                            className="rounded-lg border border-[#C4170A]/40 p-1 text-[#F0715E] hover:bg-[#C4170A] hover:text-white cursor-pointer"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>

                    {entry.imageUrl ? (
                      <div className="space-y-2">
                        <div className="aspect-[16/9] overflow-hidden rounded-lg bg-[#0A0908]">
                          <img
                            src={withBasePath(entry.imageUrl)}
                            alt={entry.imageCaption || entry.title}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <input
                          type="text"
                          value={entry.imageCaption || ''}
                          onChange={(e) =>
                            updateEntry(entry.id, {
                              imageCaption: e.target.value || undefined,
                            })
                          }
                          placeholder="Bildunterschrift (optional)..."
                          className="aap-shadow-inset w-full rounded bg-[#0A0908] px-2 py-1 text-[11px] text-[#F2EDE8]/85"
                        />
                      </div>
                    ) : (
                      <div className="flex h-20 items-center justify-center rounded-lg border border-dashed border-white/10 text-[11px] text-[#F2EDE8]/40">
                        Kein Bild ausgewählt
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}

            <button
              type="button"
              onClick={() => addEntryAfter()}
              className="aap-shadow-control flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-[#4AB91E]/45 bg-[#0A0908]/60 py-3.5 text-xs font-semibold text-[#5CD62E] hover:bg-[#4AB91E]/10 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Weiteren Meilenstein unten anfügen</span>
            </button>
          </div>
        </div>
      ) : (
        <VerticalTimelineRenderer
          layout={displayLayout}
          entries={currentTimeline.entries}
          knownSlugs={knownSlugs}
          onNavigatePage={onNavigatePage}
          className="my-0"
        />
      )}

      <MediaPickerModal
        isOpen={imagePickerEntryId !== null}
        allowedMediaType="image"
        initialCategory="all"
        selectedUrl={
          draftEntries.find((e) => e.id === imagePickerEntryId)?.imageUrl
        }
        onClose={() => setImagePickerEntryId(null)}
        onSelect={(asset) => {
          if (!imagePickerEntryId) return;
          updateEntry(imagePickerEntryId, {
            imageUrl: asset.url,
            imageCaption: asset.caption || asset.title,
          });
          setImagePickerEntryId(null);
        }}
      />
    </div>
  );
}
