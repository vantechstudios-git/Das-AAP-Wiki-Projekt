'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import { parseAapSourceToPage, serializePageToAapSource } from '@/lib/aap-source';
import { InlineWikiText } from '@/lib/inline-markup';
import { InfoboxCard } from './InfoboxCard';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Bold,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Eye,
  FileCode2,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Images,
  Italic,
  LayoutList,
  Link as LinkIcon,
  List,
  MapPin,
  Maximize2,
  Palette,
  Plus,
  Quote,
  Save,
  Settings2,
  ShieldAlert,
  Sparkles,
  Trash2,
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

type EditorMode = 'visual' | 'blocks' | 'source';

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

  const [mode, setMode] = useState<EditorMode>('visual');
  const [settingsOpen, setSettingsOpen] = useState<boolean>(isNewPage);
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(
    initialPage.blocks[0]?.id || null
  );

  // Page metadata state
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

  // AAP Source editor state
  const [sourceText, setSourceText] = useState<string>(() =>
    serializePageToAapSource(initialPage)
  );
  const [sourceSplitPreview, setSourceSplitPreview] = useState(true);
  const sourceTextareaRef = useRef<HTMLTextAreaElement>(null);

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [mediaTarget, setMediaTarget] = useState<MediaTarget>(null);
  const [wikitextModalOpen, setWikitextModalOpen] = useState(false);
  const [linkHelperBlockId, setLinkHelperBlockId] = useState<string | null>(null);
  const [toolbarLinkDropdownOpen, setToolbarLinkDropdownOpen] = useState(false);

  const knownSlugs = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of allPages) {
      map.set(p.slug, p.title);
    }
    return map;
  }, [allPages]);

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

  const buildCurrentSnapshotPage = (): WikiPage => ({
    ...initialPage,
    id: initialPage.id || uid('page'),
    slug: isNewPage ? slugifyTitle(title.trim() || 'entwurf') : initialPage.slug,
    title: title.trim(),
    subtitle: subtitle.trim(),
    summary: summary.trim(),
    pageType,
    status,
    categories: selectedCategories,
    featuredImage: featuredImage.trim() || undefined,
    background,
    blocks,
    updatedAt: new Date().toISOString(),
    revisions: initialPage.revisions || [],
  });

  const switchEditorMode = (nextMode: EditorMode) => {
    if (nextMode === mode) return;
    if (nextMode === 'source') {
      setSourceText(serializePageToAapSource(buildCurrentSnapshotPage()));
    } else if (mode === 'source') {
      const parsed = parseAapSourceToPage(sourceText, {
        title,
        subtitle,
        summary,
        pageType,
        status,
        categories: selectedCategories,
        featuredImage,
      });
      setTitle(parsed.title);
      setSubtitle(parsed.subtitle);
      setSummary(parsed.summary);
      setPageType(parsed.pageType);
      setStatus(parsed.status);
      setSelectedCategories(parsed.categories);
      setFeaturedImage(parsed.featuredImage || '');
      setBlocks(parsed.blocks);
    }
    setMode(nextMode);
  };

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
    if (selectedBlockId === id) {
      setSelectedBlockId(null);
    }
  };

  const updateBlock = (id: string, updater: (b: WikiBlock) => WikiBlock) => {
    setBlocks((prev) => prev.map((b) => (b.id === id ? updater(b) : b)));
  };

  const addBlock = (
    type: WikiBlock['type'],
    options?: {
      level?: 2 | 3;
      align?: 'left' | 'right' | 'center' | 'wide';
      calloutKind?: 'summary' | 'note' | 'lore';
    }
  ) => {
    let created: WikiBlock;
    switch (type) {
      case 'heading':
        created = {
          id: uid('h'),
          type: 'heading',
          level: options?.level || 2,
          text: options?.level === 3 ? 'Unterabschnitt' : 'Neuer Abschnitt',
        };
        break;
      case 'paragraph':
        created = { id: uid('p'), type: 'paragraph', text: 'Neuer Absatz…' };
        break;
      case 'quote':
        created = { id: uid('quote'), type: 'quote', text: 'Zitat…', attribution: '' };
        break;
      case 'list':
        created = {
          id: uid('list'),
          type: 'list',
          ordered: false,
          items: ['Erster Punkt'],
        };
        break;
      case 'callout':
        created = {
          id: uid('call'),
          type: 'callout',
          kind: options?.calloutKind || 'summary',
          title:
            options?.calloutKind === 'lore'
              ? 'Lore-Einordnung'
              : options?.calloutKind === 'note'
              ? 'Redaktions-Hinweis'
              : 'Kurz-Zusammenfassung',
          text: 'Kernaussagen dieses Artikels kompakt zusammengefasst…',
        };
        break;
      case 'image':
        created = {
          id: uid('img'),
          type: 'image',
          url: '/temp/temp-aap-hero.svg',
          alt: title || 'Archiv-Abbildung',
          caption: 'TEMP-ARTWORK',
          align: options?.align || 'left',
          widthPx: options?.align === 'wide' ? undefined : 260,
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

    // Insert right after currently selected block if one is active, else append
    setBlocks((prev) => {
      if (selectedBlockId) {
        const idx = prev.findIndex((b) => b.id === selectedBlockId);
        if (idx >= 0) {
          const copy = [...prev];
          copy.splice(idx + 1, 0, created);
          return copy;
        }
      }
      return [...prev, created];
    });
    setSelectedBlockId(created.id);
    return created;
  };

  const appendInlineTokenToSelectedOrLast = (token: string) => {
    const targetBlock =
      blocks.find(
        (b) => b.id === selectedBlockId && (b.type === 'paragraph' || b.type === 'quote' || b.type === 'callout')
      ) ||
      [...blocks]
        .reverse()
        .find((b) => b.type === 'paragraph' || b.type === 'quote' || b.type === 'callout');

    if (!targetBlock) {
      const created = addBlock('paragraph');
      updateBlock(created.id, (b) =>
        b.type === 'paragraph' ? { ...b, text: token } : b
      );
      return;
    }

    updateBlock(targetBlock.id, (b) => {
      if (b.type === 'paragraph' || b.type === 'quote' || b.type === 'callout') {
        const spacer = b.text && !b.text.endsWith(' ') && !b.text.endsWith('\n') ? ' ' : '';
        return { ...b, text: `${b.text}${spacer}${token}` };
      }
      return b;
    });
    setSelectedBlockId(targetBlock.id);
  };

  const insertSnippetInSource = (snippet: string) => {
    const el = sourceTextareaRef.current;
    if (!el) {
      setSourceText((prev) => `${prev.trimEnd()}\n\n${snippet}\n`);
      return;
    }
    const start = el.selectionStart ?? sourceText.length;
    const end = el.selectionEnd ?? sourceText.length;
    const next =
      sourceText.slice(0, start) +
      (start > 0 && !sourceText.slice(0, start).endsWith('\n') ? '\n\n' : '') +
      snippet +
      '\n' +
      sourceText.slice(end);
    setSourceText(next);
    setTimeout(() => {
      el.focus();
    }, 20);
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
    importMode: 'replace' | 'append'
  ) => {
    const nextTitle =
      result.title && (!title.trim() || isNewPage) ? result.title : title;
    const nextType = result.pageType && isNewPage ? result.pageType : pageType;
    const nextCats =
      result.categories.length > 0
        ? Array.from(new Set([...selectedCategories, ...result.categories]))
        : selectedCategories;
    const nextBlocks =
      importMode === 'replace' ? result.blocks : [...blocks, ...result.blocks];

    setTitle(nextTitle);
    setPageType(nextType);
    setSelectedCategories(nextCats);
    setBlocks(nextBlocks);

    if (mode === 'source') {
      setSourceText(
        serializePageToAapSource({
          ...buildCurrentSnapshotPage(),
          title: nextTitle,
          pageType: nextType,
          categories: nextCats,
          blocks: nextBlocks,
        })
      );
    }
  };

  const handleSave = () => {
    setValidationError(null);

    let effectiveTitle = title;
    let effectiveSubtitle = subtitle;
    let effectiveSummary = summary;
    let effectivePageType = pageType;
    let effectiveStatus = status;
    let effectiveCategories = selectedCategories;
    let effectiveFeaturedImage = featuredImage;
    let effectiveBlocks = blocks;

    if (mode === 'source') {
      const parsed = parseAapSourceToPage(sourceText, {
        title,
        subtitle,
        summary,
        pageType,
        status,
        categories: selectedCategories,
        featuredImage,
      });
      effectiveTitle = parsed.title;
      effectiveSubtitle = parsed.subtitle;
      effectiveSummary = parsed.summary;
      effectivePageType = parsed.pageType;
      effectiveStatus = parsed.status;
      effectiveCategories = parsed.categories;
      effectiveFeaturedImage = parsed.featuredImage || '';
      effectiveBlocks = parsed.blocks;
    }

    const cleanTitle = effectiveTitle.trim();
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
            subtitle: effectiveSubtitle.trim(),
            summary: effectiveSummary.trim(),
            categories: effectiveCategories,
            background,
            blocks: structuredClone(effectiveBlocks),
          },
        ];

    const updatedPage: WikiPage = {
      ...initialPage,
      id: initialPage.id || uid('page'),
      slug,
      title: cleanTitle,
      subtitle: effectiveSubtitle.trim(),
      summary: effectiveSummary.trim(),
      pageType: effectivePageType,
      status: effectiveStatus,
      categories: effectiveCategories,
      featuredImage: effectiveFeaturedImage.trim() || undefined,
      background,
      blocks: effectiveBlocks,
      updatedAt: new Date().toISOString(),
      revisions: snapshot,
    };

    onSave(updatedPage, finalNote);
  };

  // Derived preview blocks when in source split mode
  const parsedSourcePreview = useMemo(() => {
    if (mode !== 'source') return null;
    return parseAapSourceToPage(sourceText, {
      title,
      subtitle,
      summary,
      pageType,
      status,
      categories: selectedCategories,
      featuredImage,
    });
  }, [
    mode,
    sourceText,
    title,
    subtitle,
    summary,
    pageType,
    status,
    selectedCategories,
    featuredImage,
  ]);

  const infoboxBlocks = blocks.filter(
    (b): b is Extract<WikiBlock, { type: 'infobox' }> => b.type === 'infobox'
  );
  const bodyBlocks = blocks.filter((b) => b.type !== 'infobox');

  return (
    <div className="space-y-4 pb-20">
      {/* 1. FANDOM-STYLE TOP EDITOR BAR (SEITE BEARBEITEN + 3-MODE SWITCHER + SAVE) */}
      <div className="sticky top-[54px] z-30 rounded-2xl border border-white/15 bg-[#131110]/96 backdrop-blur-md shadow-2xl overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-b border-white/10">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold tracking-[0.2em] uppercase text-[#F0715E]">
              {isNewPage ? 'Neue Seite erstellen' : 'Seite bearbeiten'}
            </p>
            <h2 className="truncate font-display italic text-xl font-semibold text-[#F2EDE8]">
              {title.trim() || 'Unbenannte Seite'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* 3-Mode Editor Switcher */}
            <div className="flex items-center rounded-xl border border-white/15 bg-[#0A0908] p-1">
              <button
                type="button"
                onClick={() => switchEditorMode('visual')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  mode === 'visual'
                    ? 'aap-gradient-bg text-white'
                    : 'text-[#F2EDE8]/70 hover:text-white'
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                <span>Visual Live</span>
              </button>
              <button
                type="button"
                onClick={() => switchEditorMode('blocks')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  mode === 'blocks'
                    ? 'aap-gradient-bg text-white'
                    : 'text-[#F2EDE8]/70 hover:text-white'
                }`}
              >
                <LayoutList className="h-3.5 w-3.5" />
                <span>Baukasten</span>
              </button>
              <button
                type="button"
                onClick={() => switchEditorMode('source')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  mode === 'source'
                    ? 'aap-gradient-bg text-white'
                    : 'text-[#F2EDE8]/70 hover:text-white'
                }`}
              >
                <Code2 className="h-3.5 w-3.5" />
                <span>AAP Quellcode</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setSettingsOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                settingsOpen
                  ? 'border-[#4AB91E] bg-[#4AB91E]/15 text-[#5CD62E]'
                  : 'border-white/15 bg-[#0A0908] text-[#F2EDE8]/80 hover:text-white'
              }`}
            >
              <Settings2 className="h-3.5 w-3.5" />
              <span>Design &amp; Infos</span>
              {settingsOpen ? (
                <ChevronUp className="h-3 w-3" />
              ) : (
                <ChevronDown className="h-3 w-3" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setWikitextModalOpen(true)}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#0A0908] px-3.5 py-1.5 text-xs font-medium text-[#5CD62E] hover:border-[#4AB91E] whitespace-nowrap cursor-pointer"
            >
              <FileCode2 className="h-3.5 w-3.5" />
              <span>Fandom Import</span>
            </button>

            {!isNewPage && canDelete && onDelete && (
              confirmDelete ? (
                <div className="flex items-center gap-1.5 rounded-full border border-[#C4170A] bg-[#C4170A]/20 px-3 py-1">
                  <button
                    type="button"
                    onClick={() => onDelete(initialPage.slug)}
                    className="rounded-full bg-[#C4170A] px-2.5 py-0.5 text-[11px] font-semibold text-white cursor-pointer"
                  >
                    Wirklich löschen
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-1.5 text-[11px] text-[#F2EDE8]/75 cursor-pointer"
                  >
                    Abbr.
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  aria-label="Seite löschen"
                  className="rounded-full border border-[#C4170A]/40 bg-[#0A0908] p-2 text-[#F0715E] hover:bg-[#C4170A]/20 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )
            )}

            <button
              type="button"
              onClick={onCancel}
              className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-[#0A0908] px-3.5 py-1.5 text-xs font-medium text-[#F2EDE8]/80 hover:text-white whitespace-nowrap cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              <span>Abbrechen</span>
            </button>

            <button
              type="button"
              onClick={handleSave}
              className="aap-gradient-bg inline-flex items-center gap-1.5 rounded-full px-5 py-1.5 text-xs font-semibold text-white shadow-lg whitespace-nowrap cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Speichern</span>
            </button>
          </div>
        </div>

        {/* FANDOM-STYLE VISUAL RIBBON TOOLBAR (Active in Visual Live Mode) */}
        {mode === 'visual' && (
          <div className="flex flex-wrap items-center gap-1.5 bg-[#0A0908]/90 px-4 py-2 text-xs">
            <button
              type="button"
              onClick={() => addBlock('heading', { level: 2 })}
              title="Abschnitts-Überschrift (H2)"
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#131110] px-2.5 py-1.5 text-[11px] font-medium text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
            >
              <Heading2 className="h-3.5 w-3.5 text-[#5CD62E]" />
              <span>Überschrift</span>
            </button>
            <button
              type="button"
              onClick={() => addBlock('heading', { level: 3 })}
              title="Unterabschnitt (H3)"
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#131110] px-2.5 py-1.5 text-[11px] font-medium text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
            >
              <Heading3 className="h-3.5 w-3.5 text-[#5CD62E]" />
              <span>H3</span>
            </button>
            <button
              type="button"
              onClick={() => addBlock('paragraph')}
              title="Neuer Textabsatz"
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#131110] px-2.5 py-1.5 text-[11px] font-medium text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
            >
              <Plus className="h-3 w-3 text-[#5CD62E]" />
              <span>Absatz</span>
            </button>

            <span className="mx-1 h-5 w-px bg-white/10" />

            <button
              type="button"
              onClick={() => appendInlineTokenToSelectedOrLast('**Fett**')}
              title="Fett einfügen"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-[#131110] text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
            >
              <Bold className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => appendInlineTokenToSelectedOrLast('*Kursiv*')}
              title="Kursiv einfügen"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-[#131110] text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
            >
              <Italic className="h-3.5 w-3.5" />
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setToolbarLinkDropdownOpen((v) => !v)}
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#131110] px-2.5 py-1.5 text-[11px] font-medium text-[#5CD62E] hover:border-[#4AB91E] cursor-pointer"
              >
                <LinkIcon className="h-3 w-3" />
                <span>Wiki-Link</span>
              </button>
              {toolbarLinkDropdownOpen && (
                <div className="aap-top-accent absolute top-full left-0 z-50 mt-1.5 max-h-56 w-60 overflow-y-auto rounded-xl border border-white/15 bg-[#131110] p-1.5 shadow-2xl">
                  {allPages.map((p) => (
                    <button
                      key={p.slug}
                      type="button"
                      onClick={() => {
                        appendInlineTokenToSelectedOrLast(`[[${p.title}]]`);
                        setToolbarLinkDropdownOpen(false);
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[11px] text-[#F2EDE8] hover:bg-white/[0.06] cursor-pointer"
                    >
                      <span className="truncate">{p.title}</span>
                      <Plus className="h-3 w-3 shrink-0 text-[#4AB91E]" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <span className="mx-1 h-5 w-px bg-white/10" />

            <button
              type="button"
              onClick={() => {
                const created = addBlock('image', { align: 'left' });
                setMediaTarget({ kind: 'image_block', blockId: created.id });
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#131110] px-2.5 py-1.5 text-[11px] font-medium text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
            >
              <ImageIcon className="h-3.5 w-3.5 text-[#F0715E]" />
              <span>Bild + Position</span>
            </button>
            <button
              type="button"
              onClick={() => addBlock('callout', { calloutKind: 'summary' })}
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#131110] px-2.5 py-1.5 text-[11px] font-medium text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
            >
              <BookOpen className="h-3.5 w-3.5 text-[#5CD62E]" />
              <span>Zusammenfassung</span>
            </button>
            <button
              type="button"
              onClick={() => addBlock('hotspot_map')}
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#131110] px-2.5 py-1.5 text-[11px] font-medium text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
            >
              <MapPin className="h-3.5 w-3.5 text-[#F0715E]" />
              <span>Interaktive Karte</span>
            </button>
            <button
              type="button"
              onClick={() => addBlock('list')}
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#131110] px-2.5 py-1.5 text-[11px] font-medium text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
            >
              <List className="h-3.5 w-3.5 text-[#5CD62E]" />
              <span>Liste</span>
            </button>
            <button
              type="button"
              onClick={() => addBlock('quote')}
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#131110] px-2.5 py-1.5 text-[11px] font-medium text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
            >
              <Quote className="h-3.5 w-3.5 text-[#5CD62E]" />
              <span>Zitat</span>
            </button>
            <button
              type="button"
              onClick={() => addBlock('gallery')}
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#131110] px-2.5 py-1.5 text-[11px] font-medium text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
            >
              <Images className="h-3.5 w-3.5 text-[#F0715E]" />
              <span>Galerie</span>
            </button>
            <button
              type="button"
              onClick={() => addBlock('spoiler')}
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#131110] px-2.5 py-1.5 text-[11px] font-medium text-[#F0715E] hover:border-[#C4170A] cursor-pointer"
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>Spoiler-Gate</span>
            </button>
            <button
              type="button"
              onClick={() => addBlock('infobox')}
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#131110] px-2.5 py-1.5 text-[11px] font-medium text-[#5CD62E] hover:border-[#4AB91E] cursor-pointer"
            >
              <LayoutList className="h-3.5 w-3.5" />
              <span>Infobox</span>
            </button>
          </div>
        )}
      </div>

      {validationError && (
        <div className="rounded-xl border border-[#C4170A]/60 bg-[#C4170A]/15 px-4 py-3 text-xs font-medium text-[#F0715E]">
          {validationError}
        </div>
      )}

      {/* COLLAPSIBLE METADATA, CATEGORIES & CUSTOM PAGE BACKGROUND DRAWER */}
      {settingsOpen && (
        <section className="aap-top-accent rounded-2xl border border-white/12 bg-[#131110]/94 p-6 backdrop-blur-md space-y-6">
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
                    placeholder="z. B. Dimitri Sergeovich Gorbatschow"
                    className="w-full rounded-xl border border-white/15 bg-[#0A0908] px-3.5 py-2 text-sm font-medium text-[#F2EDE8] focus:border-[#4AB91E] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#F2EDE8]/80">
                    Typ &amp; Sichtbarkeit
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={pageType}
                      onChange={(e) => setPageType(e.target.value as WikiPageType)}
                      className="rounded-xl border border-white/15 bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8]"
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
                      className="rounded-xl border border-white/15 bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8]"
                    >
                      <option value="published">Öffentlich</option>
                      <option value="draft">Entwurf (Admins)</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#F2EDE8]/80">
                    Untertitel / Tagline
                  </label>
                  <input
                    type="text"
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-[#0A0908] px-3.5 py-2 text-xs text-[#F2EDE8]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#F2EDE8]/80">
                    Revisions-Notiz
                  </label>
                  <input
                    type="text"
                    value={revisionNote}
                    onChange={(e) => setRevisionNote(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-[#0A0908] px-3.5 py-2 text-xs text-[#F2EDE8]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#F2EDE8]/80">
                  Kurzbeschreibung (für Suche &amp; Karten)
                </label>
                <textarea
                  rows={2}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#0A0908] px-3.5 py-2 text-xs text-[#F2EDE8]"
                />
              </div>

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
                        className={`rounded-full border px-3 py-1 text-xs font-medium cursor-pointer ${
                          active
                            ? 'border-[#4AB91E] bg-[#4AB91E]/20 text-[#5CD62E]'
                            : 'border-white/15 bg-[#0A0908] text-[#F2EDE8]/65 hover:text-white'
                        }`}
                      >
                        {active ? '✓ ' : '+ '}
                        {cat.name}
                      </button>
                    );
                  })}
                  <div className="flex items-center gap-1.5 ml-2">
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
                      placeholder="Neue Kategorie…"
                      className="w-36 rounded-full border border-white/15 bg-[#0A0908] px-3 py-1 text-xs text-[#F2EDE8]"
                    />
                    <button
                      type="button"
                      onClick={addCustomCategory}
                      className="rounded-full border border-white/15 bg-white/[0.05] px-2.5 py-1 text-xs text-[#F2EDE8] cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Featured Card Image + Custom Page Background */}
            <div className="space-y-4 rounded-xl border border-white/10 bg-[#0A0908] p-4">
              <div>
                <span className="text-xs font-semibold text-[#F2EDE8]/80 block mb-2">
                  Karten-Vorschaubild
                </span>
                <div className="flex items-center gap-3">
                  <div className="h-16 w-12 shrink-0 overflow-hidden rounded-lg border border-white/15 bg-[#131110]">
                    <img
                      src={withBasePath(featuredImage || '/temp/temp-aap-hero.svg')}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setMediaTarget({ kind: 'featured_image' })}
                    className="rounded-lg border border-white/15 bg-[#131110] px-3 py-1.5 text-xs font-medium text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
                  >
                    Bild wählen
                  </button>
                </div>
              </div>

              <div className="border-t border-white/10 pt-3 space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F2EDE8]">
                  <Palette className="h-3.5 w-3.5 text-[#5CD62E]" />
                  <span>Seiten-Hintergrund</span>
                </div>

                <div className="grid grid-cols-3 gap-1 rounded-lg border border-white/10 bg-[#131110] p-1 text-[11px]">
                  {(
                    [
                      ['default', 'Standard'],
                      ['gradient', 'Verlauf'],
                      ['image', 'Bild'],
                    ] as const
                  ).map(([m, label]) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() =>
                        setBackground((prev) => ({
                          ...prev,
                          mode: m,
                          color: prev.color || '#2A0B0A',
                          secondaryColor: prev.secondaryColor || '#0E2411',
                          overlayOpacity: prev.overlayOpacity ?? 0.68,
                        }))
                      }
                      className={`rounded py-1 font-medium cursor-pointer ${
                        background.mode === m ? 'aap-gradient-bg text-white' : 'text-[#F2EDE8]/65'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {background.mode === 'gradient' && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-1.5">
                      {GRADIENT_PRESETS.map((p) => (
                        <button
                          key={p.name}
                          type="button"
                          onClick={() =>
                            setBackground({
                              mode: 'gradient',
                              color: p.color,
                              secondaryColor: p.secondaryColor,
                            })
                          }
                          className="rounded border border-white/10 bg-[#131110] px-2 py-1 text-[10px] text-left text-[#F2EDE8]/85 hover:border-[#4AB91E] cursor-pointer"
                        >
                          {p.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {background.mode === 'image' && (
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => setMediaTarget({ kind: 'page_background' })}
                      className="w-full rounded-lg border border-white/15 bg-[#131110] py-1.5 text-xs text-[#5CD62E] cursor-pointer"
                    >
                      Hintergrundbild wählen
                    </button>
                    <label className="block text-[11px] text-[#F2EDE8]/65">
                      Abdunkelung: {Math.round((background.overlayOpacity ?? 0.68) * 100)}%
                      <input
                        type="range"
                        min={0.2}
                        max={0.95}
                        step={0.05}
                        value={background.overlayOpacity ?? 0.68}
                        onChange={(e) =>
                          setBackground((prev) => ({
                            ...prev,
                            overlayOpacity: Number(e.target.value),
                          }))
                        }
                        className="mt-1 w-full accent-[#4AB91E]"
                      />
                    </label>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* MODE 1: FANDOM-STYLE VISUAL LIVE EDITOR                               */}
      {/* ===================================================================== */}
      {mode === 'visual' && (
        <article className="aap-top-accent rounded-2xl border border-white/12 bg-[#131110]/94 p-6 backdrop-blur-md shadow-[0_24px_80px_rgba(0,0,0,0.65)] sm:p-9">
          {/* Editable Title & Subtitle directly inside the live sheet */}
          <header className="border-b border-white/10 pb-5 mb-8">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Seitentitel eingeben…"
              className="w-full bg-transparent font-display italic text-4xl font-semibold leading-tight text-[#F2EDE8] sm:text-5xl focus:outline-none focus:ring-1 focus:ring-[#4AB91E]/50 rounded px-1 -mx-1"
            />
            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="Untertitel / Beschreibung direkt eingeben…"
              className="mt-2 w-full bg-transparent text-base text-[#F2EDE8]/70 focus:outline-none focus:ring-1 focus:ring-[#4AB91E]/40 rounded px-1 -mx-1"
            />
          </header>

          {/* Live Two-Column Layout matching ArticleReader (Main flow-root left + Sticky Infobox right) */}
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[1fr_320px]">
            {/* Left / Main Flow-Root Canvas */}
            <div className="flow-root min-w-0">
              {bodyBlocks.map((block) => {
                const idx = blocks.findIndex((b) => b.id === block.id);
                const isSelected = selectedBlockId === block.id;

                const blockControls = isSelected ? (
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#4AB91E]/40 bg-[#0A0908]/95 px-2.5 py-1 text-[11px] shadow-lg">
                    <span className="font-semibold text-[#5CD62E] uppercase tracking-wider text-[10px]">
                      {block.type === 'image'
                        ? 'Bild-Positionierung'
                        : block.type === 'callout'
                        ? 'Zusammenfassung'
                        : block.type === 'hotspot_map'
                        ? 'Interaktive Karte'
                        : block.type}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx <= 0}
                        onClick={(e) => {
                          e.stopPropagation();
                          moveBlock(idx, -1);
                        }}
                        className="rounded p-1 text-[#F2EDE8]/75 hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx >= blocks.length - 1}
                        onClick={(e) => {
                          e.stopPropagation();
                          moveBlock(idx, 1);
                        }}
                        className="rounded p-1 text-[#F2EDE8]/75 hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          duplicateBlock(idx);
                        }}
                        className="rounded p-1 text-[#F2EDE8]/75 hover:bg-white/10 cursor-pointer"
                      >
                        <Copy className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeBlock(block.id);
                        }}
                        className="rounded p-1 text-[#F0715E] hover:bg-[#C4170A]/20 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ) : null;

                if (block.type === 'image') {
                  return (
                    <div
                      key={block.id}
                      onClick={() => setSelectedBlockId(block.id)}
                      style={
                        block.align !== 'wide' && block.widthPx
                          ? { width: `${block.widthPx}px`, maxWidth: '100%' }
                          : undefined
                      }
                      className={`my-4 rounded-xl p-2 transition-all cursor-pointer ${
                        block.align === 'wide'
                          ? 'w-full clear-both'
                          : block.align === 'left'
                          ? `${block.widthPx ? '' : 'max-w-xs'} sm:float-left sm:mr-6 sm:mb-4`
                          : block.align === 'right'
                          ? `${block.widthPx ? '' : 'max-w-xs'} sm:float-right sm:ml-6 sm:mb-4`
                          : `${block.widthPx ? 'mx-auto' : 'mx-auto max-w-md'} clear-both`
                      } ${
                        isSelected
                          ? 'ring-2 ring-[#4AB91E] bg-[#0A0908]/85'
                          : 'hover:ring-1 hover:ring-white/25'
                      }`}
                    >
                      {blockControls}
                      <div className="relative overflow-hidden rounded-lg border border-white/10 bg-[#0A0908]">
                        <img
                          src={withBasePath(block.url)}
                          alt={block.alt}
                          referrerPolicy="no-referrer"
                          className={`w-full object-cover ${
                            block.align === 'wide' ? 'aspect-[16/9]' : 'aspect-[4/3]'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setMediaTarget({ kind: 'image_block', blockId: block.id });
                          }}
                          className="absolute right-2 top-2 rounded-lg bg-black/80 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#4AB91E] cursor-pointer"
                        >
                          Bild ändern
                        </button>
                      </div>

                      {block.caption && !isSelected && (
                        <p className="mt-1.5 font-display italic text-xs text-[#F2EDE8]/65">
                          {block.caption}
                        </p>
                      )}

                      {isSelected && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="mt-2.5 space-y-2 border-t border-white/10 pt-2 text-[11px]"
                        >
                          {/* Exact Positioning Controls */}
                          <div className="grid grid-cols-4 gap-1">
                            {(
                              [
                                ['left', AlignLeft, 'Links'],
                                ['center', AlignCenter, 'Mitte'],
                                ['right', AlignRight, 'Rechts'],
                                ['wide', Maximize2, 'Breit'],
                              ] as const
                            ).map(([pos, Icon, lbl]) => (
                              <button
                                key={pos}
                                type="button"
                                onClick={() =>
                                  updateBlock(block.id, (b) =>
                                    b.type === 'image' ? { ...b, align: pos } : b
                                  )
                                }
                                className={`inline-flex items-center justify-center gap-1 rounded py-1 font-medium cursor-pointer ${
                                  block.align === pos
                                    ? 'aap-gradient-bg text-white'
                                    : 'bg-[#131110] text-[#F2EDE8]/70 hover:text-white'
                                }`}
                              >
                                <Icon className="h-3 w-3" />
                                <span>{lbl}</span>
                              </button>
                            ))}
                          </div>

                          {block.align !== 'wide' && (
                            <label className="block text-[#F2EDE8]/70">
                              Breite: <span className="font-mono text-[#5CD62E]">{block.widthPx || 280}px</span>
                              <input
                                type="range"
                                min={160}
                                max={560}
                                step={20}
                                value={block.widthPx || 280}
                                onChange={(e) =>
                                  updateBlock(block.id, (b) =>
                                    b.type === 'image'
                                      ? { ...b, widthPx: Number(e.target.value) }
                                      : b
                                  )
                                }
                                className="mt-1 w-full accent-[#4AB91E]"
                              />
                            </label>
                          )}

                          <input
                            type="text"
                            value={block.caption || ''}
                            onChange={(e) =>
                              updateBlock(block.id, (b) =>
                                b.type === 'image' ? { ...b, caption: e.target.value } : b
                              )
                            }
                            placeholder="Bildunterschrift…"
                            className="w-full rounded border border-white/15 bg-[#131110] px-2 py-1 text-[11px] text-[#F2EDE8]"
                          />
                        </div>
                      )}
                    </div>
                  );
                }

                if (block.type === 'heading') {
                  return (
                    <div
                      key={block.id}
                      onClick={() => setSelectedBlockId(block.id)}
                      className={`my-4 rounded-xl px-2 py-1 transition-all ${
                        isSelected ? 'ring-1 ring-[#4AB91E]/60 bg-white/[0.02]' : ''
                      }`}
                    >
                      {blockControls}
                      <input
                        type="text"
                        value={block.text}
                        onChange={(e) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'heading' ? { ...b, text: e.target.value } : b
                          )
                        }
                        className={`w-full bg-transparent font-display italic font-semibold text-[#F2EDE8] focus:outline-none ${
                          block.level === 2
                            ? 'border-b border-white/10 pb-1.5 text-3xl'
                            : 'text-2xl'
                        }`}
                      />
                    </div>
                  );
                }

                if (block.type === 'paragraph') {
                  return (
                    <div
                      key={block.id}
                      onClick={() => setSelectedBlockId(block.id)}
                      className={`my-3 rounded-xl px-2 py-1.5 transition-all ${
                        isSelected ? 'ring-1 ring-[#4AB91E]/60 bg-white/[0.02]' : 'hover:bg-white/[0.01]'
                      }`}
                    >
                      {blockControls}
                      {isSelected ? (
                        <div className="space-y-2">
                          <textarea
                            rows={Math.max(3, Math.ceil(block.text.length / 80))}
                            value={block.text}
                            onChange={(e) =>
                              updateBlock(block.id, (b) =>
                                b.type === 'paragraph' ? { ...b, text: e.target.value } : b
                              )
                            }
                            placeholder="Text schreiben (nutze **fett**, *kursiv*, [[Seitenname]])…"
                            className="w-full rounded-lg border border-white/15 bg-[#0A0908] p-3 text-[15px] leading-relaxed text-[#F2EDE8] focus:border-[#4AB91E] focus:outline-none"
                          />
                          <div className="text-[11px] text-[#F2EDE8]/55">
                            Live-Vorschau:{' '}
                            <span className="text-[#F2EDE8]/85">
                              <InlineWikiText
                                text={block.text}
                                knownSlugs={knownSlugs}
                                onNavigatePage={() => {}}
                              />
                            </span>
                          </div>
                        </div>
                      ) : (
                        <p className="text-[15.5px] leading-[1.82] text-[#F2EDE8]/85 cursor-text">
                          {block.text ? (
                            <InlineWikiText
                              text={block.text}
                              knownSlugs={knownSlugs}
                              onNavigatePage={() => {}}
                            />
                          ) : (
                            <span className="italic text-[#F2EDE8]/35">
                              Klicken, um Absatz zu schreiben…
                            </span>
                          )}
                        </p>
                      )}
                    </div>
                  );
                }

                if (block.type === 'callout') {
                  return (
                    <div
                      key={block.id}
                      onClick={() => setSelectedBlockId(block.id)}
                      className={`my-5 clear-both rounded-xl border border-[#4AB91E]/35 bg-[#4AB91E]/[0.07] p-4 ${
                        isSelected ? 'ring-2 ring-[#4AB91E]' : ''
                      }`}
                    >
                      {blockControls}
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <select
                          value={block.kind}
                          onChange={(e) =>
                            updateBlock(block.id, (b) =>
                              b.type === 'callout'
                                ? {
                                    ...b,
                                    kind: e.target.value as 'summary' | 'note' | 'lore',
                                  }
                                : b
                            )
                          }
                          className="rounded border border-white/15 bg-[#0A0908] px-2 py-1 text-[11px] font-semibold text-[#5CD62E]"
                        >
                          <option value="summary">Zusammenfassung</option>
                          <option value="lore">Lore-Kontext</option>
                          <option value="note">Hinweis</option>
                        </select>
                      </div>
                      <input
                        type="text"
                        value={block.title}
                        onChange={(e) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'callout' ? { ...b, title: e.target.value } : b
                          )
                        }
                        className="w-full bg-transparent font-display italic text-xl font-semibold text-[#F2EDE8] focus:outline-none"
                      />
                      <textarea
                        rows={2}
                        value={block.text}
                        onChange={(e) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'callout' ? { ...b, text: e.target.value } : b
                          )
                        }
                        className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#0A0908]/60 p-2 text-xs text-[#F2EDE8]/85 focus:outline-none"
                      />
                    </div>
                  );
                }

                if (block.type === 'quote') {
                  return (
                    <blockquote
                      key={block.id}
                      onClick={() => setSelectedBlockId(block.id)}
                      className={`my-5 clear-both rounded-xl border border-white/15 bg-[#0A0908]/80 p-4 ${
                        isSelected ? 'ring-2 ring-[#4AB91E]' : ''
                      }`}
                    >
                      {blockControls}
                      <textarea
                        rows={2}
                        value={block.text}
                        onChange={(e) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'quote' ? { ...b, text: e.target.value } : b
                          )
                        }
                        className="w-full bg-transparent font-display italic text-xl text-[#F2EDE8] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={block.attribution || ''}
                        onChange={(e) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'quote' ? { ...b, attribution: e.target.value } : b
                          )
                        }
                        placeholder="— Sprecher / Quelle"
                        className="mt-1 w-full bg-transparent text-xs text-[#F2EDE8]/60 focus:outline-none"
                      />
                    </blockquote>
                  );
                }

                if (block.type === 'list') {
                  return (
                    <div
                      key={block.id}
                      onClick={() => setSelectedBlockId(block.id)}
                      className={`my-4 clear-both rounded-xl border border-white/10 bg-[#0A0908]/60 p-4 ${
                        isSelected ? 'ring-2 ring-[#4AB91E]' : ''
                      }`}
                    >
                      {blockControls}
                      <textarea
                        rows={Math.max(2, block.items.length)}
                        value={block.items.join('\n')}
                        onChange={(e) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'list'
                              ? { ...b, items: e.target.value.split('\n') }
                              : b
                          )
                        }
                        className="w-full rounded-lg border border-white/10 bg-[#131110] p-2.5 text-xs text-[#F2EDE8]"
                      />
                    </div>
                  );
                }

                if (block.type === 'spoiler') {
                  return (
                    <div
                      key={block.id}
                      onClick={() => setSelectedBlockId(block.id)}
                      className={`my-6 clear-both rounded-xl border border-[#C4170A]/45 bg-[#C4170A]/10 p-4 ${
                        isSelected ? 'ring-2 ring-[#4AB91E]' : ''
                      }`}
                    >
                      {blockControls}
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#F0715E] mb-2">
                        <ShieldAlert className="h-4 w-4" />
                        <span>Spoiler-Gate (Trennt öffentlichen &amp; versteckten Teil)</span>
                      </div>
                      <input
                        type="text"
                        value={block.title}
                        onChange={(e) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'spoiler' ? { ...b, title: e.target.value } : b
                          )
                        }
                        className="w-full rounded-lg border border-white/15 bg-[#0A0908] px-3 py-1.5 text-xs font-semibold text-[#F2EDE8]"
                      />
                    </div>
                  );
                }

                if (block.type === 'hotspot_map') {
                  return (
                    <div
                      key={block.id}
                      onClick={() => setSelectedBlockId(block.id)}
                      className={`my-6 clear-both rounded-xl border border-white/15 bg-[#0A0908] p-4 ${
                        isSelected ? 'ring-2 ring-[#4AB91E]' : ''
                      }`}
                    >
                      {blockControls}
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5CD62E]">
                          <MapPin className="h-3.5 w-3.5" /> Interaktive Karte eingebettet
                        </span>
                        <select
                          value={block.mapId}
                          onChange={(e) =>
                            updateBlock(block.id, (b) =>
                              b.type === 'hotspot_map' ? { ...b, mapId: e.target.value } : b
                            )
                          }
                          className="rounded-lg border border-white/15 bg-[#131110] px-2.5 py-1 text-xs text-[#F2EDE8]"
                        >
                          {hotspotMaps.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.title}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  );
                }

                if (block.type === 'gallery') {
                  return (
                    <div
                      key={block.id}
                      onClick={() => setSelectedBlockId(block.id)}
                      className={`my-6 clear-both rounded-xl border border-white/15 bg-[#0A0908] p-4 space-y-3 ${
                        isSelected ? 'ring-2 ring-[#4AB91E]' : ''
                      }`}
                    >
                      {blockControls}
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          value={block.title || ''}
                          onChange={(e) =>
                            updateBlock(block.id, (b) =>
                              b.type === 'gallery' ? { ...b, title: e.target.value } : b
                            )
                          }
                          placeholder="Galerie-Titel…"
                          className="bg-transparent font-display italic text-lg font-semibold text-[#F2EDE8] focus:outline-none"
                        />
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
                                        url: '/temp/temp-aap-hero.svg',
                                        label: 'Neues Bild',
                                      },
                                    ],
                                  }
                                : b
                            )
                          }
                          className="rounded-lg border border-white/15 px-2.5 py-1 text-[11px] text-[#5CD62E] cursor-pointer"
                        >
                          + Bild
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {block.items.map((item) => (
                          <div key={item.id} className="rounded-lg border border-white/10 bg-[#131110] p-2 space-y-1.5">
                            <div
                              onClick={() =>
                                setMediaTarget({
                                  kind: 'gallery_item',
                                  blockId: block.id,
                                  itemId: item.id,
                                })
                              }
                              className="aspect-[4/3] overflow-hidden rounded cursor-pointer"
                            >
                              <img
                                src={withBasePath(item.url)}
                                alt={item.label}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                            </div>
                            <input
                              type="text"
                              value={item.label}
                              onChange={(e) =>
                                updateBlock(block.id, (b) =>
                                  b.type === 'gallery'
                                    ? {
                                        ...b,
                                        items: b.items.map((it) =>
                                          it.id === item.id ? { ...it, label: e.target.value } : it
                                        ),
                                      }
                                    : b
                                )
                              }
                              className="w-full rounded bg-[#0A0908] px-1.5 py-0.5 text-[10px] text-[#F2EDE8]"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                }

                return null;
              })}
            </div>

            {/* Right Sticky Infobox Column (Live Preview + Inline Field Edit) */}
            <aside className="space-y-4 lg:sticky lg:top-36">
              {infoboxBlocks.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/15 bg-[#0A0908]/60 p-5 text-center space-y-3">
                  <LayoutList className="mx-auto h-6 w-6 text-[#5CD62E]/70" />
                  <p className="text-xs text-[#F2EDE8]/65">
                    Noch keine Infobox auf dieser Seite.
                  </p>
                  <button
                    type="button"
                    onClick={() => addBlock('infobox')}
                    className="aap-gradient-bg rounded-full px-4 py-1.5 text-xs font-semibold text-white cursor-pointer"
                  >
                    + Infobox hinzufügen
                  </button>
                </div>
              ) : (
                infoboxBlocks.map((box) => (
                  <div key={box.id} className="space-y-3">
                    <InfoboxCard
                      templateName={box.templateName}
                      title={box.title}
                      tabs={box.tabs}
                      fields={box.fields}
                      knownSlugs={knownSlugs}
                      onNavigatePage={() => {}}
                    />

                    {/* Compact Inline Infobox Editor */}
                    <div className="rounded-xl border border-white/10 bg-[#0A0908] p-3.5 space-y-2.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#5CD62E]">Infobox bearbeiten</span>
                        <button
                          type="button"
                          onClick={() => removeBlock(box.id)}
                          className="text-[11px] text-[#F0715E] hover:underline cursor-pointer"
                        >
                          Entfernen
                        </button>
                      </div>
                      <input
                        type="text"
                        value={box.title}
                        onChange={(e) =>
                          updateBlock(box.id, (b) =>
                            b.type === 'infobox' ? { ...b, title: e.target.value } : b
                          )
                        }
                        placeholder="Infobox-Titel…"
                        className="w-full rounded-lg border border-white/15 bg-[#131110] px-2.5 py-1.5 text-xs text-[#F2EDE8]"
                      />
                      {box.tabs.map((tab) => (
                        <div key={tab.id} className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={tab.label}
                            onChange={(e) =>
                              updateBlock(box.id, (b) =>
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
                            className="w-24 rounded border border-white/15 bg-[#131110] px-2 py-1 text-[11px] text-[#F2EDE8]"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setMediaTarget({
                                kind: 'infobox_tab',
                                blockId: box.id,
                                tabId: tab.id,
                              })
                            }
                            className="flex-1 rounded border border-white/15 bg-[#131110] px-2 py-1 text-[11px] text-[#5CD62E] truncate cursor-pointer"
                          >
                            Bild wählen
                          </button>
                        </div>
                      ))}
                      {box.fields.map((fld) => (
                        <div key={fld.id} className="grid grid-cols-[90px_1fr_auto] gap-1">
                          <input
                            type="text"
                            value={fld.key}
                            onChange={(e) =>
                              updateBlock(box.id, (b) =>
                                b.type === 'infobox'
                                  ? {
                                      ...b,
                                      fields: b.fields.map((f) =>
                                        f.id === fld.id ? { ...f, key: e.target.value } : f
                                      ),
                                    }
                                  : b
                              )
                            }
                            className="rounded border border-white/15 bg-[#131110] px-2 py-1 text-[11px] text-[#F2EDE8]"
                          />
                          <input
                            type="text"
                            value={fld.value}
                            onChange={(e) =>
                              updateBlock(box.id, (b) =>
                                b.type === 'infobox'
                                  ? {
                                      ...b,
                                      fields: b.fields.map((f) =>
                                        f.id === fld.id ? { ...f, value: e.target.value } : f
                                      ),
                                    }
                                  : b
                              )
                            }
                            className="rounded border border-white/15 bg-[#131110] px-2 py-1 text-[11px] text-[#F2EDE8]"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateBlock(box.id, (b) =>
                                b.type === 'infobox'
                                  ? {
                                      ...b,
                                      fields: b.fields.filter((f) => f.id !== fld.id),
                                    }
                                  : b
                              )
                            }
                            className="px-1 text-[#F0715E] cursor-pointer"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() =>
                          updateBlock(box.id, (b) =>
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
                        className="text-[11px] font-semibold text-[#5CD62E] hover:underline cursor-pointer"
                      >
                        + Zeile hinzufügen
                      </button>
                    </div>
                  </div>
                ))
              )}
            </aside>
          </div>
        </article>
      )}

      {/* ===================================================================== */}
      {/* MODE 2: CLASSIC STRUCTURED BLOCK CARDS (BAUKASTEN-ANSICHT)            */}
      {/* ===================================================================== */}
      {mode === 'blocks' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 px-1">
            <h3 className="font-display italic text-2xl font-semibold text-[#F2EDE8]">
              Baukasten-Blöcke ({blocks.length})
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['heading', 'Überschrift'],
                  ['paragraph', 'Absatz'],
                  ['callout', 'Zusammenfassung'],
                  ['image', 'Bild'],
                  ['infobox', 'Infobox'],
                  ['gallery', 'Galerie'],
                  ['quote', 'Zitat'],
                  ['list', 'Liste'],
                  ['spoiler', 'Spoiler'],
                  ['hotspot_map', 'Karte'],
                ] as const
              ).map(([bType, bLabel]) => (
                <button
                  key={bType}
                  type="button"
                  onClick={() => addBlock(bType)}
                  className="rounded-lg border border-white/15 bg-[#131110] px-2.5 py-1.5 text-xs text-[#F2EDE8]/85 hover:border-[#4AB91E] hover:text-[#5CD62E] cursor-pointer"
                >
                  + {bLabel}
                </button>
              ))}
            </div>
          </div>

          {blocks.map((block, index) => (
            <div
              key={block.id}
              className="rounded-2xl border border-white/12 bg-[#131110]/94 p-5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#5CD62E]">
                  #{index + 1} · {block.type}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => moveBlock(index, -1)}
                    className="rounded border border-white/10 p-1 text-[#F2EDE8]/70 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={index === blocks.length - 1}
                    onClick={() => moveBlock(index, 1)}
                    className="rounded border border-white/10 p-1 text-[#F2EDE8]/70 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => duplicateBlock(index)}
                    className="rounded border border-white/10 p-1 text-[#F2EDE8]/70 cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeBlock(block.id)}
                    className="rounded border border-white/10 p-1 text-[#F0715E] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {block.type === 'heading' && (
                <div className="flex gap-3">
                  <select
                    value={block.level}
                    onChange={(e) =>
                      updateBlock(block.id, (b) =>
                        b.type === 'heading'
                          ? { ...b, level: Number(e.target.value) as 2 | 3 }
                          : b
                      )
                    }
                    className="rounded-lg border border-white/15 bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8]"
                  >
                    <option value={2}>H2</option>
                    <option value={3}>H3</option>
                  </select>
                  <input
                    type="text"
                    value={block.text}
                    onChange={(e) =>
                      updateBlock(block.id, (b) =>
                        b.type === 'heading' ? { ...b, text: e.target.value } : b
                      )
                    }
                    className="flex-1 rounded-lg border border-white/15 bg-[#0A0908] px-3 py-2 text-sm text-[#F2EDE8]"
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
                          b.type === 'paragraph' ? { ...b, text: `${b.text} **Fett**` } : b
                        )
                      }
                      className="rounded border border-white/15 bg-[#0A0908] px-2 py-1 text-[11px] text-[#F2EDE8] cursor-pointer"
                    >
                      **Fett**
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateBlock(block.id, (b) =>
                          b.type === 'paragraph' ? { ...b, text: `${b.text} *Kursiv*` } : b
                        )
                      }
                      className="rounded border border-white/15 bg-[#0A0908] px-2 py-1 text-[11px] text-[#F2EDE8] cursor-pointer"
                    >
                      *Kursiv*
                    </button>
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() =>
                          setLinkHelperBlockId((cur) =>
                            cur === block.id ? null : block.id
                          )
                        }
                        className="rounded border border-white/15 bg-[#0A0908] px-2 py-1 text-[11px] text-[#5CD62E] cursor-pointer"
                      >
                        [[WikiLink]]
                      </button>
                      {linkHelperBlockId === block.id && (
                        <div className="aap-top-accent absolute top-full left-0 z-30 mt-1 max-h-48 w-56 overflow-y-auto rounded-xl border border-white/15 bg-[#0A0908] p-1 shadow-2xl">
                          {allPages.map((p) => (
                            <button
                              key={p.slug}
                              type="button"
                              onClick={() => {
                                updateBlock(block.id, (b) =>
                                  b.type === 'paragraph'
                                    ? { ...b, text: `${b.text} [[${p.title}]]` }
                                    : b
                                );
                                setLinkHelperBlockId(null);
                              }}
                              className="block w-full truncate rounded px-2 py-1 text-left text-[11px] text-[#F2EDE8] hover:bg-white/10 cursor-pointer"
                            >
                              {p.title}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  <textarea
                    rows={4}
                    value={block.text}
                    onChange={(e) =>
                      updateBlock(block.id, (b) =>
                        b.type === 'paragraph' ? { ...b, text: e.target.value } : b
                      )
                    }
                    className="w-full rounded-xl border border-white/15 bg-[#0A0908] p-3 text-xs leading-relaxed text-[#F2EDE8]"
                  />
                </div>
              )}

              {block.type === 'callout' && (
                <div className="space-y-2">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <select
                      value={block.kind}
                      onChange={(e) =>
                        updateBlock(block.id, (b) =>
                          b.type === 'callout'
                            ? {
                                ...b,
                                kind: e.target.value as 'summary' | 'note' | 'lore',
                              }
                            : b
                        )
                      }
                      className="rounded-lg border border-white/15 bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8]"
                    >
                      <option value="summary">Zusammenfassung</option>
                      <option value="lore">Lore-Kontext</option>
                      <option value="note">Hinweis</option>
                    </select>
                    <input
                      type="text"
                      value={block.title}
                      onChange={(e) =>
                        updateBlock(block.id, (b) =>
                          b.type === 'callout' ? { ...b, title: e.target.value } : b
                        )
                      }
                      placeholder="Box-Titel…"
                      className="sm:col-span-2 rounded-lg border border-white/15 bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8]"
                    />
                  </div>
                  <textarea
                    rows={3}
                    value={block.text}
                    onChange={(e) =>
                      updateBlock(block.id, (b) =>
                        b.type === 'callout' ? { ...b, text: e.target.value } : b
                      )
                    }
                    className="w-full rounded-xl border border-white/15 bg-[#0A0908] p-3 text-xs text-[#F2EDE8]"
                  />
                </div>
              )}

              {block.type === 'image' && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-[140px_1fr]">
                  <div className="aspect-[4/3] overflow-hidden rounded-lg border border-white/15 bg-[#0A0908]">
                    <img
                      src={withBasePath(block.url)}
                      alt={block.alt}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="space-y-2.5 text-xs">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setMediaTarget({ kind: 'image_block', blockId: block.id })
                        }
                        className="aap-gradient-bg rounded-lg px-3 py-1.5 font-semibold text-white cursor-pointer"
                      >
                        Bild aus Mediathek
                      </button>
                      <select
                        value={block.align}
                        onChange={(e) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'image'
                              ? {
                                  ...b,
                                  align: e.target.value as
                                    | 'left'
                                    | 'right'
                                    | 'center'
                                    | 'wide',
                                }
                              : b
                          )
                        }
                        className="rounded-lg border border-white/15 bg-[#0A0908] px-3 py-1.5 text-[#F2EDE8]"
                      >
                        <option value="left">Links umflossen</option>
                        <option value="right">Rechts umflossen</option>
                        <option value="center">Zentriert</option>
                        <option value="wide">Volle Breite</option>
                      </select>
                      {block.align !== 'wide' && (
                        <input
                          type="number"
                          min={140}
                          max={800}
                          step={10}
                          value={block.widthPx || 280}
                          onChange={(e) =>
                            updateBlock(block.id, (b) =>
                              b.type === 'image'
                                ? { ...b, widthPx: Number(e.target.value) }
                                : b
                            )
                          }
                          className="w-24 rounded-lg border border-white/15 bg-[#0A0908] px-2.5 py-1.5 font-mono text-[#F2EDE8]"
                          title="Breite in Pixel"
                        />
                      )}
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
                      className="w-full rounded-lg border border-white/15 bg-[#0A0908] px-3 py-1.5 text-[#F2EDE8]"
                    />
                  </div>
                </div>
              )}

              {block.type === 'quote' && (
                <div className="space-y-2">
                  <textarea
                    rows={2}
                    value={block.text}
                    onChange={(e) =>
                      updateBlock(block.id, (b) =>
                        b.type === 'quote' ? { ...b, text: e.target.value } : b
                      )
                    }
                    className="w-full rounded-lg border border-white/15 bg-[#0A0908] p-2.5 text-xs text-[#F2EDE8]"
                  />
                  <input
                    type="text"
                    value={block.attribution || ''}
                    onChange={(e) =>
                      updateBlock(block.id, (b) =>
                        b.type === 'quote' ? { ...b, attribution: e.target.value } : b
                      )
                    }
                    placeholder="Autor / Quelle…"
                    className="w-full rounded-lg border border-white/15 bg-[#0A0908] px-3 py-1.5 text-xs text-[#F2EDE8]"
                  />
                </div>
              )}

              {block.type === 'list' && (
                <textarea
                  rows={Math.max(3, block.items.length)}
                  value={block.items.join('\n')}
                  onChange={(e) =>
                    updateBlock(block.id, (b) =>
                      b.type === 'list' ? { ...b, items: e.target.value.split('\n') } : b
                    )
                  }
                  className="w-full rounded-lg border border-white/15 bg-[#0A0908] p-2.5 text-xs text-[#F2EDE8]"
                />
              )}

              {block.type === 'hotspot_map' && (
                <select
                  value={block.mapId}
                  onChange={(e) =>
                    updateBlock(block.id, (b) =>
                      b.type === 'hotspot_map' ? { ...b, mapId: e.target.value } : b
                    )
                  }
                  className="rounded-lg border border-white/15 bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8]"
                >
                  {hotspotMaps.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title}
                    </option>
                  ))}
                </select>
              )}

              {block.type === 'spoiler' && (
                <div className="space-y-2">
                  <input
                    type="text"
                    value={block.title}
                    onChange={(e) =>
                      updateBlock(block.id, (b) =>
                        b.type === 'spoiler' ? { ...b, title: e.target.value } : b
                      )
                    }
                    className="w-full rounded-lg border border-white/15 bg-[#0A0908] px-3 py-1.5 text-xs text-[#F2EDE8]"
                  />
                  <input
                    type="text"
                    value={block.warningText}
                    onChange={(e) =>
                      updateBlock(block.id, (b) =>
                        b.type === 'spoiler' ? { ...b, warningText: e.target.value } : b
                      )
                    }
                    className="w-full rounded-lg border border-white/15 bg-[#0A0908] px-3 py-1.5 text-xs text-[#F2EDE8]"
                  />
                </div>
              )}

              {block.type === 'infobox' && (
                <div className="space-y-2 text-xs">
                  <input
                    type="text"
                    value={block.title}
                    onChange={(e) =>
                      updateBlock(block.id, (b) =>
                        b.type === 'infobox' ? { ...b, title: e.target.value } : b
                      )
                    }
                    className="w-full rounded-lg border border-white/15 bg-[#0A0908] px-3 py-1.5 text-[#F2EDE8]"
                  />
                  {block.fields.map((fld: InfoboxField) => (
                    <div key={fld.id} className="grid grid-cols-[140px_1fr] gap-2">
                      <input
                        type="text"
                        value={fld.key}
                        onChange={(e) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'infobox'
                              ? {
                                  ...b,
                                  fields: b.fields.map((f) =>
                                    f.id === fld.id ? { ...f, key: e.target.value } : f
                                  ),
                                }
                              : b
                          )
                        }
                        className="rounded-lg border border-white/15 bg-[#0A0908] px-2.5 py-1 text-[#F2EDE8]"
                      />
                      <input
                        type="text"
                        value={fld.value}
                        onChange={(e) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'infobox'
                              ? {
                                  ...b,
                                  fields: b.fields.map((f) =>
                                    f.id === fld.id ? { ...f, value: e.target.value } : f
                                  ),
                                }
                              : b
                          )
                        }
                        className="rounded-lg border border-white/15 bg-[#0A0908] px-2.5 py-1 text-[#F2EDE8]"
                      />
                    </div>
                  ))}
                </div>
              )}

              {block.type === 'gallery' && (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {block.items.map((item: GalleryItem) => (
                    <div key={item.id} className="rounded-lg border border-white/10 bg-[#0A0908] p-2 space-y-1">
                      <img
                        src={withBasePath(item.url)}
                        alt={item.label}
                        referrerPolicy="no-referrer"
                        onClick={() =>
                          setMediaTarget({
                            kind: 'gallery_item',
                            blockId: block.id,
                            itemId: item.id,
                          })
                        }
                        className="aspect-[4/3] w-full rounded object-cover cursor-pointer"
                      />
                      <input
                        type="text"
                        value={item.label}
                        onChange={(e) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'gallery'
                              ? {
                                  ...b,
                                  items: b.items.map((it) =>
                                    it.id === item.id ? { ...it, label: e.target.value } : it
                                  ),
                                }
                              : b
                          )
                        }
                        className="w-full rounded bg-[#131110] px-1.5 py-0.5 text-[11px] text-[#F2EDE8]"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </section>
      )}

      {/* ===================================================================== */}
      {/* MODE 3: SIMPLIFIED AAP SOURCE CODE EDITOR                             */}
      {/* ===================================================================== */}
      {mode === 'source' && (
        <section className="space-y-4">
          <div className="rounded-2xl border border-white/15 bg-[#131110]/95 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display italic text-xl font-semibold text-[#F2EDE8]">
                  AAP Quellcode-Editor (Einfache Klartext-Syntax ohne HTML)
                </h3>
                <p className="text-[11px] text-[#F2EDE8]/55">
                  Nutze direkt Kurzbefehle für Zusammenfassungen, Karten, positionierte Bilder, Infoboxen und Spoiler.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSourceSplitPreview((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#0A0908] px-3 py-1.5 text-xs text-[#F2EDE8]/85 hover:border-[#4AB91E] cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#5CD62E]" />
                <span>{sourceSplitPreview ? 'Nur Code' : 'Split-Vorschau'}</span>
              </button>
            </div>

            {/* Quick Snippet Buttons */}
            <div className="flex flex-wrap gap-1.5 border-t border-white/10 pt-3">
              <button
                type="button"
                onClick={() =>
                  insertSnippetInSource(
                    '[[zusammenfassung: Kurzüberblick | Wichtigste Fakten dieses Abschnitts in 2 Sätzen.]]'
                  )
                }
                className="rounded-lg border border-white/15 bg-[#0A0908] px-2.5 py-1 text-[11px] font-medium text-[#5CD62E] hover:border-[#4AB91E] cursor-pointer"
              >
                + Zusammenfassung
              </button>
              <button
                type="button"
                onClick={() =>
                  insertSnippetInSource(
                    `[[karte: ${hotspotMaps[0]?.id || 'bad-voslau-map'} | Titel: Schauplatz-Karte]]`
                  )
                }
                className="rounded-lg border border-white/15 bg-[#0A0908] px-2.5 py-1 text-[11px] font-medium text-[#F0715E] hover:border-[#C4170A] cursor-pointer"
              >
                + Interaktive Karte
              </button>
              <button
                type="button"
                onClick={() =>
                  insertSnippetInSource(
                    '[[bild: /temp/temp-aap-hero.svg | position: left | breite: 260 | beschreibung: Beschreibung]]'
                  )
                }
                className="rounded-lg border border-white/15 bg-[#0A0908] px-2.5 py-1 text-[11px] font-medium text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
              >
                + Bild (Links)
              </button>
              <button
                type="button"
                onClick={() =>
                  insertSnippetInSource(
                    '[[bild: /temp/temp-aap-hero.svg | position: right | breite: 260 | beschreibung: Beschreibung]]'
                  )
                }
                className="rounded-lg border border-white/15 bg-[#0A0908] px-2.5 py-1 text-[11px] font-medium text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
              >
                + Bild (Rechts)
              </button>
              <button
                type="button"
                onClick={() =>
                  insertSnippetInSource(
                    '[[infobox: Infobox Charakter\nTitel: Name\ntab: Standard = /temp/temp-rodriguez-haupt.svg | Hauptansicht\nZugehörigkeit: AAP Kollektiv\nStatus: Aktiv\n]]'
                  )
                }
                className="rounded-lg border border-white/15 bg-[#0A0908] px-2.5 py-1 text-[11px] font-medium text-[#5CD62E] hover:border-[#4AB91E] cursor-pointer"
              >
                + Infobox
              </button>
              <button
                type="button"
                onClick={() =>
                  insertSnippetInSource(
                    '[[spoiler: Spoilerwarnung | Ab hier folgen tiefere Details zur Handlung.]]'
                  )
                }
                className="rounded-lg border border-white/15 bg-[#0A0908] px-2.5 py-1 text-[11px] font-medium text-[#F0715E] hover:border-[#C4170A] cursor-pointer"
              >
                + Spoiler-Gate
              </button>
              <button
                type="button"
                onClick={() =>
                  insertSnippetInSource(
                    '[[galerie: grid | Titel: Galerie\n/temp/temp-rodriguez-haupt.svg :: Hauptansicht :: rodriguez-sanchez\n]]'
                  )
                }
                className="rounded-lg border border-white/15 bg-[#0A0908] px-2.5 py-1 text-[11px] font-medium text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
              >
                + Galerie
              </button>
              <button
                type="button"
                onClick={() => insertSnippetInSource('[[Anderson|Anderson]]')}
                className="rounded-lg border border-white/15 bg-[#0A0908] px-2.5 py-1 text-[11px] font-medium text-[#5CD62E] hover:border-[#4AB91E] cursor-pointer"
              >
                + Wiki-Link
              </button>
            </div>
          </div>

          <div
            className={`grid grid-cols-1 gap-4 ${
              sourceSplitPreview ? 'lg:grid-cols-2' : ''
            }`}
          >
            <textarea
              ref={sourceTextareaRef}
              rows={26}
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              spellCheck={false}
              className="w-full rounded-2xl border border-white/15 bg-[#0A0908] p-5 font-mono text-xs leading-relaxed text-[#F2EDE8] focus:border-[#4AB91E] focus:outline-none"
            />

            {sourceSplitPreview && parsedSourcePreview && (
              <div className="max-h-[640px] overflow-y-auto rounded-2xl border border-white/12 bg-[#131110]/94 p-6 space-y-4">
                <div className="border-b border-white/10 pb-3">
                  <span className="text-[10px] font-semibold uppercase tracking-widest text-[#5CD62E]">
                    Live-Vorschau · {parsedSourcePreview.blocks.length} erkannte Blöcke
                  </span>
                  <h3 className="mt-1 font-display italic text-2xl font-semibold text-[#F2EDE8]">
                    {parsedSourcePreview.title || 'Unbenannte Seite'}
                  </h3>
                </div>
                <div className="flow-root space-y-3 text-xs text-[#F2EDE8]/85">
                  {parsedSourcePreview.blocks.map((b) => {
                    if (b.type === 'heading') {
                      return (
                        <p key={b.id} className="font-display italic text-lg font-semibold text-[#F2EDE8] pt-2">
                          {b.text}
                        </p>
                      );
                    }
                    if (b.type === 'paragraph') {
                      return (
                        <p key={b.id} className="leading-relaxed">
                          <InlineWikiText
                            text={b.text}
                            knownSlugs={knownSlugs}
                            onNavigatePage={() => {}}
                          />
                        </p>
                      );
                    }
                    if (b.type === 'callout') {
                      return (
                        <div key={b.id} className="rounded-lg border border-[#4AB91E]/35 bg-[#4AB91E]/10 p-3">
                          <p className="font-semibold text-[#5CD62E]">{b.title}</p>
                          <p className="mt-1">{b.text}</p>
                        </div>
                      );
                    }
                    if (b.type === 'image') {
                      return (
                        <div
                          key={b.id}
                          style={{ width: b.widthPx ? `${Math.min(b.widthPx, 220)}px` : '180px' }}
                          className={`rounded-lg border border-white/10 bg-[#0A0908] p-2 ${
                            b.align === 'left'
                              ? 'float-left mr-3 mb-2'
                              : b.align === 'right'
                              ? 'float-right ml-3 mb-2'
                              : ''
                          }`}
                        >
                          <img
                            src={withBasePath(b.url)}
                            alt={b.alt}
                            referrerPolicy="no-referrer"
                            className="aspect-[4/3] w-full rounded object-cover"
                          />
                          {b.caption && (
                            <p className="mt-1 text-[10px] text-[#F2EDE8]/65">{b.caption}</p>
                          )}
                        </div>
                      );
                    }
                    if (b.type === 'hotspot_map') {
                      return (
                        <div key={b.id} className="clear-both rounded-lg border border-[#F0715E]/40 bg-[#C4170A]/10 p-3 text-[#F0715E]">
                          Karte: {b.title || b.mapId}
                        </div>
                      );
                    }
                    if (b.type === 'spoiler') {
                      return (
                        <div key={b.id} className="clear-both rounded-lg border border-[#C4170A]/40 bg-[#C4170A]/10 p-3 text-[#F0715E]">
                          Spoiler-Gate: {b.title}
                        </div>
                      );
                    }
                    if (b.type === 'infobox') {
                      return (
                        <div key={b.id} className="clear-both rounded-lg border border-white/15 bg-[#0A0908] p-3">
                          <p className="font-semibold text-[#5CD62E]">Infobox: {b.title}</p>
                          <p className="text-[11px] text-[#F2EDE8]/55">
                            {b.tabs.length} Bild-Tabs · {b.fields.length} Felder
                          </p>
                        </div>
                      );
                    }
                    return (
                      <div key={b.id} className="rounded border border-white/10 p-2 text-[#F2EDE8]/60">
                        [{b.type}]
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Modals */}
      <MediaPickerModal
        isOpen={mediaTarget !== null}
        selectedUrl={
          mediaTarget?.kind === 'page_background'
            ? background.imageUrl
            : mediaTarget?.kind === 'featured_image'
            ? featuredImage
            : undefined
        }
        onClose={() => setMediaTarget(null)}
        onSelect={handleMediaSelect}
      />

      <WikitextImportModal
        isOpen={wikitextModalOpen}
        onClose={() => setWikitextModalOpen(false)}
        onImport={handleWikitextImport}
      />
    </div>
  );
}
