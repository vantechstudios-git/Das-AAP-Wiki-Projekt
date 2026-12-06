'use client';

import React, { useState } from 'react';
import {
  HotspotMap,
  InfoboxTemplate,
  WikiBlock,
  WikiCategory,
  WikiPage,
  WikiPageBackground,
  WikiPageType,
} from '@/types/wiki';
import { importFandomWikitext } from '@/lib/wikitext-importer';
import { slugifyTitle } from '@/lib/inline-markup';
import { MediaPickerModal } from './MediaPickerModal';
import {
  ArrowDown,
  ArrowUp,
  Bold,
  Copy,
  FileCode2,
  Heading2,
  Image as ImageIcon,
  Images,
  Italic,
  Link2,
  List,
  MapPin,
  Palette,
  PanelRight,
  Plus,
  Quote,
  Save,
  ShieldAlert,
  Trash2,
  Type,
  X,
} from 'lucide-react';

interface BlockEditorProps {
  initialPage: WikiPage;
  isNew: boolean;
  allPages: WikiPage[];
  categories: WikiCategory[];
  templates: InfoboxTemplate[];
  hotspotMaps: HotspotMap[];
  onSave: (page: WikiPage, revisionNote: string) => Promise<void>;
  onCancel: () => void;
  onDelete?: (slug: string) => Promise<void>;
}

function uid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

export function BlockEditor({
  initialPage,
  isNew,
  allPages,
  categories,
  templates,
  hotspotMaps,
  onSave,
  onCancel,
  onDelete,
}: BlockEditorProps) {
  const [draft, setDraft] = useState<WikiPage>(() => structuredClone(initialPage));
  const [revisionNote, setRevisionNote] = useState<string>(
    isNew ? 'Neue Seite angelegt' : 'Inhalt aktualisiert'
  );
  const [newCategoryInput, setNewCategoryInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [importOpen, setImportOpen] = useState(false);
  const [rawWikitext, setRawWikitext] = useState('');

  const [mediaTarget, setMediaTarget] = useState<{
    onSelect: (url: string) => void;
  } | null>(null);

  const [linkPickerTarget, setLinkPickerTarget] = useState<{
    blockId: string;
    onInsert: (wikiLink: string) => void;
  } | null>(null);
  const [linkSearch, setLinkSearch] = useState('');

  const updateBlock = (id: string, updater: (block: WikiBlock) => WikiBlock) => {
    setDraft((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) => (b.id === id ? updater(b) : b)),
    }));
  };

  const moveBlock = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= draft.blocks.length) return;
    setDraft((prev) => {
      const next = [...prev.blocks];
      const [item] = next.splice(index, 1);
      next.splice(targetIdx, 0, item);
      return { ...prev, blocks: next };
    });
  };

  const duplicateBlock = (index: number) => {
    setDraft((prev) => {
      const clone = structuredClone(prev.blocks[index]);
      clone.id = uid(clone.type);
      const next = [...prev.blocks];
      next.splice(index + 1, 0, clone);
      return { ...prev, blocks: next };
    });
  };

  const removeBlock = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      blocks: prev.blocks.filter((b) => b.id !== id),
    }));
  };

  const addBlock = (type: WikiBlock['type'], template?: InfoboxTemplate) => {
    let created: WikiBlock;
    switch (type) {
      case 'heading':
        created = { id: uid('h2'), type: 'heading', level: 2, text: 'Neuer Abschnitt' };
        break;
      case 'paragraph':
        created = { id: uid('p'), type: 'paragraph', text: '' };
        break;
      case 'quote':
        created = { id: uid('quote'), type: 'quote', text: '', attribution: '' };
        break;
      case 'list':
        created = { id: uid('list'), type: 'list', ordered: false, items: [''] };
        break;
      case 'image':
        created = {
          id: uid('img'),
          type: 'image',
          url: '/temp/temp-aap-hero.svg',
          alt: draft.title || 'Illustration',
          caption: '',
          align: 'center',
        };
        break;
      case 'gallery':
        created = {
          id: uid('gal'),
          type: 'gallery',
          title: 'Galerie',
          mode: 'grid',
          items: [
            {
              id: uid('gi'),
              url: '/temp/temp-der-flexer.svg',
              label: 'Eintrag',
            },
          ],
        };
        break;
      case 'infobox': {
        const tpl = template || templates[0];
        created = {
          id: uid('box'),
          type: 'infobox',
          templateName: tpl?.name || 'Infobox',
          title: draft.title || 'Titel',
          tabs: [
            {
              id: uid('tab'),
              label: 'Haupt',
              imageUrl: '/temp/temp-rodriguez-haupt.svg',
              caption: '',
            },
          ],
          fields: (tpl?.defaultFields || ['Alias', 'Zugehörigkeit']).map((k) => ({
            id: uid('f'),
            key: k,
            value: '',
          })),
        };
        break;
      }
      case 'spoiler':
        created = {
          id: uid('sp'),
          type: 'spoiler',
          title: 'Spoilerwarnung — Weiterführende Lore aufdecken',
          warningText:
            'Der folgende Abschnitt enthält tiefgehende Handlungsdetails.',
        };
        break;
      case 'hotspot_map':
        created = {
          id: uid('map'),
          type: 'hotspot_map',
          mapId: hotspotMaps[0]?.id || 'bad-voslau-map',
          title: 'Interaktive Übersichtskarte',
        };
        break;
    }

    setDraft((prev) => ({
      ...prev,
      blocks: [...prev.blocks, created],
    }));
  };

  const handleAddCategory = (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    if (!draft.categories.includes(trimmed)) {
      setDraft((prev) => ({ ...prev, categories: [...prev.categories, trimmed] }));
    }
    setNewCategoryInput('');
  };

  const handleImportWikitext = () => {
    if (!rawWikitext.trim()) return;
    const result = importFandomWikitext(rawWikitext);
    setDraft((prev) => ({
      ...prev,
      title: prev.title.trim() ? prev.title : result.title || 'Importierter Artikel',
      pageType: result.pageType,
      categories: Array.from(new Set([...prev.categories, ...result.categories])),
      blocks: result.blocks,
    }));
    setRawWikitext('');
    setImportOpen(false);
    setRevisionNote('Aus Fandom-Wikitext importiert');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.title.trim()) {
      setError('Bitte einen Seitentitel angeben.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const cleanSlug = isNew ? slugifyTitle(draft.title) : draft.slug;
      await onSave({ ...draft, slug: cleanSlug }, revisionNote);
    } catch {
      setError('Änderungen konnten nicht gespeichert werden.');
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'w-full rounded-lg border border-white/15 bg-[#0A0908] px-3 py-2 text-sm text-[#F2EDE8] placeholder:text-[#F2EDE8]/35 focus:border-[#C4170A] focus:outline-none';

  return (
    <form onSubmit={handleSave} className="space-y-8 pb-20">
      {/* Sticky Editor Action Header */}
      <div className="aap-top-accent sticky top-[72px] z-20 flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-2xl border border-white/15 bg-[#131110]/95 px-5 py-3.5 backdrop-blur-md">
        <div>
          <p className="text-xs font-semibold text-[#F0715E]">
            {isNew ? 'Neue Wiki-Seite erstellen' : `Bearbeite: ${draft.title}`}
          </p>
          <p className="text-xs text-[#F2EDE8]/55">
            Visueller Block-Editor — kein HTML nötig
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#0A0908] px-3.5 py-2 text-xs font-medium text-[#F2EDE8] hover:border-[#4AB91E]/60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileCode2 className="h-3.5 w-3.5" />
            <span>Wikitext importieren</span>
          </button>

          <button
            type="button"
            onClick={onCancel}
            className="rounded-full border border-white/15 bg-[#0A0908] px-4 py-2 text-xs font-medium text-[#F2EDE8] hover:border-white/30 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Abbrechen
          </button>

          <button
            type="submit"
            disabled={saving}
            className="aap-gradient-bg inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold text-white disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? 'Speichert…' : 'Änderungen veröffentlichen'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[#C4170A] bg-[#C4170A]/15 px-4 py-3 text-sm font-medium text-[#F0715E]">
          {error}
        </div>
      )}

      {/* Page Metadata Section */}
      <section className="rounded-2xl border border-white/10 bg-[#131110] p-6 space-y-5">
        <h2 className="font-display italic text-2xl font-semibold text-[#F2EDE8]">
          Seiten-Metadaten &amp; Kategorien
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#F2EDE8]/65">
              Seitentitel
            </label>
            <input
              type="text"
              required
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              placeholder="z. B. Rodriguez Sanchez"
              className={inputClass}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#F2EDE8]/65">
              Untertitel / Rolle
            </label>
            <input
              type="text"
              value={draft.subtitle}
              onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })}
              placeholder="Kurze Einordnung für den Kopfbereich"
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[#F2EDE8]/65">
            Kurzbeschreibung (für Suche &amp; Übersichten)
          </label>
          <textarea
            rows={2}
            value={draft.summary}
            onChange={(e) => setDraft({ ...draft, summary: e.target.value })}
            className={inputClass}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#F2EDE8]/65">
              Artikeltyp
            </label>
            <select
              value={draft.pageType}
              onChange={(e) =>
                setDraft({ ...draft, pageType: e.target.value as WikiPageType })
              }
              className={inputClass}
            >
              <option value="character">Charakter</option>
              <option value="work">Werk (Film / Spiel / Buch)</option>
              <option value="location">Schauplatz / Ort</option>
              <option value="system">System / Magie</option>
              <option value="hub">Portal / Übersicht</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#F2EDE8]/65">
              Sichtbarkeit
            </label>
            <select
              value={draft.status}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  status: e.target.value as 'published' | 'draft',
                })
              }
              className={inputClass}
            >
              <option value="published">Veröffentlicht (Öffentlich)</option>
              <option value="draft">Entwurf</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#F2EDE8]/65">
              Änderungsnotiz (Versionierung)
            </label>
            <input
              type="text"
              value={revisionNote}
              onChange={(e) => setRevisionNote(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        {/* Categories Editor */}
        <div className="border-t border-white/10 pt-4">
          <label className="block text-xs font-semibold text-[#F2EDE8]/65">
            Kategorien zuweisen
          </label>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {draft.categories.map((cat) => (
              <span
                key={cat}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0A0908] px-2.5 py-1 text-xs font-medium text-[#F2EDE8]"
              >
                <span>{cat}</span>
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      categories: draft.categories.filter((c) => c !== cat),
                    })
                  }
                  aria-label={`${cat} entfernen`}
                  className="text-[#F2EDE8]/55 hover:text-[#E62310] cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}

            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={newCategoryInput}
                onChange={(e) => setNewCategoryInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCategory(newCategoryInput);
                  }
                }}
                placeholder="Neue Kategorie…"
                className="rounded-lg border border-white/15 bg-[#0A0908] px-2.5 py-1 text-xs text-[#F2EDE8]"
              />
              <button
                type="button"
                onClick={() => handleAddCategory(newCategoryInput)}
                className="rounded-lg border border-white/15 bg-[#0A0908] px-2.5 py-1 text-xs font-medium text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
              >
                +
              </button>
            </div>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#F2EDE8]/55">
            <span>Vorschläge:</span>
            {categories
              .filter((c) => !draft.categories.includes(c.name))
              .map((c) => (
                <button
                  key={c.slug}
                  type="button"
                  onClick={() => handleAddCategory(c.name)}
                  className="underline decoration-white/20 hover:text-[#5CD62E] cursor-pointer"
                >
                  + {c.name}
                </button>
              ))}
          </div>
        </div>

        {/* Custom Page Background & Cover */}
        <div className="border-t border-white/10 pt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-[#F2EDE8]">
                <Palette className="h-4 w-4 text-[#F0715E]" />
                <span>Seiten-Hintergrund (Custom Background)</span>
              </h3>
              <p className="text-xs text-[#F2EDE8]/55">
                Hintergrund hinter dem zentralen Fandom-Artikelblatt festlegen — kein CSS erforderlich.
              </p>
            </div>

            <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-[#0A0908] p-1 text-xs">
              {(
                [
                  ['default', 'Standard'],
                  ['gradient', 'Farbverlauf'],
                  ['image', 'Hintergrundbild'],
                ] as const
              ).map(([mode, label]) => {
                const activeMode = draft.background?.mode || 'default';
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      const nextBg: WikiPageBackground = {
                        mode,
                        color: draft.background?.color || '#250D0B',
                        secondaryColor: draft.background?.secondaryColor || '#0E1A0D',
                        imageUrl: draft.background?.imageUrl || '/temp/temp-aap-hero.svg',
                        overlayOpacity: draft.background?.overlayOpacity ?? 0.68,
                        blur: draft.background?.blur ?? true,
                      };
                      setDraft({ ...draft, background: nextBg });
                    }}
                    className={`rounded-lg px-3 py-1 font-medium cursor-pointer ${
                      activeMode === mode
                        ? 'aap-gradient-bg text-white'
                        : 'text-[#F2EDE8]/65 hover:text-[#F2EDE8]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {draft.background?.mode === 'gradient' && (
            <div className="grid grid-cols-1 gap-4 rounded-xl border border-white/10 bg-[#0A0908] p-4 sm:grid-cols-2">
              <div className="space-y-3">
                <p className="text-xs font-semibold text-[#F2EDE8]/70">
                  Schnell-Presets
                </p>
                <div className="flex flex-wrap gap-2">
                  {[
                    { label: 'Untergrund-Burgund', c1: '#250D0B', c2: '#0E1A0D' },
                    { label: 'Blutrot Obsidian', c1: '#2E0A07', c2: '#0A0908' },
                    { label: 'Weltreich-Smaragd', c1: '#0A1E0E', c2: '#0A0908' },
                    { label: 'GP-Bernstein', c1: '#241509', c2: '#0A0908' },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          background: {
                            ...draft.background,
                            mode: 'gradient',
                            color: preset.c1,
                            secondaryColor: preset.c2,
                          },
                        })
                      }
                      className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#131110] px-2.5 py-1.5 text-xs text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
                    >
                      <span
                        className="h-3 w-3 rounded-sm border border-white/20"
                        style={{
                          background: `linear-gradient(135deg, ${preset.c1}, ${preset.c2})`,
                        }}
                      />
                      <span>{preset.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#F2EDE8]/65">
                    Farbe Links / Oben
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={draft.background.color || '#250D0B'}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          background: {
                            ...draft.background,
                            mode: 'gradient',
                            color: e.target.value,
                          },
                        })
                      }
                      className="h-9 w-12 cursor-pointer rounded border border-white/15 bg-transparent"
                    />
                    <span className="font-mono text-xs text-[#F2EDE8]/65">
                      {draft.background.color || '#250D0B'}
                    </span>
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#F2EDE8]/65">
                    Farbe Rechts / Unten
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={draft.background.secondaryColor || '#0E1A0D'}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          background: {
                            ...draft.background,
                            mode: 'gradient',
                            secondaryColor: e.target.value,
                          },
                        })
                      }
                      className="h-9 w-12 cursor-pointer rounded border border-white/15 bg-transparent"
                    />
                    <span className="font-mono text-xs text-[#F2EDE8]/65">
                      {draft.background.secondaryColor || '#0E1A0D'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {draft.background?.mode === 'image' && (
            <div className="grid grid-cols-1 gap-4 rounded-xl border border-white/10 bg-[#0A0908] p-4 sm:grid-cols-[1fr_200px]">
              <div className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#F2EDE8]/65">
                    Hintergrundbild-URL
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={draft.background.imageUrl || ''}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          background: {
                            ...draft.background,
                            mode: 'image',
                            imageUrl: e.target.value,
                          },
                        })
                      }
                      placeholder="/uploads/... oder Bild-URL"
                      className={`${inputClass} flex-1`}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setMediaTarget({
                          onSelect: (url) =>
                            setDraft((prev) => ({
                              ...prev,
                              background: {
                                ...prev.background,
                                mode: 'image',
                                imageUrl: url,
                              },
                            })),
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#131110] px-3 py-2 text-xs font-medium text-[#F2EDE8] hover:border-[#4AB91E] whitespace-nowrap cursor-pointer"
                    >
                      <ImageIcon className="h-3.5 w-3.5" />
                      <span>Mediathek / Upload</span>
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-6 text-xs text-[#F2EDE8]/70">
                  <label className="flex items-center gap-2">
                    <span>Abdunkelung:</span>
                    <input
                      type="range"
                      min={0.3}
                      max={0.92}
                      step={0.05}
                      value={draft.background.overlayOpacity ?? 0.68}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          background: {
                            ...draft.background,
                            mode: 'image',
                            overlayOpacity: Number(e.target.value),
                          },
                        })
                      }
                      className="accent-[#C4170A]"
                    />
                    <span className="font-mono tabular-nums">
                      {Math.round((draft.background.overlayOpacity ?? 0.68) * 100)}%
                    </span>
                  </label>

                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(draft.background.blur)}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          background: {
                            ...draft.background,
                            mode: 'image',
                            blur: e.target.checked,
                          },
                        })
                      }
                      className="accent-[#4AB91E]"
                    />
                    <span>Leichte Unschärfe (Lesbarkeit)</span>
                  </label>
                </div>
              </div>

              {/* Mini Background Preview */}
              <div className="relative flex h-24 items-center justify-center overflow-hidden rounded-xl border border-white/15 bg-[#131110]">
                {draft.background.imageUrl && (
                  <img
                    src={draft.background.imageUrl}
                    alt="Hintergrund-Vorschau"
                    referrerPolicy="no-referrer"
                    className={`absolute inset-0 h-full w-full object-cover ${
                      draft.background.blur ? 'scale-105 blur-[2px]' : ''
                    }`}
                  />
                )}
                <div
                  className="absolute inset-0"
                  style={{
                    backgroundColor: `rgba(10, 9, 8, ${
                      draft.background.overlayOpacity ?? 0.68
                    })`,
                  }}
                />
                <div className="relative z-10 rounded-lg border border-white/15 bg-[#131110]/90 px-3 py-1.5 text-[11px] font-medium text-[#F2EDE8]">
                  Artikel-Blatt
                </div>
              </div>
            </div>
          )}

          {/* Optional Card Thumbnail */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <span className="text-xs font-semibold text-[#F2EDE8]/65">
              Vorschaubild (Karten / Verzeichnis):
            </span>
            <input
              type="text"
              value={draft.featuredImage || ''}
              onChange={(e) => setDraft({ ...draft, featuredImage: e.target.value })}
              placeholder="/temp/temp-rodriguez-haupt.svg"
              className="flex-1 min-w-[200px] rounded-lg border border-white/15 bg-[#0A0908] px-3 py-1.5 text-xs text-[#F2EDE8]"
            />
            <button
              type="button"
              onClick={() =>
                setMediaTarget({
                  onSelect: (url) => setDraft((prev) => ({ ...prev, featuredImage: url })),
                })
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0A0908] px-3 py-1.5 text-xs font-medium text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
            >
              <ImageIcon className="h-3.5 w-3.5" />
              <span>Bild wählen</span>
            </button>
          </div>
        </div>
      </section>

      {/* Block List */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display italic text-2xl font-semibold text-[#F2EDE8]">
            Inhaltsblöcke ({draft.blocks.length})
          </h2>
          <p className="text-xs text-[#F2EDE8]/55">
            Nutze „Wiki-Seite verlinken“ in Textblöcken, um Seiten per Klick zu verknüpfen.
          </p>
        </div>

        {draft.blocks.map((block, index) => (
          <div
            key={block.id}
            className="rounded-2xl border border-white/10 bg-[#131110] p-4 sm:p-5"
          >
            {/* Block Header */}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
              <span className="text-xs font-semibold text-[#F2EDE8]/65">
                {index + 1}.{' '}
                {block.type === 'heading'
                  ? `Überschrift (H${block.level})`
                  : block.type === 'paragraph'
                  ? 'Textabsatz'
                  : block.type === 'quote'
                  ? 'Zitat'
                  : block.type === 'list'
                  ? 'Aufzählung / Liste'
                  : block.type === 'image'
                  ? 'Einzelbild'
                  : block.type === 'gallery'
                  ? `Galerie (${block.mode === 'slideshow' ? 'Slideshow' : 'Raster'})`
                  : block.type === 'infobox'
                  ? `Infobox (${block.templateName})`
                  : block.type === 'spoiler'
                  ? 'Spoiler-Trenner'
                  : 'Interaktive Hotspot-Karte'}
              </span>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => moveBlock(index, -1)}
                  disabled={index === 0}
                  title="Nach oben"
                  className="rounded p-1.5 text-[#F2EDE8]/60 hover:bg-white/10 disabled:opacity-25 cursor-pointer"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveBlock(index, 1)}
                  disabled={index === draft.blocks.length - 1}
                  title="Nach unten"
                  className="rounded p-1.5 text-[#F2EDE8]/60 hover:bg-white/10 disabled:opacity-25 cursor-pointer"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => duplicateBlock(index)}
                  title="Duplizieren"
                  className="rounded p-1.5 text-[#F2EDE8]/60 hover:bg-white/10 cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => removeBlock(block.id)}
                  title="Block löschen"
                  className="rounded p-1.5 text-[#F0715E] hover:bg-[#C4170A]/20 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {block.type === 'heading' && (
              <div className="flex flex-wrap gap-3">
                <select
                  value={block.level}
                  onChange={(e) =>
                    updateBlock(block.id, (b) =>
                      b.type === 'heading'
                        ? { ...b, level: Number(e.target.value) as 2 | 3 }
                        : b
                    )
                  }
                  className="rounded-lg border border-white/15 bg-[#0A0908] px-3 py-2 text-xs font-semibold text-[#F2EDE8]"
                >
                  <option value={2}>Hauptabschnitt (H2)</option>
                  <option value={3}>Unterabschnitt (H3)</option>
                </select>
                <input
                  type="text"
                  value={block.text}
                  onChange={(e) =>
                    updateBlock(block.id, (b) =>
                      b.type === 'heading' ? { ...b, text: e.target.value } : b
                    )
                  }
                  className="flex-1 min-w-[200px] rounded-lg border border-white/15 bg-[#0A0908] px-3 py-2 font-display italic text-lg font-semibold text-[#F2EDE8]"
                />
              </div>
            )}

            {block.type === 'paragraph' && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      updateBlock(block.id, (b) =>
                        b.type === 'paragraph'
                          ? { ...b, text: `${b.text}${b.text ? ' ' : ''}**fetter Text**` }
                          : b
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#0A0908] px-2.5 py-1 text-xs font-medium text-[#F2EDE8] hover:border-white/30 cursor-pointer"
                  >
                    <Bold className="h-3 w-3" /> Fett
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateBlock(block.id, (b) =>
                        b.type === 'paragraph'
                          ? { ...b, text: `${b.text}${b.text ? ' ' : ''}*kursiver Text*` }
                          : b
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#0A0908] px-2.5 py-1 text-xs font-medium text-[#F2EDE8] hover:border-white/30 cursor-pointer"
                  >
                    <Italic className="h-3 w-3" /> Kursiv
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setLinkPickerTarget({
                        blockId: block.id,
                        onInsert: (wikiLink) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'paragraph'
                              ? { ...b, text: `${b.text}${b.text ? ' ' : ''}${wikiLink}` }
                              : b
                          ),
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-[#4AB91E]/40 bg-[#4AB91E]/10 px-2.5 py-1 text-xs font-semibold text-[#5CD62E] hover:bg-[#4AB91E]/20 cursor-pointer"
                  >
                    <Link2 className="h-3 w-3" /> Wiki-Seite verlinken
                  </button>
                </div>
                <textarea
                  rows={4}
                  value={block.text}
                  onChange={(e) =>
                    updateBlock(block.id, (b) =>
                      b.type === 'paragraph' ? { ...b, text: e.target.value } : b
                    )
                  }
                  placeholder="Schreibe hier deinen Absatz… Absätze durch Leerzeile trennen."
                  className="w-full rounded-lg border border-white/15 bg-[#0A0908] px-3 py-2.5 text-sm leading-relaxed text-[#F2EDE8] focus:border-[#C4170A] focus:outline-none"
                />
              </div>
            )}

            {block.type === 'quote' && (
              <div className="space-y-2.5">
                <textarea
                  rows={3}
                  value={block.text}
                  onChange={(e) =>
                    updateBlock(block.id, (b) =>
                      b.type === 'quote' ? { ...b, text: e.target.value } : b
                    )
                  }
                  placeholder="Zitattext…"
                  className="w-full rounded-lg border border-white/15 bg-[#0A0908] px-3 py-2 font-display italic text-base text-[#F2EDE8]"
                />
                <input
                  type="text"
                  value={block.attribution || ''}
                  onChange={(e) =>
                    updateBlock(block.id, (b) =>
                      b.type === 'quote' ? { ...b, attribution: e.target.value } : b
                    )
                  }
                  placeholder="Sprecher / Quelle (optional)"
                  className={inputClass}
                />
              </div>
            )}

            {block.type === 'list' && (
              <div className="space-y-2">
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F2EDE8]/70">
                  <input
                    type="checkbox"
                    checked={block.ordered}
                    onChange={(e) =>
                      updateBlock(block.id, (b) =>
                        b.type === 'list' ? { ...b, ordered: e.target.checked } : b
                      )
                    }
                  />
                  Nummerierte Liste
                </label>
                {block.items.map((item, itemIdx) => (
                  <div key={itemIdx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={item}
                      onChange={(e) =>
                        updateBlock(block.id, (b) => {
                          if (b.type !== 'list') return b;
                          const next = [...b.items];
                          next[itemIdx] = e.target.value;
                          return { ...b, items: next };
                        })
                      }
                      placeholder="z. B. **Name** - Beschreibung"
                      className="flex-1 rounded-lg border border-white/15 bg-[#0A0908] px-3 py-1.5 text-sm text-[#F2EDE8]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateBlock(block.id, (b) =>
                          b.type === 'list'
                            ? { ...b, items: b.items.filter((_, i) => i !== itemIdx) }
                            : b
                        )
                      }
                      className="p-1.5 text-[#F0715E] hover:bg-[#C4170A]/20 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    updateBlock(block.id, (b) =>
                      b.type === 'list' ? { ...b, items: [...b.items, ''] } : b
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#0A0908] px-3 py-1 text-xs font-medium text-[#F2EDE8] hover:border-white/30 cursor-pointer"
                >
                  <Plus className="h-3 w-3" /> Punkt hinzufügen
                </button>
              </div>
            )}

            {block.type === 'image' && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-[160px_1fr]">
                <div className="space-y-2">
                  <div className="aspect-[4/3] overflow-hidden rounded-lg border border-white/15 bg-[#0A0908]">
                    <img
                      src={block.url}
                      alt={block.alt}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setMediaTarget({
                        onSelect: (url) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'image' ? { ...b, url } : b
                          ),
                      })
                    }
                    className="w-full rounded-lg border border-white/15 bg-[#0A0908] px-2.5 py-1.5 text-xs font-medium text-[#5CD62E] hover:border-[#4AB91E] cursor-pointer"
                  >
                    Bild wählen / hochladen
                  </button>
                </div>
                <div className="space-y-2.5">
                  <input
                    type="text"
                    value={block.caption || ''}
                    onChange={(e) =>
                      updateBlock(block.id, (b) =>
                        b.type === 'image' ? { ...b, caption: e.target.value } : b
                      )
                    }
                    placeholder="Bildunterschrift"
                    className={inputClass}
                  />
                  <select
                    value={block.align}
                    onChange={(e) =>
                      updateBlock(block.id, (b) =>
                        b.type === 'image'
                          ? {
                              ...b,
                              align: e.target.value as 'left' | 'right' | 'center' | 'wide',
                            }
                          : b
                      )
                    }
                    className="rounded-lg border border-white/15 bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8]"
                  >
                    <option value="center">Zentriert</option>
                    <option value="left">Links umfließend</option>
                    <option value="right">Rechts umfließend</option>
                    <option value="wide">Volle Spaltenbreite</option>
                  </select>
                </div>
              </div>
            )}

            {block.type === 'gallery' && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-3">
                  <input
                    type="text"
                    value={block.title || ''}
                    onChange={(e) =>
                      updateBlock(block.id, (b) =>
                        b.type === 'gallery' ? { ...b, title: e.target.value } : b
                      )
                    }
                    placeholder="Galerie-Titel (optional)"
                    className="flex-1 rounded-lg border border-white/15 bg-[#0A0908] px-3 py-1.5 text-xs text-[#F2EDE8]"
                  />
                  <select
                    value={block.mode}
                    onChange={(e) =>
                      updateBlock(block.id, (b) =>
                        b.type === 'gallery'
                          ? { ...b, mode: e.target.value as 'grid' | 'slideshow' }
                          : b
                      )
                    }
                    className="rounded-lg border border-white/15 bg-[#0A0908] px-3 py-1.5 text-xs text-[#F2EDE8]"
                  >
                    <option value="grid">Karten-Raster</option>
                    <option value="slideshow">Slideshow</option>
                  </select>
                </div>

                <div className="space-y-2">
                  {block.items.map((item, idx) => (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-[#0A0908] p-2.5"
                    >
                      <img
                        src={item.url}
                        alt={item.label}
                        referrerPolicy="no-referrer"
                        className="h-12 w-12 rounded object-cover border border-white/15"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setMediaTarget({
                            onSelect: (url) =>
                              updateBlock(block.id, (b) => {
                                if (b.type !== 'gallery') return b;
                                const items = b.items.map((it, i) =>
                                  i === idx ? { ...it, url } : it
                                );
                                return { ...b, items };
                              }),
                          })
                        }
                        className="rounded border border-white/15 bg-[#131110] px-2 py-1 text-[11px] font-medium text-[#5CD62E] cursor-pointer"
                      >
                        Bild
                      </button>
                      <input
                        type="text"
                        value={item.label}
                        onChange={(e) =>
                          updateBlock(block.id, (b) => {
                            if (b.type !== 'gallery') return b;
                            const items = b.items.map((it, i) =>
                              i === idx ? { ...it, label: e.target.value } : it
                            );
                            return { ...b, items };
                          })
                        }
                        placeholder="Titel / Beschriftung"
                        className="flex-1 min-w-[140px] rounded border border-white/15 bg-[#131110] px-2.5 py-1 text-xs text-[#F2EDE8]"
                      />
                      <select
                        value={item.linkSlug || ''}
                        onChange={(e) =>
                          updateBlock(block.id, (b) => {
                            if (b.type !== 'gallery') return b;
                            const items = b.items.map((it, i) =>
                              i === idx
                                ? { ...it, linkSlug: e.target.value || undefined }
                                : it
                            );
                            return { ...b, items };
                          })
                        }
                        className="rounded border border-white/15 bg-[#131110] px-2 py-1 text-xs text-[#F2EDE8]"
                      >
                        <option value="">Kein Artikel-Link</option>
                        {allPages.map((p) => (
                          <option key={p.slug} value={p.slug}>
                            → {p.title}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          updateBlock(block.id, (b) =>
                            b.type === 'gallery'
                              ? { ...b, items: b.items.filter((_, i) => i !== idx) }
                              : b
                          )
                        }
                        className="p-1 text-[#F0715E] cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      updateBlock(block.id, (b) =>
                        b.type === 'gallery'
                          ? {
                              ...b,
                              items: [
                                ...b.items,
                                {
                                  id: uid('gi'),
                                  url: '/temp/temp-jason-black.svg',
                                  label: 'Neues Element',
                                },
                              ],
                            }
                          : b
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#0A0908] px-3 py-1 text-xs font-medium text-[#F2EDE8] cursor-pointer"
                  >
                    <Plus className="h-3 w-3" /> Galerie-Element hinzufügen
                  </button>
                </div>
              </div>
            )}

            {block.type === 'infobox' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#F2EDE8]/65">
                      Infobox-Überschrift
                    </label>
                    <input
                      type="text"
                      value={block.title}
                      onChange={(e) =>
                        updateBlock(block.id, (b) =>
                          b.type === 'infobox' ? { ...b, title: e.target.value } : b
                        )
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#F2EDE8]/65">
                      Vorlage / Bezeichnung
                    </label>
                    <input
                      type="text"
                      value={block.templateName}
                      onChange={(e) =>
                        updateBlock(block.id, (b) =>
                          b.type === 'infobox'
                            ? { ...b, templateName: e.target.value }
                            : b
                        )
                      }
                      className={inputClass}
                    />
                  </div>
                </div>

                {/* Tabber Editor */}
                <div className="rounded-xl border border-white/10 bg-[#0A0908] p-3 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#F2EDE8]">
                      Bild-Tabs (Tabber)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateBlock(block.id, (b) =>
                          b.type === 'infobox'
                            ? {
                                ...b,
                                tabs: [
                                  ...b.tabs,
                                  {
                                    id: uid('tab'),
                                    label: 'Neue Form',
                                    imageUrl: '/temp/temp-rodriguez-ura.svg',
                                    caption: '',
                                  },
                                ],
                              }
                            : b
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#131110] px-2.5 py-1 text-[11px] font-semibold text-[#5CD62E] cursor-pointer"
                    >
                      <Plus className="h-3 w-3" /> Tab hinzufügen
                    </button>
                  </div>

                  {block.tabs.map((tab, tIdx) => (
                    <div
                      key={tab.id}
                      className="flex flex-wrap items-center gap-2 rounded-lg border border-white/10 bg-[#131110] p-2"
                    >
                      <img
                        src={tab.imageUrl}
                        alt={tab.label}
                        referrerPolicy="no-referrer"
                        className="h-12 w-10 rounded object-cover border border-white/15"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setMediaTarget({
                            onSelect: (url) =>
                              updateBlock(block.id, (b) => {
                                if (b.type !== 'infobox') return b;
                                return {
                                  ...b,
                                  tabs: b.tabs.map((t, i) =>
                                    i === tIdx ? { ...t, imageUrl: url } : t
                                  ),
                                };
                              }),
                          })
                        }
                        className="rounded border border-white/15 bg-[#0A0908] px-2 py-1 text-[11px] font-medium text-[#5CD62E] cursor-pointer"
                      >
                        Bild wählen
                      </button>
                      <input
                        type="text"
                        value={tab.label}
                        onChange={(e) =>
                          updateBlock(block.id, (b) => {
                            if (b.type !== 'infobox') return b;
                            return {
                              ...b,
                              tabs: b.tabs.map((t, i) =>
                                i === tIdx ? { ...t, label: e.target.value } : t
                              ),
                            };
                          })
                        }
                        placeholder="Tab-Name (z. B. Haupt, URA)"
                        className="w-32 rounded border border-white/15 bg-[#0A0908] px-2 py-1 text-xs font-medium text-[#F2EDE8]"
                      />
                      <input
                        type="text"
                        value={tab.caption || ''}
                        onChange={(e) =>
                          updateBlock(block.id, (b) => {
                            if (b.type !== 'infobox') return b;
                            return {
                              ...b,
                              tabs: b.tabs.map((t, i) =>
                                i === tIdx ? { ...t, caption: e.target.value } : t
                              ),
                            };
                          })
                        }
                        placeholder="Bildunterschrift"
                        className="flex-1 min-w-[140px] rounded border border-white/15 bg-[#0A0908] px-2 py-1 text-xs text-[#F2EDE8]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateBlock(block.id, (b) =>
                            b.type === 'infobox'
                              ? { ...b, tabs: b.tabs.filter((_, i) => i !== tIdx) }
                              : b
                          )
                        }
                        className="p-1 text-[#F0715E] cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Fields Editor */}
                <div className="space-y-2">
                  <span className="block text-xs font-semibold text-[#F2EDE8]/80">
                    Steckbrief-Zeilen
                  </span>
                  {block.fields.map((field, fIdx) => (
                    <div key={field.id} className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={field.key}
                        onChange={(e) =>
                          updateBlock(block.id, (b) => {
                            if (b.type !== 'infobox') return b;
                            return {
                              ...b,
                              fields: b.fields.map((f, i) =>
                                i === fIdx ? { ...f, key: e.target.value } : f
                              ),
                            };
                          })
                        }
                        placeholder="Eigenschaft"
                        className="w-36 rounded-lg border border-white/15 bg-[#0A0908] px-2.5 py-1.5 text-xs font-semibold text-[#F2EDE8]"
                      />
                      <input
                        type="text"
                        value={field.value}
                        onChange={(e) =>
                          updateBlock(block.id, (b) => {
                            if (b.type !== 'infobox') return b;
                            return {
                              ...b,
                              fields: b.fields.map((f, i) =>
                                i === fIdx ? { ...f, value: e.target.value } : f
                              ),
                            };
                          })
                        }
                        placeholder="Wert (unterstützt [[Seitenlinks]])"
                        className="flex-1 min-w-[180px] rounded-lg border border-white/15 bg-[#0A0908] px-2.5 py-1.5 text-xs text-[#F2EDE8]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateBlock(block.id, (b) =>
                            b.type === 'infobox'
                              ? {
                                  ...b,
                                  fields: b.fields.filter((_, i) => i !== fIdx),
                                }
                              : b
                          )
                        }
                        className="p-1 text-[#F0715E] cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      updateBlock(block.id, (b) =>
                        b.type === 'infobox'
                          ? {
                              ...b,
                              fields: [
                                ...b.fields,
                                { id: uid('f'), key: 'Neues Feld', value: '' },
                              ],
                            }
                          : b
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#0A0908] px-3 py-1 text-xs font-medium text-[#F2EDE8] cursor-pointer"
                  >
                    <Plus className="h-3 w-3" /> Zeile hinzufügen
                  </button>
                </div>
              </div>
            )}

            {block.type === 'spoiler' && (
              <div className="space-y-2.5 rounded-xl border border-[#C4170A]/40 bg-[#C4170A]/10 p-3">
                <p className="text-xs font-semibold text-[#F0715E]">
                  Alles unterhalb dieses Trenners wird im öffentlichen Lesemodus automatisch hinter einem Spoiler-Gate verborgen.
                </p>
                <input
                  type="text"
                  value={block.title}
                  onChange={(e) =>
                    updateBlock(block.id, (b) =>
                      b.type === 'spoiler' ? { ...b, title: e.target.value } : b
                    )
                  }
                  placeholder="Titel der Spoilerwarnung"
                  className={inputClass}
                />
                <input
                  type="text"
                  value={block.warningText}
                  onChange={(e) =>
                    updateBlock(block.id, (b) =>
                      b.type === 'spoiler' ? { ...b, warningText: e.target.value } : b
                    )
                  }
                  placeholder="Hinweistext für Leser"
                  className={inputClass}
                />
              </div>
            )}

            {block.type === 'hotspot_map' && (
              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={block.mapId}
                  onChange={(e) =>
                    updateBlock(block.id, (b) =>
                      b.type === 'hotspot_map' ? { ...b, mapId: e.target.value } : b
                    )
                  }
                  className="rounded-lg border border-white/15 bg-[#0A0908] px-3 py-2 text-xs font-medium text-[#F2EDE8]"
                >
                  {hotspotMaps.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title}
                    </option>
                  ))}
                </select>
                <span className="text-xs text-[#F2EDE8]/60">
                  Pins können direkt in der Kartenansicht platziert werden.
                </span>
              </div>
            )}
          </div>
        ))}

        {/* Add Block Palette */}
        <div className="rounded-2xl border border-dashed border-white/20 bg-[#131110]/70 p-5">
          <p className="mb-3 text-xs font-semibold text-[#F2EDE8]/65">
            Neuen Baustein ohne HTML hinzufügen
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => addBlock('heading')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0A0908] px-3 py-2 text-xs font-medium text-[#F2EDE8] hover:border-[#C4170A] cursor-pointer"
            >
              <Heading2 className="h-3.5 w-3.5" /> Überschrift
            </button>
            <button
              type="button"
              onClick={() => addBlock('paragraph')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0A0908] px-3 py-2 text-xs font-medium text-[#F2EDE8] hover:border-[#C4170A] cursor-pointer"
            >
              <Type className="h-3.5 w-3.5" /> Absatz
            </button>
            <button
              type="button"
              onClick={() => addBlock('quote')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0A0908] px-3 py-2 text-xs font-medium text-[#F2EDE8] hover:border-[#C4170A] cursor-pointer"
            >
              <Quote className="h-3.5 w-3.5" /> Zitat
            </button>
            <button
              type="button"
              onClick={() => addBlock('list')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0A0908] px-3 py-2 text-xs font-medium text-[#F2EDE8] hover:border-[#C4170A] cursor-pointer"
            >
              <List className="h-3.5 w-3.5" /> Liste
            </button>
            <button
              type="button"
              onClick={() => addBlock('image')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0A0908] px-3 py-2 text-xs font-medium text-[#F2EDE8] hover:border-[#C4170A] cursor-pointer"
            >
              <ImageIcon className="h-3.5 w-3.5" /> Bild
            </button>
            <button
              type="button"
              onClick={() => addBlock('gallery')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0A0908] px-3 py-2 text-xs font-medium text-[#F2EDE8] hover:border-[#C4170A] cursor-pointer"
            >
              <Images className="h-3.5 w-3.5" /> Galerie / Slideshow
            </button>
            {templates.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => addBlock('infobox', tpl)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#4AB91E]/40 bg-[#4AB91E]/10 px-3 py-2 text-xs font-semibold text-[#5CD62E] hover:bg-[#4AB91E]/20 cursor-pointer"
              >
                <PanelRight className="h-3.5 w-3.5" /> {tpl.name}
              </button>
            ))}
            <button
              type="button"
              onClick={() => addBlock('spoiler')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#C4170A]/45 bg-[#C4170A]/15 px-3 py-2 text-xs font-semibold text-[#F0715E] hover:bg-[#C4170A]/25 cursor-pointer"
            >
              <ShieldAlert className="h-3.5 w-3.5" /> Spoiler-Trenner
            </button>
            <button
              type="button"
              onClick={() => addBlock('hotspot_map')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0A0908] px-3 py-2 text-xs font-medium text-[#F2EDE8] hover:border-[#C4170A] cursor-pointer"
            >
              <MapPin className="h-3.5 w-3.5" /> Hotspot-Karte
            </button>
          </div>
        </div>
      </section>

      {!isNew && onDelete && (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#131110] px-5 py-4">
          <span className="text-xs text-[#F2EDE8]/60">
            Seite dauerhaft aus dem Archiv entfernen
          </span>
          {confirmDelete ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="rounded-full border border-white/15 bg-[#0A0908] px-3.5 py-1.5 text-xs font-medium cursor-pointer"
              >
                Abbrechen
              </button>
              <button
                type="button"
                onClick={() => onDelete(draft.slug)}
                className="rounded-full bg-[#C4170A] px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                Endgültig löschen
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F0715E] hover:underline cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" /> Seite löschen
            </button>
          )}
        </section>
      )}

      {/* Wiki-Link Quick Picker */}
      {linkPickerTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#050403]/80 p-4 backdrop-blur-sm"
        >
          <div className="aap-top-accent w-full max-w-md overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-b from-[#17140F] to-[#0F0C0A] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display italic text-xl font-semibold text-[#F2EDE8]">
                Wiki-Seite verlinken
              </h3>
              <button
                type="button"
                onClick={() => setLinkPickerTarget(null)}
                className="text-[#F2EDE8]/60 hover:text-[#F2EDE8] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              type="text"
              autoFocus
              value={linkSearch}
              onChange={(e) => setLinkSearch(e.target.value)}
              placeholder="Artikel suchen oder neuen Namen eingeben…"
              className={inputClass}
            />
            <div className="max-h-56 divide-y divide-white/10 overflow-y-auto rounded-xl border border-white/10 bg-[#0A0908]">
              {allPages
                .filter((p) =>
                  p.title.toLowerCase().includes(linkSearch.toLowerCase())
                )
                .map((p) => (
                  <button
                    key={p.slug}
                    type="button"
                    onClick={() => {
                      linkPickerTarget.onInsert(`[[${p.title}]]`);
                      setLinkPickerTarget(null);
                      setLinkSearch('');
                    }}
                    className="flex w-full items-center justify-between px-3 py-2.5 text-left text-xs hover:bg-white/[0.04] cursor-pointer"
                  >
                    <span className="font-semibold text-[#F2EDE8]">{p.title}</span>
                    <span className="text-[#F2EDE8]/50">{p.pageType}</span>
                  </button>
                ))}
              {linkSearch.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    linkPickerTarget.onInsert(`[[${linkSearch.trim()}]]`);
                    setLinkPickerTarget(null);
                    setLinkSearch('');
                  }}
                  className="w-full px-3 py-2.5 text-left text-xs font-semibold text-[#5CD62E] hover:bg-white/[0.04] cursor-pointer"
                >
                  + Als neuen Link einfügen: „{linkSearch.trim()}“
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Wikitext Importer */}
      {importOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#050403]/85 p-4 backdrop-blur-sm"
        >
          <div className="aap-top-accent flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-b from-[#17140F] to-[#0F0C0A] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display italic text-2xl font-semibold text-[#F2EDE8]">
                  Fandom-Wikitext automatisch importieren
                </h3>
                <p className="text-xs text-[#F2EDE8]/60">
                  Erkennt Infoboxen, Tabber-Bilder, == Überschriften ==, Spoilerwarnungen, Galerien, Listen und [[Kategorien]].
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="text-[#F2EDE8]/60 hover:text-[#F2EDE8] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <textarea
              rows={12}
              value={rawWikitext}
              onChange={(e) => setRawWikitext(e.target.value)}
              placeholder="Füge hier deinen bestehenden Fandom-Quelltext ein…"
              className="w-full flex-1 rounded-xl border border-white/15 bg-[#0A0908] p-3 font-mono text-xs text-[#F2EDE8] focus:border-[#C4170A] focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="rounded-full border border-white/15 bg-[#0A0908] px-4 py-2 text-xs font-medium text-[#F2EDE8] cursor-pointer"
              >
                Abbrechen
              </button>
              <button
                type="button"
                onClick={handleImportWikitext}
                className="aap-gradient-bg rounded-full px-5 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                In Blöcke umwandeln
              </button>
            </div>
          </div>
        </div>
      )}

      <MediaPickerModal
        open={Boolean(mediaTarget)}
        onClose={() => setMediaTarget(null)}
        onSelect={(url) => mediaTarget?.onSelect(url)}
      />
    </form>
  );
}
