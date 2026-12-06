'use client';

import React, { useEffect, useState } from 'react';
import {
  GalleryItem,
  HotspotMap,
  InfoboxField,
  InfoboxTab,
  InfoboxTemplate,
  WikiBlock,
  WikiCategory,
  WikiPage,
  WikiPageBackground,
  WikiPageType,
} from '@/types/wiki';
import { slugifyTitle } from '@/lib/slug';
import { withBasePath } from '@/lib/assets';
import { useWikiAuth } from '@/lib/auth-context';
import { MediaPickerModal } from './MediaPickerModal';
import { WikitextImportModal } from './WikitextImportModal';
import { ImportedWikitextResult } from '@/lib/wikitext-importer';
import {
  ArrowDown,
  ArrowUp,
  Bold,
  Check,
  Copy,
  Eye,
  FileCode2,
  Heading2,
  Image as ImageIcon,
  Images,
  Italic,
  LayoutList,
  Link as LinkIcon,
  List,
  MapPin,
  Palette,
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
  isNewPage: boolean;
  allPages: WikiPage[];
  categories: WikiCategory[];
  templates: InfoboxTemplate[];
  hotspotMaps: HotspotMap[];
  canDelete?: boolean;
  onSave: (page: WikiPage, revisionNote: string) => void;
  onDelete?: (slug: string) => void;
  onCancel: () => void;
  onPreviewBackground?: (bg?: WikiPageBackground) => void;
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

const GRADIENT_PRESETS: {
  name: string;
  color: string;
  secondaryColor: string;
}[] = [
  { name: 'Blutrot & Smaragd', color: '#2A0B0A', secondaryColor: '#0E2411' },
  { name: 'Bad Vöslau Tiefe', color: '#0C1814', secondaryColor: '#24140B' },
  { name: 'GP Tower Bernstein', color: '#2B1609', secondaryColor: '#1E0B0B' },
  { name: 'Voidmirror Obsidianschatten', color: '#1B0D18', secondaryColor: '#0C1B1A' },
];

type MediaTarget =
  | { kind: 'page_background' }
  | { kind: 'featured_image' }
  | { kind: 'image_block'; blockId: string }
  | { kind: 'infobox_tab'; blockId: string; tabId: string }
  | { kind: 'gallery_item'; blockId: string; itemId: string }
  | null;

export function BlockEditor({
  initialPage,
  isNewPage,
  allPages,
  categories,
  templates,
  hotspotMaps,
  canDelete = false,
  onSave,
  onDelete,
  onCancel,
  onPreviewBackground,
}: BlockEditorProps) {
  const { user } = useWikiAuth();

  const [title, setTitle] = useState(initialPage.title);
  const [subtitle, setSubtitle] = useState(initialPage.subtitle);
  const [summary, setSummary] = useState(initialPage.summary);
  const [pageType, setPageType] = useState<WikiPageType>(initialPage.pageType);
  const [status, setStatus] = useState<'published' | 'draft'>(initialPage.status);
  const [selectedCategories, setSelectedCategories] = useState<string[]>(
    initialPage.categories
  );
  const [customCategoryInput, setCustomCategoryInput] = useState('');
  const [featuredImage, setFeaturedImage] = useState(initialPage.featuredImage || '');
  const [background, setBackground] = useState<WikiPageBackground>(
    initialPage.background || { mode: 'default' }
  );
  const [blocks, setBlocks] = useState<WikiBlock[]>(() =>
    structuredClone(initialPage.blocks)
  );
  const [revisionNote, setRevisionNote] = useState(
    isNewPage ? 'Erstellung der Seite' : 'Überarbeitung der Inhalte'
  );
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const [mediaTarget, setMediaTarget] = useState<MediaTarget>(null);
  const [wikitextModalOpen, setWikitextModalOpen] = useState(false);
  const [linkHelperBlockId, setLinkHelperBlockId] = useState<string | null>(null);

  useEffect(() => {
    if (onPreviewBackground) {
      onPreviewBackground(background);
    }
    return () => {
      if (onPreviewBackground) {
        onPreviewBackground(undefined);
      }
    };
  }, [background, onPreviewBackground]);

  const toggleCategory = (catName: string) => {
    setSelectedCategories((prev) =>
      prev.includes(catName)
        ? prev.filter((c) => c !== catName)
        : [...prev, catName]
    );
  };

  const addCustomCategory = () => {
    const clean = customCategoryInput.trim();
    if (!clean) return;
    if (!selectedCategories.includes(clean)) {
      setSelectedCategories((prev) => [...prev, clean]);
    }
    setCustomCategoryInput('');
  };

  // Block operations
  const moveBlock = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= blocks.length) return;
    setBlocks((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(nextIdx, 0, item);
      return copy;
    });
  };

  const duplicateBlock = (index: number) => {
    setBlocks((prev) => {
      const original = structuredClone(prev[index]);
      original.id = uid(original.type);
      const copy = [...prev];
      copy.splice(index + 1, 0, original);
      return copy;
    });
  };

  const removeBlock = (id: string) => {
    setBlocks((prev) => prev.filter((b) => b.id !== id));
  };

  const updateBlock = (id: string, updater: (b: WikiBlock) => WikiBlock) => {
    setBlocks((prev) => prev.map((b) => (b.id === id ? updater(b) : b)));
  };

  const addBlock = (type: WikiBlock['type']) => {
    let created: WikiBlock;
    switch (type) {
      case 'heading':
        created = { id: uid('h'), type: 'heading', level: 2, text: 'Neuer Abschnitt' };
        break;
      case 'paragraph':
        created = { id: uid('p'), type: 'paragraph', text: '' };
        break;
      case 'quote':
        created = { id: uid('quote'), type: 'quote', text: '', attribution: '' };
        break;
      case 'list':
        created = { id: uid('list'), type: 'list', ordered: false, items: ['Erster Punkt'] };
        break;
      case 'image':
        created = {
          id: uid('img'),
          type: 'image',
          url: '/temp/temp-aap-hero.svg',
          alt: title || 'Archiv-Abbildung',
          caption: 'TEMP-ARTWORK',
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
              id: uid('item'),
              url: '/temp/temp-aap-hero.svg',
              label: 'Eintrag 1',
            },
          ],
        };
        break;
      case 'infobox': {
        const matchingTpl =
          templates.find((t) => t.pageType === pageType) || templates[0];
        created = {
          id: uid('box'),
          type: 'infobox',
          templateName: matchingTpl?.name || 'Infobox Charakter',
          title: title || 'Infobox',
          tabs: [
            {
              id: uid('tab'),
              label: 'Standard',
              imageUrl: '/temp/temp-rodriguez-haupt.svg',
              caption: 'Hauptansicht (TEMP)',
            },
          ],
          fields: (matchingTpl?.defaultFields || ['Zugehörigkeit', 'Status']).map(
            (key) => ({
              id: uid('fld'),
              key,
              value: '',
            })
          ),
        };
        break;
      }
      case 'spoiler':
        created = {
          id: uid('spoiler'),
          type: 'spoiler',
          title: 'Spoilerwarnung — Weiterführende Lore aufdecken',
          warningText:
            'Der folgende Abschnitt enthält tiefgehende Enthüllungen zu Handlung und geheimen Hintergründen.',
        };
        break;
      case 'hotspot_map':
        created = {
          id: uid('map'),
          type: 'hotspot_map',
          mapId: hotspotMaps[0]?.id || 'bad-voslau-map',
          title: hotspotMaps[0]?.title || 'Interaktive Schauplatz-Karte',
        };
        break;
    }
    setBlocks((prev) => [...prev, created]);
  };

  const appendInlineToken = (blockId: string, token: string) => {
    updateBlock(blockId, (b) => {
      if (b.type === 'paragraph' || b.type === 'quote') {
        const spacer = b.text && !b.text.endsWith(' ') && !b.text.endsWith('\n') ? ' ' : '';
        return { ...b, text: `${b.text}${spacer}${token}` };
      }
      return b;
    });
  };

  const handleMediaSelect = (asset: { url: string; title: string; caption?: string }) => {
    if (!mediaTarget) return;
    if (mediaTarget.kind === 'page_background') {
      setBackground((prev) => ({
        ...prev,
        mode: 'image',
        imageUrl: asset.url,
        overlayOpacity: prev.overlayOpacity ?? 0.68,
      }));
    } else if (mediaTarget.kind === 'featured_image') {
      setFeaturedImage(asset.url);
    } else if (mediaTarget.kind === 'image_block') {
      updateBlock(mediaTarget.blockId, (b) =>
        b.type === 'image'
          ? { ...b, url: asset.url, alt: asset.title, caption: asset.caption || asset.title }
          : b
      );
    } else if (mediaTarget.kind === 'infobox_tab') {
      updateBlock(mediaTarget.blockId, (b) =>
        b.type === 'infobox'
          ? {
              ...b,
              tabs: b.tabs.map((t) =>
                t.id === mediaTarget.tabId
                  ? { ...t, imageUrl: asset.url, caption: asset.caption || t.caption }
                  : t
              ),
            }
          : b
      );
    } else if (mediaTarget.kind === 'gallery_item') {
      updateBlock(mediaTarget.blockId, (b) =>
        b.type === 'gallery'
          ? {
              ...b,
              items: b.items.map((it) =>
                it.id === mediaTarget.itemId ? { ...it, url: asset.url } : it
              ),
            }
          : b
      );
    }
    setMediaTarget(null);
  };

  const handleWikitextImport = (
    result: ImportedWikitextResult,
    mode: 'replace' | 'append'
  ) => {
    if (result.title && (!title.trim() || isNewPage)) {
      setTitle(result.title);
    }
    if (result.pageType && isNewPage) {
      setPageType(result.pageType);
    }
    if (result.categories.length > 0) {
      setSelectedCategories((prev) =>
        Array.from(new Set([...prev, ...result.categories]))
      );
    }
    if (mode === 'replace') {
      setBlocks(result.blocks);
    } else {
      setBlocks((prev) => [...prev, ...result.blocks]);
    }
  };

  const handleSave = () => {
    setValidationError(null);
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setValidationError('Bitte gib der Seite einen Titel.');
      return;
    }
    const slug = isNewPage ? slugifyTitle(cleanTitle) : initialPage.slug;
    if (!slug) {
      setValidationError('Der Titel muss mindestens einen Buchstaben oder eine Zahl enthalten.');
      return;
    }

    const authorLabel = user?.displayName ? `${user.displayName}: ` : '';
    const finalNote = `${authorLabel}${revisionNote.trim() || 'Bearbeitung gespeichert'}`;

    const snapshot = !isNewPage
      ? [
          {
            id: uid('rev'),
            createdAt: new Date().toISOString(),
            note: finalNote,
            title: initialPage.title,
            subtitle: initialPage.subtitle,
            summary: initialPage.summary,
            categories: initialPage.categories,
            background: initialPage.background,
            blocks: structuredClone(initialPage.blocks),
          },
          ...initialPage.revisions.slice(0, 14),
        ]
      : [
          {
            id: uid('rev'),
            createdAt: new Date().toISOString(),
            note: finalNote,
            title: cleanTitle,
            subtitle: subtitle.trim(),
            summary: summary.trim(),
            categories: selectedCategories,
            background,
            blocks: structuredClone(blocks),
          },
        ];

    const updatedPage: WikiPage = {
      ...initialPage,
      id: initialPage.id || uid('page'),
      slug,
      title: cleanTitle,
      subtitle: subtitle.trim(),
      summary: summary.trim(),
      pageType,
      status,
      categories: selectedCategories,
      featuredImage: featuredImage.trim() || undefined,
      background,
      blocks,
      updatedAt: new Date().toISOString(),
      revisions: snapshot,
    };

    onSave(updatedPage, finalNote);
  };

  return (
    <div className="space-y-6 pb-20">
      {/* Sticky Top Editor Action Bar */}
      <div className="sticky top-[62px] z-30 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/15 bg-[#131110]/95 px-5 py-3.5 backdrop-blur-md shadow-xl">
        <div className="flex items-center gap-3 min-w-0">
          <span className="aap-gradient-bg flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white">
            <Type className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-[10px] font-semibold tracking-[0.2em] uppercase text-[#4AB91E]">
              {isNewPage ? 'Neue Wiki-Seite erstellen' : 'Visueller Block-Editor'}
            </p>
            <h2 className="truncate font-display italic text-xl font-semibold text-[#F2EDE8]">
              {title.trim() || 'Unbenannte Seite'}
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setWikitextModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#0A0908] px-3.5 py-2 text-xs font-medium text-[#5CD62E] hover:border-[#4AB91E] whitespace-nowrap cursor-pointer"
          >
            <FileCode2 className="h-3.5 w-3.5" />
            <span>Wikitext importieren</span>
          </button>

          {!isNewPage && canDelete && onDelete && (
            confirmDelete ? (
              <div className="flex items-center gap-1.5 rounded-full border border-[#C4170A] bg-[#C4170A]/20 px-3 py-1">
                <span className="text-[11px] font-semibold text-[#F0715E]">Wirklich löschen?</span>
                <button
                  type="button"
                  onClick={() => onDelete(initialPage.slug)}
                  className="rounded-full bg-[#C4170A] px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                >
                  Ja
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-full px-2 py-1 text-[11px] text-[#F2EDE8]/70 hover:text-white cursor-pointer"
                >
                  Nein
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                title="Seite löschen"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#C4170A]/40 bg-[#0A0908] px-3.5 py-2 text-xs font-medium text-[#F0715E] hover:bg-[#C4170A]/20 whitespace-nowrap cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Löschen</span>
              </button>
            )
          )}

          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#0A0908] px-4 py-2 text-xs font-medium text-[#F2EDE8]/80 hover:text-[#F2EDE8] whitespace-nowrap cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
            <span>Abbrechen</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            className="aap-gradient-bg inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold text-white shadow-lg transition-transform hover:-translate-y-0.5 whitespace-nowrap cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Änderungen speichern</span>
          </button>
        </div>
      </div>

      {validationError && (
        <div className="rounded-xl border border-[#C4170A]/60 bg-[#C4170A]/15 px-4 py-3 text-xs font-medium text-[#F0715E]">
          {validationError}
        </div>
      )}

      {/* 1. Core Page Metadata & Categories */}
      <section className="aap-top-accent rounded-2xl border border-white/12 bg-[#131110]/94 p-6 backdrop-blur-md">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#F2EDE8]/80">
                  Seitentitel *
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="z. B. Kommandant Nix"
                  className="w-full rounded-xl border border-white/15 bg-[#0A0908] px-3.5 py-2.5 text-sm font-medium text-[#F2EDE8] placeholder:text-[#F2EDE8]/35 focus:border-[#4AB91E] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#F2EDE8]/80">
                  Seitentyp &amp; Sichtbarkeit
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={pageType}
                    onChange={(e) => setPageType(e.target.value as WikiPageType)}
                    className="rounded-xl border border-white/15 bg-[#0A0908] px-3 py-2.5 text-xs text-[#F2EDE8] focus:border-[#4AB91E] focus:outline-none"
                  >
                    <option value="character">Charakter</option>
                    <option value="location">Schauplatz</option>
                    <option value="work">Werk (Film/Buch/Spiel)</option>
                    <option value="system">System / Magie</option>
                    <option value="hub">Portal</option>
                  </select>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as 'published' | 'draft')}
                    className="rounded-xl border border-white/15 bg-[#0A0908] px-3 py-2.5 text-xs text-[#F2EDE8] focus:border-[#4AB91E] focus:outline-none"
                  >
                    <option value="published">Öffentlich</option>
                    <option value="draft">Entwurf (Mitglieder)</option>
                  </select>
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#F2EDE8]/80">
                Untertitel / Tagline
              </label>
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="z. B. Die linke Hand Andersons & Der Beobachter des AAP-Universums"
                className="w-full rounded-xl border border-white/15 bg-[#0A0908] px-3.5 py-2 text-xs text-[#F2EDE8] placeholder:text-[#F2EDE8]/35 focus:border-[#4AB91E] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#F2EDE8]/80">
                Kurzbeschreibung (für Suche, Karten &amp; Übersicht)
              </label>
              <textarea
                rows={2}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Prägnante Zusammenfassung in 1–2 Sätzen…"
                className="w-full rounded-xl border border-white/15 bg-[#0A0908] px-3.5 py-2 text-xs leading-relaxed text-[#F2EDE8] placeholder:text-[#F2EDE8]/35 focus:border-[#4AB91E] focus:outline-none"
              />
            </div>
          </div>

          {/* Right column: Categories & Featured Image & Edit Note */}
          <div className="space-y-4 border-t border-white/10 pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#F2EDE8]/80">
                Kategorien
              </label>
              <div className="flex flex-wrap gap-1.5">
                {categories.map((cat) => {
                  const active = selectedCategories.includes(cat.name);
                  return (
                    <button
                      key={cat.slug}
                      type="button"
                      onClick={() => toggleCategory(cat.name)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'border-[#4AB91E] bg-[#4AB91E]/20 text-[#5CD62E]'
                          : 'border-white/10 bg-[#0A0908] text-[#F2EDE8]/60 hover:text-[#F2EDE8]'
                      }`}
                    >
                      {active && <Check className="h-3 w-3" />}
                      <span>{cat.name}</span>
                    </button>
                  );
                })}
                {selectedCategories
                  .filter((c) => !categories.some((known) => known.name === c))
                  .map((custom) => (
                    <button
                      key={custom}
                      type="button"
                      onClick={() => toggleCategory(custom)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#4AB91E] bg-[#4AB91E]/20 px-2.5 py-1 text-xs font-medium text-[#5CD62E] cursor-pointer"
                    >
                      <Check className="h-3 w-3" />
                      <span>{custom}</span>
                    </button>
                  ))}
              </div>
              <div className="mt-2 flex gap-1.5">
                <input
                  type="text"
                  value={customCategoryInput}
                  onChange={(e) => setCustomCategoryInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addCustomCategory();
                    }
                  }}
                  placeholder="Weitere Kategorie…"
                  className="min-w-0 flex-1 rounded-lg border border-white/15 bg-[#0A0908] px-2.5 py-1 text-xs text-[#F2EDE8] placeholder:text-[#F2EDE8]/35 focus:border-[#4AB91E] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={addCustomCategory}
                  className="rounded-lg border border-white/15 bg-[#0A0908] px-2.5 py-1 text-xs font-medium text-[#5CD62E] hover:border-[#4AB91E] cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#F2EDE8]/80">
                Vorschaubild (für 3D-Galerie / Karten)
              </label>
              <div className="flex items-center gap-2.5">
                <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-white/15 bg-[#0A0908]">
                  {featuredImage ? (
                    <img
                      src={withBasePath(featuredImage)}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[#F2EDE8]/30">
                      <ImageIcon className="h-4 w-4" />
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setMediaTarget({ kind: 'featured_image' })}
                  className="flex-1 rounded-xl border border-white/15 bg-[#0A0908] px-3 py-2 text-left text-xs font-medium text-[#F2EDE8]/80 hover:border-[#4AB91E] hover:text-[#5CD62E] cursor-pointer"
                >
                  Aus Mediathek wählen…
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#F2EDE8]/80">
                Änderungskommentar (Verlauf)
              </label>
              <input
                type="text"
                value={revisionNote}
                onChange={(e) => setRevisionNote(e.target.value)}
                placeholder="Was wurde geändert?"
                className="w-full rounded-xl border border-white/15 bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8] focus:border-[#4AB91E] focus:outline-none"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Custom Page Background Studio */}
      <section className="aap-top-accent rounded-2xl border border-white/12 bg-[#131110]/94 p-6 backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div className="flex items-center gap-2.5">
            <Palette className="h-4 w-4 text-[#4AB91E]" />
            <div>
              <h3 className="font-display italic text-xl font-semibold text-[#F2EDE8]">
                Custom Page Background
              </h3>
              <p className="text-xs text-[#F2EDE8]/55">
                Lege fest, welche Atmosphäre hinter diesem Artikel erscheint (Live-Vorschau aktiv).
              </p>
            </div>
          </div>

          <div className="flex items-center rounded-xl border border-white/10 bg-[#0A0908] p-1 text-xs">
            {(
              [
                ['default', 'Standard'],
                ['gradient', 'Farbverlauf'],
                ['image', 'Hintergrundbild'],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() =>
                  setBackground((prev) => ({
                    ...prev,
                    mode,
                    color: prev.color || '#2A0B0A',
                    secondaryColor: prev.secondaryColor || '#0E2411',
                    imageUrl: prev.imageUrl || '/temp/temp-aap-hero.svg',
                    overlayOpacity: prev.overlayOpacity ?? 0.68,
                  }))
                }
                className={`rounded-lg px-3 py-1.5 font-medium whitespace-nowrap cursor-pointer ${
                  background.mode === mode
                    ? 'aap-gradient-bg text-white'
                    : 'text-[#F2EDE8]/65 hover:text-[#F2EDE8]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {background.mode === 'gradient' && (
          <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              <p className="mb-2 text-xs font-semibold text-[#F2EDE8]/70">AAP-Vorgaben</p>
              <div className="flex flex-wrap gap-2">
                {GRADIENT_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() =>
                      setBackground((prev) => ({
                        ...prev,
                        mode: 'gradient',
                        color: preset.color,
                        secondaryColor: preset.secondaryColor,
                      }))
                    }
                    className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#0A0908] px-3 py-1.5 text-xs text-[#F2EDE8]/85 hover:border-[#4AB91E] cursor-pointer"
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-white/25"
                      style={{
                        background: `linear-gradient(135deg, ${preset.color}, ${preset.secondaryColor})`,
                      }}
                    />
                    <span>{preset.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-xs text-[#F2EDE8]/80">
                <span>Primärfarbe</span>
                <input
                  type="color"
                  value={background.color || '#2A0B0A'}
                  onChange={(e) =>
                    setBackground((prev) => ({ ...prev, color: e.target.value }))
                  }
                  className="h-8 w-12 cursor-pointer rounded border border-white/20 bg-transparent"
                />
              </label>
              <label className="flex items-center gap-2 text-xs text-[#F2EDE8]/80">
                <span>Akzentfarbe</span>
                <input
                  type="color"
                  value={background.secondaryColor || '#0E2411'}
                  onChange={(e) =>
                    setBackground((prev) => ({ ...prev, secondaryColor: e.target.value }))
                  }
                  className="h-8 w-12 cursor-pointer rounded border border-white/20 bg-transparent"
                />
              </label>
            </div>
          </div>
        )}

        {background.mode === 'image' && (
          <div className="mt-4 flex flex-wrap items-center gap-5">
            <div className="flex items-center gap-3">
              <div className="h-14 w-24 overflow-hidden rounded-lg border border-white/15 bg-[#0A0908]">
                {background.imageUrl && (
                  <img
                    src={withBasePath(background.imageUrl)}
                    alt="Hintergrund"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                )}
              </div>
              <button
                type="button"
                onClick={() => setMediaTarget({ kind: 'page_background' })}
                className="rounded-xl border border-white/15 bg-[#0A0908] px-4 py-2 text-xs font-medium text-[#5CD62E] hover:border-[#4AB91E] cursor-pointer"
              >
                Bild wechseln…
              </button>
            </div>

            <label className="flex items-center gap-2.5 text-xs text-[#F2EDE8]/80">
              <span>Abdunklung ({Math.round((background.overlayOpacity ?? 0.68) * 100)}%)</span>
              <input
                type="range"
                min="0.3"
                max="0.92"
                step="0.04"
                value={background.overlayOpacity ?? 0.68}
                onChange={(e) =>
                  setBackground((prev) => ({
                    ...prev,
                    overlayOpacity: parseFloat(e.target.value),
                  }))
                }
                className="accent-[#4AB91E]"
              />
            </label>

            <label className="flex items-center gap-2 text-xs text-[#F2EDE8]/80 cursor-pointer">
              <input
                type="checkbox"
                checked={!!background.blur}
                onChange={(e) =>
                  setBackground((prev) => ({ ...prev, blur: e.target.checked }))
                }
                className="accent-[#4AB91E]"
              />
              <span>Leichte Unschärfe</span>
            </label>
          </div>
        )}
      </section>

      {/* 3. Visual Content Blocks */}
      <section className="space-y-4">
        <div className="flex items-center justify-between px-1">
          <h3 className="font-display italic text-2xl font-semibold text-[#F2EDE8]">
            Inhaltsblöcke ({blocks.length})
          </h3>
          <span className="text-xs text-[#F2EDE8]/55">
            Kein HTML erforderlich — Blöcke einfach kombinieren und sortieren
          </span>
        </div>

        {blocks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/20 bg-[#131110]/60 p-10 text-center text-sm text-[#F2EDE8]/60">
            Noch keine Blöcke vorhanden. Füge unten einen Abschnitt, eine Infobox oder importierten Wikitext hinzu.
          </div>
        ) : (
          blocks.map((block, index) => (
            <div
              key={block.id}
              className="aap-top-accent overflow-hidden rounded-2xl border border-white/12 bg-[#131110]/94 p-5 backdrop-blur-md"
            >
              {/* Block Toolbar */}
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#5CD62E] tabular-nums">
                  {index + 1}.{' '}
                  {block.type === 'heading'
                    ? 'Überschrift'
                    : block.type === 'paragraph'
                    ? 'Textabsatz'
                    : block.type === 'quote'
                    ? 'Zitat'
                    : block.type === 'list'
                    ? 'Liste'
                    : block.type === 'image'
                    ? 'Bild'
                    : block.type === 'gallery'
                    ? 'Galerie'
                    : block.type === 'infobox'
                    ? 'Infobox & Tabber'
                    : block.type === 'spoiler'
                    ? 'Spoiler-Gate'
                    : 'Interaktive Weltkarte'}
                </span>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => moveBlock(index, -1)}
                    title="Nach oben"
                    className="rounded-lg border border-white/10 bg-[#0A0908] p-1.5 text-[#F2EDE8]/70 hover:text-white disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={index === blocks.length - 1}
                    onClick={() => moveBlock(index, 1)}
                    title="Nach unten"
                    className="rounded-lg border border-white/10 bg-[#0A0908] p-1.5 text-[#F2EDE8]/70 hover:text-white disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => duplicateBlock(index)}
                    title="Duplizieren"
                    className="rounded-lg border border-white/10 bg-[#0A0908] p-1.5 text-[#F2EDE8]/70 hover:text-[#5CD62E] cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeBlock(block.id)}
                    title="Block entfernen"
                    className="rounded-lg border border-white/10 bg-[#0A0908] p-1.5 text-[#F0715E] hover:bg-[#C4170A] hover:text-white cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Block-specific Editors */}
              {block.type === 'heading' && (
                <div className="flex flex-wrap items-center gap-3">
                  <select
                    value={block.level}
                    onChange={(e) =>
                      updateBlock(block.id, (b) =>
                        b.type === 'heading'
                          ? { ...b, level: Number(e.target.value) as 2 | 3 }
                          : b
                      )
                    }
                    className="rounded-xl border border-white/15 bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8]"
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
                    placeholder="Abschnitts-Titel…"
                    className="min-w-0 flex-1 rounded-xl border border-white/15 bg-[#0A0908] px-3.5 py-2 font-display italic text-lg text-[#F2EDE8] focus:border-[#4AB91E] focus:outline-none"
                  />
                </div>
              )}

              {(block.type === 'paragraph' || block.type === 'quote') && (
                <div className="space-y-2.5">
                  {/* No-HTML Formatting Toolbar */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => appendInlineToken(block.id, '**fetter Text**')}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#0A0908] px-2.5 py-1 text-[11px] font-medium text-[#F2EDE8]/80 hover:border-[#4AB91E] cursor-pointer"
                    >
                      <Bold className="h-3 w-3" /> Fett
                    </button>
                    <button
                      type="button"
                      onClick={() => appendInlineToken(block.id, '*kursiv*')}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#0A0908] px-2.5 py-1 text-[11px] font-medium text-[#F2EDE8]/80 hover:border-[#4AB91E] cursor-pointer"
                    >
                      <Italic className="h-3 w-3" /> Kursiv
                    </button>
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() =>
                          setLinkHelperBlockId((cur) =>
                            cur === block.id ? null : block.id
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#0A0908] px-2.5 py-1 text-[11px] font-medium text-[#5CD62E] hover:border-[#4AB91E] cursor-pointer"
                      >
                        <LinkIcon className="h-3 w-3" /> Wiki-Link einfügen
                      </button>
                      {linkHelperBlockId === block.id && (
                        <div className="absolute left-0 top-full z-40 mt-1 max-h-52 w-60 overflow-y-auto rounded-xl border border-white/15 bg-[#0A0908] py-1 shadow-2xl">
                          {allPages.map((p) => (
                            <button
                              key={p.slug}
                              type="button"
                              onClick={() => {
                                appendInlineToken(block.id, `[[${p.title}]]`);
                                setLinkHelperBlockId(null);
                              }}
                              className="block w-full truncate px-3 py-1.5 text-left text-xs text-[#F2EDE8] hover:bg-white/10 cursor-pointer"
                            >
                              {p.title}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <textarea
                    rows={block.type === 'quote' ? 3 : 4}
                    value={block.text}
                    onChange={(e) =>
                      updateBlock(block.id, (b) =>
                        b.type === 'paragraph' || b.type === 'quote'
                          ? { ...b, text: e.target.value }
                          : b
                      )
                    }
                    placeholder="Schreibe deinen Text… Verlinke Artikel einfach mit [[Artikelname]]."
                    className="w-full rounded-xl border border-white/15 bg-[#0A0908] p-3.5 text-xs leading-relaxed text-[#F2EDE8] placeholder:text-[#F2EDE8]/35 focus:border-[#4AB91E] focus:outline-none"
                  />

                  {block.type === 'quote' && (
                    <input
                      type="text"
                      value={block.attribution || ''}
                      onChange={(e) =>
                        updateBlock(block.id, (b) =>
                          b.type === 'quote' ? { ...b, attribution: e.target.value } : b
                        )
                      }
                      placeholder="Quelle / Sprecher (optional, z. B. Rodriguez Sanchez)"
                      className="w-full rounded-xl border border-white/15 bg-[#0A0908] px-3.5 py-2 text-xs text-[#F2EDE8] placeholder:text-[#F2EDE8]/35 focus:border-[#4AB91E] focus:outline-none"
                    />
                  )}
                </div>
              )}

              {block.type === 'list' && (
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        updateBlock(block.id, (b) =>
                          b.type === 'list' ? { ...b, ordered: !b.ordered } : b
                        )
                      }
                      className="rounded-lg border border-white/15 bg-[#0A0908] px-3 py-1.5 text-xs font-medium text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
                    >
                      Typ: {block.ordered ? 'Nummerierte Liste (1, 2, 3)' : 'Aufzählung (•)'}
                    </button>
                  </div>

                  <div className="space-y-2">
                    {block.items.map((item, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <span className="w-6 text-center text-xs text-[#F2EDE8]/50 tabular-nums">
                          {block.ordered ? `${i + 1}.` : '•'}
                        </span>
                        <input
                          type="text"
                          value={item}
                          onChange={(e) =>
                            updateBlock(block.id, (b) =>
                              b.type === 'list'
                                ? {
                                    ...b,
                                    items: b.items.map((it, idx) =>
                                      idx === i ? e.target.value : it
                                    ),
                                  }
                                : b
                            )
                          }
                          className="min-w-0 flex-1 rounded-lg border border-white/15 bg-[#0A0908] px-3 py-1.5 text-xs text-[#F2EDE8] focus:border-[#4AB91E] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateBlock(block.id, (b) =>
                              b.type === 'list'
                                ? { ...b, items: b.items.filter((_, idx) => idx !== i) }
                                : b
                            )
                          }
                          className="rounded-lg p-1.5 text-[#F0715E] hover:bg-[#C4170A]/20 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      updateBlock(block.id, (b) =>
                        b.type === 'list'
                          ? { ...b, items: [...b.items, 'Neuer Listenpunkt'] }
                          : b
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#0A0908] px-3 py-1.5 text-xs font-medium text-[#5CD62E] hover:border-[#4AB91E] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" /> Punkt hinzufügen
                  </button>
                </div>
              )}

              {block.type === 'image' && (
                <div className="flex flex-wrap items-start gap-4">
                  <div className="h-28 w-36 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-[#0A0908]">
                    <img
                      src={withBasePath(block.url)}
                      alt={block.alt}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="min-w-[220px] flex-1 space-y-2.5">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setMediaTarget({ kind: 'image_block', blockId: block.id })
                        }
                        className="rounded-xl border border-white/15 bg-[#0A0908] px-3.5 py-2 text-xs font-medium text-[#5CD62E] hover:border-[#4AB91E] cursor-pointer"
                      >
                        Bild aus Mediathek wählen…
                      </button>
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
                        className="rounded-xl border border-white/15 bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8]"
                      >
                        <option value="center">Zentriert</option>
                        <option value="left">Links umflossen</option>
                        <option value="right">Rechts umflossen</option>
                        <option value="wide">Breitbild (16:9)</option>
                      </select>
                    </div>
                    <input
                      type="text"
                      value={block.caption || ''}
                      onChange={(e) =>
                        updateBlock(block.id, (b) =>
                          b.type === 'image' ? { ...b, caption: e.target.value } : b
                        )
                      }
                      placeholder="Bildunterschrift…"
                      className="w-full rounded-xl border border-white/15 bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8]"
                    />
                  </div>
                </div>
              )}

              {block.type === 'gallery' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      type="text"
                      value={block.title || ''}
                      onChange={(e) =>
                        updateBlock(block.id, (b) =>
                          b.type === 'gallery' ? { ...b, title: e.target.value } : b
                        )
                      }
                      placeholder="Galerie-Titel (optional)"
                      className="min-w-0 flex-1 rounded-xl border border-white/15 bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8]"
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
                      className="rounded-xl border border-white/15 bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8]"
                    >
                      <option value="grid">Karten-Raster</option>
                      <option value="slideshow">Slideshow</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {block.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#0A0908] p-3"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setMediaTarget({
                              kind: 'gallery_item',
                              blockId: block.id,
                              itemId: item.id,
                            })
                          }
                          title="Bild ändern"
                          className="h-16 w-14 shrink-0 overflow-hidden rounded-lg border border-white/15 bg-[#131110] cursor-pointer"
                        >
                          <img
                            src={withBasePath(item.url)}
                            alt={item.label}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        </button>
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <input
                            type="text"
                            value={item.label}
                            onChange={(e) =>
                              updateBlock(block.id, (b) =>
                                b.type === 'gallery'
                                  ? {
                                      ...b,
                                      items: b.items.map((it) =>
                                        it.id === item.id
                                          ? { ...it, label: e.target.value }
                                          : it
                                      ),
                                    }
                                  : b
                              )
                            }
                            placeholder="Beschriftung"
                            className="w-full rounded-lg border border-white/15 bg-[#131110] px-2.5 py-1 text-xs text-[#F2EDE8]"
                          />
                          <select
                            value={item.linkSlug || ''}
                            onChange={(e) =>
                              updateBlock(block.id, (b) =>
                                b.type === 'gallery'
                                  ? {
                                      ...b,
                                      items: b.items.map((it) =>
                                        it.id === item.id
                                          ? { ...it, linkSlug: e.target.value || undefined }
                                          : it
                                      ),
                                    }
                                  : b
                              )
                            }
                            className="w-full rounded-lg border border-white/15 bg-[#131110] px-2.5 py-1 text-[11px] text-[#F2EDE8]/80"
                          >
                            <option value="">Kein Wiki-Link (nur Vollbild)</option>
                            {allPages.map((p) => (
                              <option key={p.slug} value={p.slug}>
                                Verlinkt: {p.title}
                              </option>
                            ))}
                          </select>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            updateBlock(block.id, (b) =>
                              b.type === 'gallery'
                                ? {
                                    ...b,
                                    items: b.items.filter((it) => it.id !== item.id),
                                  }
                                : b
                            )
                          }
                          className="p-1 text-[#F0715E] hover:text-white cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      updateBlock(block.id, (b) => {
                        if (b.type !== 'gallery') return b;
                        const newItem: GalleryItem = {
                          id: uid('item'),
                          url: '/temp/temp-aap-hero.svg',
                          label: 'Neues Galerie-Element',
                        };
                        return { ...b, items: [...b.items, newItem] };
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#0A0908] px-3 py-1.5 text-xs font-medium text-[#5CD62E] hover:border-[#4AB91E] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" /> Karte hinzufügen
                  </button>
                </div>
              )}

              {block.type === 'infobox' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-[11px] text-[#F2EDE8]/60">
                        Vorlage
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
                        className="w-full rounded-xl border border-white/15 bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-[#F2EDE8]/60">
                        Infobox-Titel
                      </label>
                      <input
                        type="text"
                        value={block.title}
                        onChange={(e) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'infobox' ? { ...b, title: e.target.value } : b
                          )
                        }
                        className="w-full rounded-xl border border-white/15 bg-[#0A0908] px-3 py-2 text-xs font-semibold text-[#F2EDE8]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-[#F2EDE8]/60">
                        Standardfelder aus Vorlage ergänzen
                      </label>
                      <select
                        value=""
                        onChange={(e) => {
                          const tpl = templates.find((t) => t.id === e.target.value);
                          if (!tpl) return;
                          updateBlock(block.id, (b) => {
                            if (b.type !== 'infobox') return b;
                            const existingKeys = new Set(
                              b.fields.map((f) => f.key.toLowerCase())
                            );
                            const additions: InfoboxField[] = tpl.defaultFields
                              .filter((k) => !existingKeys.has(k.toLowerCase()))
                              .map((key) => ({ id: uid('fld'), key, value: '' }));
                            return {
                              ...b,
                              templateName: tpl.name,
                              fields: [...b.fields, ...additions],
                            };
                          });
                        }}
                        className="w-full rounded-xl border border-white/15 bg-[#0A0908] px-3 py-2 text-xs text-[#5CD62E]"
                      >
                        <option value="">Vorlage anwenden…</option>
                        {templates.map((t) => (
                          <option key={t.id} value={t.id}>
                            + {t.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Tabber Tabs */}
                  <div className="rounded-xl border border-white/10 bg-[#0A0908]/70 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#F2EDE8]/75">
                        Bild-Tabber ({block.tabs.length})
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateBlock(block.id, (b) => {
                            if (b.type !== 'infobox') return b;
                            const newTab: InfoboxTab = {
                              id: uid('tab'),
                              label: `Variante ${b.tabs.length + 1}`,
                              imageUrl: '/temp/temp-rodriguez-haupt.svg',
                              caption: '',
                            };
                            return { ...b, tabs: [...b.tabs, newTab] };
                          })
                        }
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#5CD62E] hover:underline cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" /> Tab hinzufügen
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {block.tabs.map((tab) => (
                        <div
                          key={tab.id}
                          className="flex items-start gap-3 rounded-lg border border-white/10 bg-[#131110] p-2.5"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setMediaTarget({
                                kind: 'infobox_tab',
                                blockId: block.id,
                                tabId: tab.id,
                              })
                            }
                            title="Tab-Bild wählen"
                            className="h-14 w-12 shrink-0 overflow-hidden rounded border border-white/15 bg-[#0A0908] cursor-pointer"
                          >
                            <img
                              src={withBasePath(tab.imageUrl)}
                              alt={tab.label}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                          </button>
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <input
                              type="text"
                              value={tab.label}
                              onChange={(e) =>
                                updateBlock(block.id, (b) =>
                                  b.type === 'infobox'
                                    ? {
                                        ...b,
                                        tabs: b.tabs.map((t) =>
                                          t.id === tab.id ? { ...t, label: e.target.value } : t
                                        ),
                                      }
                                    : b
                                )
                              }
                              placeholder="Tab-Name (z. B. Haupt / URA)"
                              className="w-full rounded border border-white/15 bg-[#0A0908] px-2 py-1 text-xs text-[#F2EDE8]"
                            />
                            <input
                              type="text"
                              value={tab.caption || ''}
                              onChange={(e) =>
                                updateBlock(block.id, (b) =>
                                  b.type === 'infobox'
                                    ? {
                                        ...b,
                                        tabs: b.tabs.map((t) =>
                                          t.id === tab.id ? { ...t, caption: e.target.value } : t
                                        ),
                                      }
                                    : b
                                )
                              }
                              placeholder="Bildunterschrift"
                              className="w-full rounded border border-white/15 bg-[#0A0908] px-2 py-1 text-[11px] text-[#F2EDE8]/75"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              updateBlock(block.id, (b) =>
                                b.type === 'infobox'
                                  ? { ...b, tabs: b.tabs.filter((t) => t.id !== tab.id) }
                                  : b
                              )
                            }
                            className="p-1 text-[#F0715E] hover:text-white cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Infobox Fields */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#F2EDE8]/75">
                        Datenfelder ({block.fields.length})
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateBlock(block.id, (b) =>
                            b.type === 'infobox'
                              ? {
                                  ...b,
                                  fields: [
                                    ...b.fields,
                                    { id: uid('fld'), key: 'Neues Feld', value: '' },
                                  ],
                                }
                              : b
                          )
                        }
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#5CD62E] hover:underline cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" /> Feld hinzufügen
                      </button>
                    </div>

                    {block.fields.map((field) => (
                      <div key={field.id} className="grid grid-cols-[140px_1fr_auto] gap-2">
                        <input
                          type="text"
                          value={field.key}
                          onChange={(e) =>
                            updateBlock(block.id, (b) =>
                              b.type === 'infobox'
                                ? {
                                    ...b,
                                    fields: b.fields.map((f) =>
                                      f.id === field.id ? { ...f, key: e.target.value } : f
                                    ),
                                  }
                                : b
                            )
                          }
                          placeholder="Feldname"
                          className="rounded-lg border border-white/15 bg-[#0A0908] px-2.5 py-1.5 text-xs font-semibold text-[#F2EDE8]"
                        />
                        <input
                          type="text"
                          value={field.value}
                          onChange={(e) =>
                            updateBlock(block.id, (b) =>
                              b.type === 'infobox'
                                ? {
                                    ...b,
                                    fields: b.fields.map((f) =>
                                      f.id === field.id ? { ...f, value: e.target.value } : f
                                    ),
                                  }
                                : b
                            )
                          }
                          placeholder="Wert (unterstützt [[WikiLinks]])"
                          className="rounded-lg border border-white/15 bg-[#0A0908] px-2.5 py-1.5 text-xs text-[#F2EDE8]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateBlock(block.id, (b) =>
                              b.type === 'infobox'
                                ? {
                                    ...b,
                                    fields: b.fields.filter((f) => f.id !== field.id),
                                  }
                                : b
                            )
                          }
                          className="p-1.5 text-[#F0715E] hover:text-white cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {block.type === 'spoiler' && (
                <div className="space-y-3 rounded-xl border border-[#C4170A]/35 bg-[#C4170A]/10 p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#F0715E]">
                    <ShieldAlert className="h-4 w-4" />
                    <span>
                      Alles unterhalb dieses Blocks wird für Besucher hinter dem Spoiler-Gate verborgen.
                    </span>
                  </div>
                  <input
                    type="text"
                    value={block.title}
                    onChange={(e) =>
                      updateBlock(block.id, (b) =>
                        b.type === 'spoiler' ? { ...b, title: e.target.value } : b
                      )
                    }
                    placeholder="Spoiler-Überschrift"
                    className="w-full rounded-xl border border-white/15 bg-[#0A0908] px-3 py-2 text-xs font-semibold text-[#F2EDE8]"
                  />
                  <input
                    type="text"
                    value={block.warningText}
                    onChange={(e) =>
                      updateBlock(block.id, (b) =>
                        b.type === 'spoiler' ? { ...b, warningText: e.target.value } : b
                      )
                    }
                    placeholder="Warnhinweis…"
                    className="w-full rounded-xl border border-white/15 bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8]"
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
                    className="rounded-xl border border-white/15 bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8]"
                  >
                    {hotspotMaps.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.title}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={block.title || ''}
                    onChange={(e) =>
                      updateBlock(block.id, (b) =>
                        b.type === 'hotspot_map' ? { ...b, title: e.target.value } : b
                      )
                    }
                    placeholder="Überschrift (optional)"
                    className="min-w-0 flex-1 rounded-xl border border-white/15 bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8]"
                  />
                </div>
              )}
            </div>
          ))
        )}

        {/* Add Block Palette */}
        <div className="rounded-2xl border border-dashed border-white/20 bg-[#131110]/70 p-5">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#F2EDE8]/60">
            Neuen Inhaltsblock einfügen
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => addBlock('heading')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#0A0908] px-3.5 py-2 text-xs font-medium text-[#F2EDE8] hover:border-[#4AB91E] hover:text-[#5CD62E] cursor-pointer"
            >
              <Heading2 className="h-3.5 w-3.5" /> Überschrift
            </button>
            <button
              type="button"
              onClick={() => addBlock('paragraph')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#0A0908] px-3.5 py-2 text-xs font-medium text-[#F2EDE8] hover:border-[#4AB91E] hover:text-[#5CD62E] cursor-pointer"
            >
              <Type className="h-3.5 w-3.5" /> Absatz
            </button>
            <button
              type="button"
              onClick={() => addBlock('infobox')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#0A0908] px-3.5 py-2 text-xs font-medium text-[#F2EDE8] hover:border-[#4AB91E] hover:text-[#5CD62E] cursor-pointer"
            >
              <LayoutList className="h-3.5 w-3.5" /> Infobox / Tabber
            </button>
            <button
              type="button"
              onClick={() => addBlock('quote')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#0A0908] px-3.5 py-2 text-xs font-medium text-[#F2EDE8] hover:border-[#4AB91E] hover:text-[#5CD62E] cursor-pointer"
            >
              <Quote className="h-3.5 w-3.5" /> Zitat
            </button>
            <button
              type="button"
              onClick={() => addBlock('list')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#0A0908] px-3.5 py-2 text-xs font-medium text-[#F2EDE8] hover:border-[#4AB91E] hover:text-[#5CD62E] cursor-pointer"
            >
              <List className="h-3.5 w-3.5" /> Liste
            </button>
            <button
              type="button"
              onClick={() => addBlock('image')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#0A0908] px-3.5 py-2 text-xs font-medium text-[#F2EDE8] hover:border-[#4AB91E] hover:text-[#5CD62E] cursor-pointer"
            >
              <ImageIcon className="h-3.5 w-3.5" /> Bild
            </button>
            <button
              type="button"
              onClick={() => addBlock('gallery')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#0A0908] px-3.5 py-2 text-xs font-medium text-[#F2EDE8] hover:border-[#4AB91E] hover:text-[#5CD62E] cursor-pointer"
            >
              <Images className="h-3.5 w-3.5" /> Galerie
            </button>
            <button
              type="button"
              onClick={() => addBlock('spoiler')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#C4170A]/40 bg-[#0A0908] px-3.5 py-2 text-xs font-medium text-[#F0715E] hover:border-[#C4170A] cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5" /> Spoiler-Gate
            </button>
            <button
              type="button"
              onClick={() => addBlock('hotspot_map')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#0A0908] px-3.5 py-2 text-xs font-medium text-[#F2EDE8] hover:border-[#4AB91E] hover:text-[#5CD62E] cursor-pointer"
            >
              <MapPin className="h-3.5 w-3.5" /> Schauplatz-Karte
            </button>
          </div>
        </div>
      </section>

      {/* Modals */}
      <MediaPickerModal
        isOpen={!!mediaTarget}
        onSelect={handleMediaSelect}
        onClose={() => setMediaTarget(null)}
      />

      <WikitextImportModal
        isOpen={wikitextModalOpen}
        onImport={handleWikitextImport}
        onClose={() => setWikitextModalOpen(false)}
      />
    </div>
  );
}
