'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BackgroundGradientVariant,
  BackgroundPatternType,
  CustomGraphEdge,
  CustomGraphNode,
  GalleryGridFormat,
  GalleryItem,
  HotspotMap,
  HotspotSpot,
  ImageAspectRatio,
  ImageFitMode,
  InfoboxTemplate,
  PageEditPresence,
  PageTypeDefinition,
  TableBlockScale,
  TableBlockWidth,
  TableCellAlign,
  WikiBlock,
  WikiCategory,
  WikiPage,
  WikiPageBackground,
  WikiPageColorScheme,
  WikiPageType,
  WikiTocPosition,
} from '@/types/wiki';
import { DEFAULT_PAGE_TYPES } from '@/lib/site-config';
import { slugifyTitle } from '@/lib/slug';
import { withBasePath } from '@/lib/assets';
import { useWikiAuth } from '@/lib/auth-context';
import { MediaPickerModal } from './MediaPickerModal';
import { SelectionFormattingPopover } from './SelectionFormattingPopover';
import { WikitextImportModal } from './WikitextImportModal';
import { ImportedWikitextResult } from '@/lib/wikitext-importer';
import { parseAapSourceToPage, serializePageToAapSource } from '@/lib/aap-source';
import { InlineWikiText, RichBoxContent } from '@/lib/inline-markup';
import { InfoboxCard } from './InfoboxCard';
import { WikiImage } from './WikiImage';
import {
  AlertTriangle,
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BarChart3,
  Bold,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Clock,
  Code2,
  Copy,
  Eye,
  FileCode2,
  FolderOpen,
  GripVertical,
  Heading1,
  Heading2,
  Heading3,
  Heading4,
  Image as ImageIcon,
  Images,
  Italic,
  Layers,
  LayoutList,
  Link as LinkIcon,
  List,
  ListOrdered,
  ListTree,
  MapPin,
  Maximize2,
  Network,
  Palette,
  Plus,
  Quote,
  RotateCw,
  Save,
  Search,
  Settings2,
  ShieldAlert,
  Sparkles,
  Table as TableIcon,
  Trash2,
  Video as VideoIcon,
  Music,
  X,
  ZoomIn,
  ZoomOut,
  RotateCcw,
} from 'lucide-react';

interface BlockEditorProps {
  initialPage: WikiPage;
  isNewPage: boolean;
  allPages: WikiPage[];
  categories: WikiCategory[];
  pageTypes?: PageTypeDefinition[];
  templates: InfoboxTemplate[];
  hotspotMaps: HotspotMap[];
  canDelete?: boolean;
  activeOtherEditors?: PageEditPresence[];
  onSave: (page: WikiPage, revisionNote: string) => void;
  onDelete?: (slug: string) => void;
  onCancel: () => void;
  onPreviewBackground?: (bg?: WikiPageBackground) => void;
  onPreviewColorScheme?: (scheme?: WikiPageColorScheme) => void;
}

type EditorMode = 'visual' | 'blocks' | 'source';

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

const TEXT_COLOR_SWATCHES = [
  { name: 'Smaragdgrün', hex: '#4AB91E' },
  { name: 'Blutrot', hex: '#C4170A' },
  { name: 'Korallenrot', hex: '#F0715E' },
  { name: 'Gold', hex: '#F59E0B' },
  { name: 'Himmelblau', hex: '#38BDF8' },
  { name: 'Violett', hex: '#A855F7' },
  { name: 'Rosa', hex: '#EC4899' },
  { name: 'Weiß', hex: '#FFFFFF' },
];

const GRADIENT_PRESETS: {
  name: string;
  color: string;
  secondaryColor: string;
}[] = [
  { name: 'Blutrot & Smaragd', color: '#2A0B0A', secondaryColor: '#0E2411' },
  { name: 'Bad Vöslau Tiefe', color: '#0C1814', secondaryColor: '#24140B' },
  { name: 'GP Tower Bernstein', color: '#2B1609', secondaryColor: '#1E0B0B' },
  { name: 'Voidmirror Schatten', color: '#1B0D18', secondaryColor: '#0C1B1A' },
];

const GRADIENT_VARIANTS: { id: BackgroundGradientVariant; label: string }[] = [
  { id: 'radial-aura', label: 'Strahlende Aura' },
  { id: 'diagonal-split', label: 'Diagonal-Schnitt' },
  { id: 'conic-vortex', label: 'Wirbel-Spektrum' },
  { id: 'mesh-duo', label: 'Quad-Nebel' },
  { id: 'aurora-waves', label: 'Aurora-Wellen' },
  { id: 'duotone-horizon', label: 'Horizont-Split' },
];

const PATTERN_OPTIONS: { id: BackgroundPatternType; label: string }[] = [
  { id: 'none', label: 'Kein Muster' },
  { id: 'dots', label: 'Punkte' },
  { id: 'grid', label: 'Karo-Netz' },
  { id: 'diagonal-stripes', label: 'Schrägstreifen' },
  { id: 'hex', label: 'Kristall-Gitter' },
];

const PAGE_COLOR_PRESETS: {
  id: string;
  name: string;
  canvasColor: string;
  surfaceColor: string;
  panelBorderColor: string;
  textColor: string;
  linkColor: string;
  missingLinkColor: string;
  accentPrimary: string;
  accentSecondary: string;
}[] = [
  {
    id: 'blood-emerald',
    name: 'Blutrot & Smaragd',
    canvasColor: '#0A0908',
    surfaceColor: '#131110',
    panelBorderColor: '#1F1B18',
    textColor: '#F2EDE8',
    linkColor: '#5CD62E',
    missingLinkColor: '#F0715E',
    accentPrimary: '#C4170A',
    accentSecondary: '#4AB91E',
  },
  {
    id: 'bad-voslau',
    name: 'Bad Vöslau Tiefe',
    canvasColor: '#07120E',
    surfaceColor: '#0E1C17',
    panelBorderColor: '#163329',
    textColor: '#E9F5EF',
    linkColor: '#34D399',
    missingLinkColor: '#FB7185',
    accentPrimary: '#B8321A',
    accentSecondary: '#34D399',
  },
  {
    id: 'gp-tower',
    name: 'GP Tower Bernstein',
    canvasColor: '#140B06',
    surfaceColor: '#1E110A',
    panelBorderColor: '#3B2314',
    textColor: '#F6EDE2',
    linkColor: '#FBBF24',
    missingLinkColor: '#F87171',
    accentPrimary: '#EA580C',
    accentSecondary: '#F59E0B',
  },
  {
    id: 'void-crimson',
    name: 'Obsidian & Violett',
    canvasColor: '#0B0812',
    surfaceColor: '#14101F',
    panelBorderColor: '#291E40',
    textColor: '#F1ECF9',
    linkColor: '#C084FC',
    missingLinkColor: '#F43F5E',
    accentPrimary: '#DC2626',
    accentSecondary: '#A855F7',
  },
];

type MediaTarget =
  | { kind: 'page_background' }
  | { kind: 'featured_image' }
  | { kind: 'image_block'; blockId: string }
  | { kind: 'video_block'; blockId: string }
  | { kind: 'audio_block'; blockId: string }
  | { kind: 'infobox_tab'; blockId: string; tabId: string }
  | { kind: 'gallery_item'; blockId: string; itemId: string }
  | { kind: 'custom_map_image'; blockId: string }
  | { kind: 'timeline_entry_image'; blockId: string; entryId: string }
  | null;

interface ActiveFieldRef {
  element: HTMLInputElement | HTMLTextAreaElement;
  getValue: () => string;
  setValue: (nextVal: string) => void;
}

export function BlockEditor({
  initialPage,
  isNewPage,
  allPages,
  categories,
  pageTypes,
  templates,
  hotspotMaps,
  canDelete = false,
  activeOtherEditors,
  onSave,
  onDelete,
  onCancel,
  onPreviewBackground,
  onPreviewColorScheme,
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
  const [colorScheme, setColorScheme] = useState<WikiPageColorScheme>(
    initialPage.colorScheme || {
      enabled: false,
      presetId: 'blood-emerald',
      canvasColor: '#0A0908',
      surfaceColor: '#131110',
      panelBorderColor: '#1F1B18',
      textColor: '#F2EDE8',
      linkColor: '#5CD62E',
      missingLinkColor: '#F0715E',
      accentPrimary: '#C4170A',
      accentSecondary: '#4AB91E',
    }
  );
  const [tocPosition, setTocPosition] = useState<WikiTocPosition>(
    initialPage.tocPosition || 'inline'
  );
  const [recommendedSlugs, setRecommendedSlugs] = useState<string[]>(
    initialPage.recommendedSlugs || []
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

  // Selection formatting & UI states
  const activeFieldRef = useRef<ActiveFieldRef | null>(null);
  const [customTextColor, setCustomTextColor] = useState('#4AB91E');
  const [colorPickerOpen, setColorPickerOpen] = useState(false);
  const [toolbarLinkDropdownOpen, setToolbarLinkDropdownOpen] = useState(false);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);

  // Drag & Drop gallery item state
  const [dragGalleryState, setDragGalleryState] = useState<{
    blockId: string;
    itemId: string;
  } | null>(null);

  // Per-page hotspot map pin placement & zoom/pan state
  const [placingPinBlockId, setPlacingPinBlockId] = useState<string | null>(null);
  const [customMapZooms, setCustomMapZooms] = useState<Record<string, number>>({});
  const [customMapPans, setCustomMapPans] = useState<Record<string, { x: number; y: number }>>({});
  const [draggingMapBlockId, setDraggingMapBlockId] = useState<string | null>(null);
  const customMapPanDragRef = useRef<{
    blockId: string;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);
  const customMapLayerRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [mediaTarget, setMediaTarget] = useState<MediaTarget>(null);
  const [wikitextModalOpen, setWikitextModalOpen] = useState(false);
  const [linkHelperBlockId, setLinkHelperBlockId] = useState<string | null>(null);
  const [linkDropdownTab, setLinkDropdownTab] = useState<'pages' | 'categories'>('pages');
  const [linkDropdownQuery, setLinkDropdownQuery] = useState('');

  const knownSlugs = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of allPages) {
      map.set(p.slug, p.title);
      const titleAlias = slugifyTitle(p.title);
      if (titleAlias && !map.has(titleAlias)) map.set(titleAlias, p.title);
      const slugAlias = slugifyTitle(p.slug);
      if (slugAlias && !map.has(slugAlias)) map.set(slugAlias, p.title);
    }
    return map;
  }, [allPages]);

  const { knownCategoriesMap, availableCategoryNames } = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) {
      if (c.name.trim()) map.set(slugifyTitle(c.name), c.name.trim());
    }
    for (const p of allPages) {
      for (const cat of p.categories) {
        const clean = cat.trim();
        const s = slugifyTitle(clean);
        if (s && !map.has(s)) map.set(s, clean);
      }
    }
    const list = Array.from(new Set(map.values())).sort((a, b) =>
      a.localeCompare(b, 'de', { sensitivity: 'base' })
    );
    return { knownCategoriesMap: map, availableCategoryNames: list };
  }, [categories, allPages]);

  const initialSourceSnapshot = useMemo(
    () => serializePageToAapSource(initialPage),
    [initialPage]
  );

  const initialSerializedSnapshot = useMemo(
    () =>
      JSON.stringify({
        title: initialPage.title,
        subtitle: initialPage.subtitle,
        summary: initialPage.summary,
        pageType: initialPage.pageType,
        status: initialPage.status,
        categories: initialPage.categories,
        featuredImage: initialPage.featuredImage || '',
        background: initialPage.background || { mode: 'default' },
        colorScheme: initialPage.colorScheme?.enabled ? initialPage.colorScheme : null,
        tocPosition: initialPage.tocPosition || 'inline',
        recommendedSlugs: (initialPage.recommendedSlugs || []).filter(Boolean).slice(0, 4),
        blocks: initialPage.blocks,
      }),
    [initialPage]
  );

  const isDirty = useMemo(() => {
    if (isNewPage) {
      return Boolean(title.trim() || summary.trim() || blocks.length > 0);
    }
    if (mode === 'source') {
      return sourceText !== initialSourceSnapshot;
    }
    const currentSnapshot = JSON.stringify({
      title,
      subtitle,
      summary,
      pageType,
      status,
      categories: selectedCategories,
      featuredImage,
      background,
      colorScheme: colorScheme.enabled ? colorScheme : null,
      tocPosition,
      recommendedSlugs: recommendedSlugs.filter(Boolean).slice(0, 4),
      blocks,
    });
    return currentSnapshot !== initialSerializedSnapshot;
  }, [
    isNewPage,
    mode,
    sourceText,
    initialSourceSnapshot,
    title,
    subtitle,
    summary,
    pageType,
    status,
    selectedCategories,
    featuredImage,
    background,
    colorScheme,
    tocPosition,
    recommendedSlugs,
    blocks,
    initialSerializedSnapshot,
  ]);

  const autosaveKey = useMemo(
    () =>
      isNewPage
        ? 'aap_editor_autosave_new_draft'
        : `aap_editor_autosave_${initialPage.slug}`,
    [isNewPage, initialPage.slug]
  );

  type EditorAutosavePayload = {
    savedAt: string;
    mode: EditorMode;
    title: string;
    subtitle: string;
    summary: string;
    pageType: WikiPageType;
    status: 'published' | 'draft';
    categories: string[];
    featuredImage: string;
    background: WikiPageBackground;
    colorScheme: WikiPageColorScheme;
    tocPosition: WikiTocPosition;
    recommendedSlugs: string[];
    blocks: WikiBlock[];
    sourceText: string;
    revisionNote: string;
  };

  const [pendingAutosave, setPendingAutosave] = useState<EditorAutosavePayload | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = window.localStorage.getItem(autosaveKey);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as EditorAutosavePayload;
      if (!parsed || typeof parsed.savedAt !== 'string' || !Array.isArray(parsed.blocks)) {
        return null;
      }
      if (isNewPage) {
        if (!parsed.title?.trim() && !parsed.summary?.trim() && parsed.blocks.length === 0) {
          return null;
        }
        return parsed;
      }
      const savedSnapshot = JSON.stringify({
        title: parsed.title,
        subtitle: parsed.subtitle,
        summary: parsed.summary,
        pageType: parsed.pageType,
        status: parsed.status,
        categories: parsed.categories,
        featuredImage: parsed.featuredImage || '',
        background: parsed.background || { mode: 'default' },
        colorScheme: parsed.colorScheme?.enabled ? parsed.colorScheme : null,
        tocPosition: parsed.tocPosition || 'inline',
        recommendedSlugs: (parsed.recommendedSlugs || []).filter(Boolean).slice(0, 4),
        blocks: parsed.blocks,
      });
      if (savedSnapshot === initialSerializedSnapshot) return null;
      return parsed;
    } catch {
      return null;
    }
  });
  const [lastAutosavedAt, setLastAutosavedAt] = useState<string | null>(null);

  const buildAutosavePayloadRef = useRef<() => EditorAutosavePayload>(() => ({
    savedAt: new Date().toISOString(),
    mode: 'visual',
    title: '',
    subtitle: '',
    summary: '',
    pageType: 'character',
    status: 'published',
    categories: [],
    featuredImage: '',
    background: { mode: 'default' },
    colorScheme: {
      enabled: false,
      presetId: 'blood-emerald',
      canvasColor: '#0A0908',
      surfaceColor: '#131110',
      panelBorderColor: '#1F1B18',
      textColor: '#F2EDE8',
      linkColor: '#5CD62E',
      missingLinkColor: '#F0715E',
      accentPrimary: '#C4170A',
      accentSecondary: '#4AB91E',
    },
    tocPosition: 'inline',
    recommendedSlugs: [],
    blocks: [],
    sourceText: '',
    revisionNote: '',
  }));

  useEffect(() => {
    buildAutosavePayloadRef.current = () => ({
      savedAt: new Date().toISOString(),
      mode,
      title,
      subtitle,
      summary,
      pageType,
      status,
      categories: selectedCategories,
      featuredImage,
      background,
      colorScheme,
      tocPosition,
      recommendedSlugs,
      blocks,
      sourceText,
      revisionNote,
    });
  }, [
    mode,
    title,
    subtitle,
    summary,
    pageType,
    status,
    selectedCategories,
    featuredImage,
    background,
    colorScheme,
    tocPosition,
    recommendedSlugs,
    blocks,
    sourceText,
    revisionNote,
  ]);

  useEffect(() => {
    if (!isDirty || pendingAutosave) return;
    const timer = window.setTimeout(() => {
      try {
        const payload = buildAutosavePayloadRef.current();
        window.localStorage.setItem(autosaveKey, JSON.stringify(payload));
        setLastAutosavedAt(payload.savedAt);
      } catch {
        // Ignore storage quota errors
      }
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [
    isDirty,
    pendingAutosave,
    autosaveKey,
    mode,
    title,
    subtitle,
    summary,
    pageType,
    status,
    selectedCategories,
    featuredImage,
    background,
    colorScheme,
    tocPosition,
    recommendedSlugs,
    blocks,
    sourceText,
    revisionNote,
  ]);

  useEffect(() => {
    if (!isDirty || pendingAutosave) return;
    const flushNow = () => {
      try {
        const payload = buildAutosavePayloadRef.current();
        window.localStorage.setItem(autosaveKey, JSON.stringify(payload));
      } catch {
        // Ignore
      }
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') flushNow();
    };
    window.addEventListener('pagehide', flushNow);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('pagehide', flushNow);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isDirty, pendingAutosave, autosaveKey]);

  const clearAutosave = () => {
    try {
      window.localStorage.removeItem(autosaveKey);
    } catch {
      // Ignore
    }
    setPendingAutosave(null);
    setLastAutosavedAt(null);
  };

  const restorePendingAutosave = () => {
    if (!pendingAutosave) return;
    setTitle(pendingAutosave.title);
    setSubtitle(pendingAutosave.subtitle);
    setSummary(pendingAutosave.summary);
    setPageType(pendingAutosave.pageType);
    setStatus(pendingAutosave.status);
    setSelectedCategories(pendingAutosave.categories);
    setFeaturedImage(pendingAutosave.featuredImage);
    setBackground(pendingAutosave.background || { mode: 'default' });
    setColorScheme(pendingAutosave.colorScheme);
    setTocPosition(pendingAutosave.tocPosition || 'inline');
    setRecommendedSlugs(pendingAutosave.recommendedSlugs || []);
    setBlocks(pendingAutosave.blocks);
    setSourceText(pendingAutosave.sourceText || '');
    setRevisionNote(pendingAutosave.revisionNote || revisionNote);
    setMode(pendingAutosave.mode || 'visual');
    setLastAutosavedAt(pendingAutosave.savedAt);
    setPendingAutosave(null);
  };

  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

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

  useEffect(() => {
    if (onPreviewColorScheme) {
      onPreviewColorScheme(colorScheme.enabled ? colorScheme : undefined);
    }
    return () => {
      if (onPreviewColorScheme) {
        onPreviewColorScheme(undefined);
      }
    };
  }, [colorScheme, onPreviewColorScheme]);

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
    colorScheme: colorScheme.enabled ? colorScheme : undefined,
    tocPosition,
    recommendedSlugs: recommendedSlugs.some(Boolean)
      ? recommendedSlugs.slice(0, 4)
      : undefined,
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
        colorScheme: colorScheme.enabled ? colorScheme : undefined,
        tocPosition,
      });
      setTitle(parsed.title);
      setSubtitle(parsed.subtitle);
      setSummary(parsed.summary);
      setPageType(parsed.pageType);
      setStatus(parsed.status);
      setSelectedCategories(parsed.categories);
      setFeaturedImage(parsed.featuredImage || '');
      if (parsed.colorScheme) {
        setColorScheme(parsed.colorScheme);
      } else {
        setColorScheme((prev) => ({ ...prev, enabled: false }));
      }
      setTocPosition(parsed.tocPosition || 'inline');
      setBlocks(parsed.blocks);
    }
    setMode(nextMode);
  };

  const registerActiveField = (
    element: HTMLInputElement | HTMLTextAreaElement,
    getValue: () => string,
    setValue: (nextVal: string) => void
  ) => {
    activeFieldRef.current = { element, getValue, setValue };
  };

  const applySelectionTransform = (
    transform: (selected: string) => string,
    fallbackToken?: string
  ) => {
    const active = activeFieldRef.current;
    if (active && document.contains(active.element)) {
      const el = active.element;
      const val = el.value;
      const start = el.selectionStart ?? val.length;
      const end = el.selectionEnd ?? val.length;
      const selected = val.slice(start, end);
      const replacement = transform(selected || 'Text');
      const nextVal = val.slice(0, start) + replacement + val.slice(end);
      active.setValue(nextVal);
      requestAnimationFrame(() => {
        if (document.contains(el)) {
          el.focus();
          const cursorPos = start + replacement.length;
          el.setSelectionRange(start, cursorPos);
        }
      });
      return;
    }

    if (fallbackToken) {
      appendInlineTokenToSelectedOrLast(fallbackToken);
    }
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
      level?: 1 | 2 | 3 | 4;
      align?: 'left' | 'right' | 'center' | 'wide';
      calloutKind?: 'summary' | 'note' | 'lore';
    }
  ) => {
    let created: WikiBlock;
    switch (type) {
      case 'heading': {
        const lvl = options?.level || 2;
        created = {
          id: uid('h'),
          type: 'heading',
          level: lvl,
          text:
            lvl === 1
              ? 'Hauptkapitel'
              : lvl === 2
              ? 'Neuer Abschnitt'
              : lvl === 3
              ? 'Unterabschnitt'
              : 'Detail-Unterpunkt',
        };
        break;
      }
      case 'paragraph':
        created = { id: uid('p'), type: 'paragraph', text: 'Neuer Absatz...' };
        break;
      case 'quote':
        created = { id: uid('quote'), type: 'quote', text: 'Zitat...', attribution: '' };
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
          text: 'Kernaussagen dieses Artikels kompakt zusammengefasst...',
          collapsedByDefault: options?.calloutKind !== 'note',
        };
        break;
      case 'image':
        created = {
          id: uid('img'),
          type: 'image',
          url: '/temp/temp-aap-hero.svg',
          alt: title || 'Archiv-Abbildung',
          caption: 'TEMP-ARTWORK',
          align: options?.align || 'center',
          widthPx: options?.align === 'wide' ? undefined : 320,
          wrapText: false,
          fitMode: 'cover',
          aspectRatio: options?.align === 'wide' ? '16:9' : '4:3',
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
          widthPx: 320,
          imageDisplayMode: 'fit-frame',
        };
        break;
      }
      case 'spoiler':
        created = {
          id: uid('spoiler'),
          type: 'spoiler',
          title: 'Spoilerwarnung: Weiterführende Lore aufdecken',
          warningText:
            'Der folgende Abschnitt enthält tiefgehende Enthüllungen zu Handlung und geheimen Hintergründen.',
        };
        break;
      case 'hotspot_map':
        created = {
          id: uid('map'),
          type: 'hotspot_map',
          mapId: hotspotMaps[0]?.id || 'oberwelt-map',
          mapMode: 'global',
          title: hotspotMaps[0]?.title || 'Interaktive Schauplatz-Karte',
          customMap: {
            id: uid('cmap'),
            title: 'Seiten-Karte',
            description: 'Eigene interaktive Karte für diesen Artikel',
            imageUrl: '/temp/temp-bad-voslau-map.svg',
            spots: [],
            updatedAt: new Date().toISOString(),
          },
        };
        break;
      case 'stats':
        created = {
          id: uid('stats'),
          type: 'stats',
          title: 'Fähigkeiten & Werte',
          items: [
            { id: uid('st'), label: 'Kampfstärke', value: 80, max: 100, note: 'Im Nahkampf' },
            { id: uid('st'), label: 'Taktik & Intellekt', value: 65, max: 100 },
          ],
        };
        break;
      case 'timeline':
        created = {
          id: uid('tl'),
          type: 'timeline',
          title: 'Chronik & Wendepunkte',
          layout: 'vertical',
          entries: [
            {
              id: uid('tle'),
              era: 'Phase I',
              title: 'Schlüsselereignis',
              detail: 'Beschreibung dieses Ereignisses...',
              accentColor: '#4AB91E',
            },
          ],
        };
        break;
      case 'tabs':
        created = {
          id: uid('tabs'),
          type: 'tabs',
          title: 'Sektionen im Überblick',
          tabs: [
            {
              id: uid('tb'),
              label: 'Erste Ära',
              heading: 'Hintergrund',
              body: 'Inhalt für den ersten Reiter...',
            },
            {
              id: uid('tb'),
              label: 'Gegenwart',
              heading: 'Aktueller Stand',
              body: 'Inhalt für den zweiten Reiter...',
            },
          ],
        };
        break;
      case 'lore_graph': {
        const n1 = uid('gn');
        const n2 = uid('gn');
        created = {
          id: uid('lg'),
          type: 'lore_graph',
          title: 'Beziehungs-Graph',
          heightPx: 360,
          nodes: [
            { id: n1, label: title || 'Fokus', color: '#C4170A', x: 30, y: 50 },
            { id: n2, label: 'Verbündeter', color: '#4AB91E', x: 70, y: 50 },
          ],
          edges: [
            {
              id: uid('ge'),
              sourceId: n1,
              targetId: n2,
              label: 'Verbindung',
              color: '#5CD62E',
              dashed: false,
            },
          ],
        };
        break;
      }
      case 'video':
        created = {
          id: uid('vid'),
          type: 'video',
          url: '',
          title: 'Videoaufnahme',
          caption: '',
          align: options?.align || 'center',
          widthPx: 480,
          loop: false,
          muted: false,
          autoplay: false,
        };
        break;
      case 'audio':
        created = {
          id: uid('aud'),
          type: 'audio',
          url: '',
          title: 'Audiotrack',
          artist: 'Kollektiv',
          caption: '',
          align: options?.align || 'center',
          widthPx: 480,
          loop: false,
        };
        break;
      case 'table':
        created = {
          id: uid('tbl'),
          type: 'table',
          title: 'Übersichtstabelle',
          headers: ['Bezeichnung', 'Kategorie / Bereich', 'Status'],
          rows: [
            ['Eintrag 1', 'Details...', 'Aktiv'],
            ['Eintrag 2', 'Details...', 'Unbekannt'],
          ],
          hasHeaderRow: true,
          highlightFirstCol: false,
          striped: true,
          bordered: true,
          scale: 'md',
          widthMode: 'full',
          widthPercent: 100,
          align: 'center',
          colAligns: ['left', 'left', 'left'],
        };
        break;
    }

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
        (b) =>
          b.id === selectedBlockId &&
          (b.type === 'paragraph' || b.type === 'quote' || b.type === 'callout' || b.type === 'heading')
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
      if (
        b.type === 'paragraph' ||
        b.type === 'quote' ||
        b.type === 'callout' ||
        b.type === 'heading'
      ) {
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
    } else if (mediaTarget.kind === 'video_block') {
      updateBlock(mediaTarget.blockId, (b) =>
        b.type === 'video'
          ? { ...b, url: asset.url, title: asset.title, caption: asset.caption || asset.title }
          : b
      );
    } else if (mediaTarget.kind === 'audio_block') {
      updateBlock(mediaTarget.blockId, (b) =>
        b.type === 'audio'
          ? { ...b, url: asset.url, title: asset.title, caption: asset.caption || asset.title }
          : b
      );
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
    } else if (mediaTarget.kind === 'custom_map_image') {
      updateBlock(mediaTarget.blockId, (b) =>
        b.type === 'hotspot_map'
          ? {
              ...b,
              mapMode: 'custom',
              customMap: {
                ...(b.customMap || {
                  id: uid('cmap'),
                  title: b.title || 'Seiten-Karte',
                  description: '',
                  imageUrl: asset.url,
                  spots: [],
                  updatedAt: new Date().toISOString(),
                }),
                imageUrl: asset.url,
                updatedAt: new Date().toISOString(),
              },
            }
          : b
      );
    } else if (mediaTarget.kind === 'timeline_entry_image') {
      updateBlock(mediaTarget.blockId, (b) =>
        b.type === 'timeline'
          ? {
              ...b,
              entries: b.entries.map((en) =>
                en.id === mediaTarget.entryId
                  ? {
                      ...en,
                      imageUrl: asset.url,
                      imageCaption: en.imageCaption || asset.caption || asset.title,
                    }
                  : en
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
    const nextSubtitle =
      result.subtitle && (!subtitle.trim() || isNewPage) ? result.subtitle : subtitle;
    const nextSummary =
      result.summary && (!summary.trim() || isNewPage) ? result.summary : summary;
    const nextType = result.pageType && isNewPage ? result.pageType : pageType;
    const nextCats =
      result.categories.length > 0
        ? Array.from(new Set([...selectedCategories, ...result.categories]))
        : selectedCategories;
    const nextBlocks =
      importMode === 'replace' ? result.blocks : [...blocks, ...result.blocks];

    setTitle(nextTitle);
    setSubtitle(nextSubtitle);
    setSummary(nextSummary);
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
    let effectiveColorScheme = colorScheme.enabled ? colorScheme : undefined;
    let effectiveTocPosition: WikiTocPosition = tocPosition;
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
        colorScheme: effectiveColorScheme,
        tocPosition: effectiveTocPosition,
      });
      effectiveTitle = parsed.title;
      effectiveSubtitle = parsed.subtitle;
      effectiveSummary = parsed.summary;
      effectivePageType = parsed.pageType;
      effectiveStatus = parsed.status;
      effectiveCategories = parsed.categories;
      effectiveFeaturedImage = parsed.featuredImage || '';
      effectiveColorScheme = parsed.colorScheme;
      effectiveTocPosition = parsed.tocPosition || 'inline';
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
            colorScheme: initialPage.colorScheme,
            tocPosition: initialPage.tocPosition,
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
            colorScheme: effectiveColorScheme,
            tocPosition: effectiveTocPosition,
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
      colorScheme: effectiveColorScheme,
      tocPosition: effectiveTocPosition,
      recommendedSlugs: recommendedSlugs.some(Boolean)
        ? recommendedSlugs.slice(0, 4)
        : undefined,
      blocks: effectiveBlocks,
      updatedAt: new Date().toISOString(),
      revisions: snapshot,
    };

    clearAutosave();
    onSave(updatedPage, finalNote);
  };

  const handleRequestCancel = () => {
    if (isDirty) {
      setConfirmDiscardOpen(true);
    } else {
      clearAutosave();
      onCancel();
    }
  };

  // Edge-drag horizontal resize helper for Infoboxes and Images
  const startEdgeResize = (
    e: React.PointerEvent<HTMLDivElement>,
    initialWidth: number,
    minW: number,
    maxW: number,
    invertDelta: boolean,
    onUpdateWidth: (w: number) => void
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const handleMove = (moveEvent: PointerEvent) => {
      const dx = moveEvent.clientX - startX;
      const next = Math.round(
        Math.max(minW, Math.min(maxW, initialWidth + (invertDelta ? -dx : dx)))
      );
      onUpdateWidth(next);
    };
    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  // Gallery item reordering helper
  const reorderGalleryItems = (blockId: string, fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0) return;
    updateBlock(blockId, (b) => {
      if (b.type !== 'gallery' || toIdx >= b.items.length) return b;
      const nextItems = [...b.items];
      const [moved] = nextItems.splice(fromIdx, 1);
      nextItems.splice(toIdx, 0, moved);
      return { ...b, items: nextItems };
    });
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
  const maxInfoboxWidth = infoboxBlocks.reduce(
    (max, b) => Math.max(max, b.widthPx || 320),
    320
  );

  const moveInfoboxField = (boxId: string, fIdx: number, delta: -1 | 1) => {
    updateBlock(boxId, (b) => {
      if (b.type !== 'infobox') return b;
      const target = fIdx + delta;
      if (target < 0 || target >= b.fields.length) return b;
      const nextFields = [...b.fields];
      const [moved] = nextFields.splice(fIdx, 1);
      nextFields.splice(target, 0, moved);
      return { ...b, fields: nextFields };
    });
  };

  const renderInfoboxEditorControls = (
    box: Extract<WikiBlock, { type: 'infobox' }>
  ) => (
    <div className="aap-shadow-panel aap-themed-card rounded-xl bg-[#0A0908] p-3.5 space-y-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-[#5CD62E]">Infobox bearbeiten</span>
        <button
          type="button"
          onClick={() => removeBlock(box.id)}
          className="text-[11px] text-[#F0715E] hover:underline cursor-pointer"
        >
          Entfernen
        </button>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <input
          type="text"
          value={box.title}
          onChange={(e) =>
            updateBlock(box.id, (b) =>
              b.type === 'infobox' ? { ...b, title: e.target.value } : b
            )
          }
          placeholder="Infobox-Titel..."
          className="aap-shadow-inset w-full rounded-lg bg-[#131110] px-2.5 py-1.5 text-xs text-[#F2EDE8]"
        />
        <input
          type="text"
          value={box.templateName}
          onChange={(e) =>
            updateBlock(box.id, (b) =>
              b.type === 'infobox' ? { ...b, templateName: e.target.value } : b
            )
          }
          placeholder="Vorlagen-Name..."
          className="aap-shadow-inset w-full rounded-lg bg-[#131110] px-2.5 py-1.5 text-xs text-[#F2EDE8]/80"
        />
      </div>

      <label className="block text-[#F2EDE8]/70">
        Infobox-Breite (auch links am Rand ziehbar):{' '}
        <span className="font-mono text-[#5CD62E]">{box.widthPx || 320}px</span>
        <input
          type="range"
          min={260}
          max={520}
          step={10}
          value={box.widthPx || 320}
          onChange={(e) =>
            updateBlock(box.id, (b) =>
              b.type === 'infobox' ? { ...b, widthPx: Number(e.target.value) } : b
            )
          }
          className="mt-1 w-full accent-[#4AB91E]"
        />
      </label>

      {/* Infobox Image Display Mode (Crop vs Fit Frame) */}
      <div className="space-y-1.5">
        <span className="block text-[11px] font-semibold text-[#F2EDE8]/80">
          Infobox-Bilddarstellung
        </span>
        <div className="aap-shadow-inset grid grid-cols-2 gap-1 rounded-lg bg-[#131110] p-1 text-[11px]">
          <button
            type="button"
            onClick={() =>
              updateBlock(box.id, (b) =>
                b.type === 'infobox' ? { ...b, imageDisplayMode: 'fit-frame' } : b
              )
            }
            className={`rounded-md px-2 py-1.5 font-medium transition-colors cursor-pointer ${
              (box.imageDisplayMode || 'fit-frame') === 'fit-frame'
                ? 'aap-gradient-bg text-white shadow'
                : 'text-[#F2EDE8]/65 hover:text-[#F2EDE8]'
            }`}
          >
            Rahmen ans Bild anpassen
          </button>
          <button
            type="button"
            onClick={() =>
              updateBlock(box.id, (b) =>
                b.type === 'infobox' ? { ...b, imageDisplayMode: 'crop' } : b
              )
            }
            className={`rounded-md px-2 py-1.5 font-medium transition-colors cursor-pointer ${
              box.imageDisplayMode === 'crop'
                ? 'aap-gradient-bg text-white shadow'
                : 'text-[#F2EDE8]/65 hover:text-[#F2EDE8]'
            }`}
          >
            Bild passend schneiden
          </button>
        </div>
      </div>

      {/* Infobox Image Tabs */}
      <div className="border-t border-black/80 pt-2.5 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-[#F2EDE8]/80">
            Bild-Tabs ({box.tabs.length})
          </span>
          <button
            type="button"
            onClick={() =>
              updateBlock(box.id, (b) =>
                b.type === 'infobox'
                  ? {
                      ...b,
                      tabs: [
                        ...b.tabs,
                        {
                          id: uid('tab'),
                          label: `Variante ${b.tabs.length + 1}`,
                          imageUrl: '/temp/temp-aap-hero.svg',
                          caption: '',
                        },
                      ],
                    }
                  : b
              )
            }
            className="aap-shadow-control rounded-lg bg-[#131110] px-2.5 py-1 text-[11px] font-semibold text-[#5CD62E] hover:border-[#4AB91E] cursor-pointer"
          >
            + Bild-Tab
          </button>
        </div>

        <div className="space-y-2">
          {box.tabs.map((tab) => (
            <div
              key={tab.id}
              className="aap-shadow-inset rounded-lg bg-[#131110] p-2 space-y-1.5"
            >
              <div className="flex items-center gap-2">
                <img
                  src={withBasePath(tab.imageUrl)}
                  alt={tab.label}
                  referrerPolicy="no-referrer"
                  className="h-9 w-9 shrink-0 rounded object-cover"
                />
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
                  placeholder="Tab-Name..."
                  className="aap-shadow-inset min-w-0 flex-1 rounded bg-[#0A0908] px-2 py-1 text-[11px] text-[#F2EDE8]"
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
                  className="aap-shadow-control rounded bg-[#0A0908] px-2 py-1 text-[11px] font-medium text-[#5CD62E] cursor-pointer"
                >
                  Bild
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateBlock(box.id, (b) =>
                      b.type === 'infobox'
                        ? { ...b, tabs: b.tabs.filter((t) => t.id !== tab.id) }
                        : b
                    )
                  }
                  aria-label="Tab löschen"
                  className="px-1 text-[#F0715E] hover:text-white cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <input
                type="text"
                value={tab.caption || ''}
                onChange={(e) =>
                  updateBlock(box.id, (b) =>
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
                placeholder="Bild-Unterschrift (optional)..."
                className="aap-shadow-inset w-full rounded bg-[#0A0908] px-2 py-1 text-[10px] text-[#F2EDE8]/75"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Custom Fields & Section Dividers */}
      <div className="border-t border-black/80 pt-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-[#F2EDE8]/80">
            Felder &amp; Trenner ({box.fields.length})
          </span>
          {templates.length > 0 && (
            <button
              type="button"
              onClick={() => {
                const tpl = templates.find((t) => t.pageType === pageType) || templates[0];
                if (!tpl) return;
                updateBlock(box.id, (b) => {
                  if (b.type !== 'infobox') return b;
                  const existingKeys = new Set(b.fields.map((f) => f.key.toLowerCase()));
                  const missing = tpl.defaultFields
                    .filter((k) => !existingKeys.has(k.toLowerCase()))
                    .map((key) => ({ id: uid('fld'), key, value: '' }));
                  return { ...b, fields: [...b.fields, ...missing] };
                });
              }}
              className="text-[10px] text-[#F2EDE8]/65 hover:text-[#5CD62E] cursor-pointer"
            >
              + Vorlage ergänzen
            </button>
          )}
        </div>

        <div className="space-y-2">
          {(() => {
            let underSpoiler = false;
            return box.fields.map((fld, fIdx) => {
              if (fld.isSpoiler) {
                underSpoiler = true;
                return (
                  <div
                    key={fld.id}
                    className="flex items-center gap-1.5 rounded-lg border border-[#C4170A]/55 bg-[#C4170A]/15 px-2 py-1.5"
                  >
                    <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-[#F0715E]" />
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#F0715E] shrink-0">
                      Spoiler
                    </span>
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
                      placeholder="z. B. Spoiler-Infos (Akt 3)..."
                      className="aap-shadow-inset min-w-0 flex-1 rounded bg-[#0A0908] px-2 py-1 text-[11px] font-semibold text-[#F0715E]"
                    />
                    <button
                      type="button"
                      disabled={fIdx === 0}
                      onClick={() => moveInfoboxField(box.id, fIdx, -1)}
                      className="p-0.5 text-[#F2EDE8]/60 hover:text-white disabled:opacity-25 cursor-pointer"
                      aria-label="Hoch"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={fIdx === box.fields.length - 1}
                      onClick={() => moveInfoboxField(box.id, fIdx, 1)}
                      className="p-0.5 text-[#F2EDE8]/60 hover:text-white disabled:opacity-25 cursor-pointer"
                      aria-label="Runter"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateBlock(box.id, (b) =>
                          b.type === 'infobox'
                            ? { ...b, fields: b.fields.filter((f) => f.id !== fld.id) }
                            : b
                        )
                      }
                      className="p-0.5 text-[#F0715E] hover:text-white cursor-pointer"
                      aria-label="Spoiler entfernen"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                );
              }

              if (fld.isDivider) {
                return (
                  <div
                    key={fld.id}
                    className={`flex items-center gap-1.5 rounded-lg border border-[#4AB91E]/35 bg-[#4AB91E]/10 px-2 py-1.5 ${
                      underSpoiler ? 'ml-2 border-l-2 border-l-[#C4170A]/70' : ''
                    }`}
                  >
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#5CD62E] shrink-0">
                      Trenner
                    </span>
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
                      placeholder="z. B. Allgemein / Körperliches..."
                      className="aap-shadow-inset min-w-0 flex-1 rounded bg-[#0A0908] px-2 py-1 text-[11px] font-semibold text-[#5CD62E]"
                    />
                    <button
                      type="button"
                      disabled={fIdx === 0}
                      onClick={() => moveInfoboxField(box.id, fIdx, -1)}
                      className="p-0.5 text-[#F2EDE8]/60 hover:text-white disabled:opacity-25 cursor-pointer"
                      aria-label="Hoch"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={fIdx === box.fields.length - 1}
                      onClick={() => moveInfoboxField(box.id, fIdx, 1)}
                      className="p-0.5 text-[#F2EDE8]/60 hover:text-white disabled:opacity-25 cursor-pointer"
                      aria-label="Runter"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateBlock(box.id, (b) =>
                          b.type === 'infobox'
                            ? { ...b, fields: b.fields.filter((f) => f.id !== fld.id) }
                            : b
                        )
                      }
                      className="p-0.5 text-[#F0715E] hover:text-white cursor-pointer"
                      aria-label="Trenner entfernen"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                );
              }

              return (
                <div
                  key={fld.id}
                  className={`grid grid-cols-[95px_1fr_auto] items-start gap-1 ${
                    underSpoiler ? 'ml-2 border-l-2 border-[#C4170A]/60 pl-2' : ''
                  }`}
                >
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
                    placeholder="Feldname..."
                    className="aap-shadow-inset min-w-0 rounded bg-[#131110] px-2 py-1.5 text-[11px] font-medium text-[#F2EDE8]"
                  />
                  <textarea
                    rows={Math.max(1, Math.min(4, fld.value.split('\n').length))}
                    value={fld.value}
                    onFocus={(e) =>
                      registerActiveField(
                        e.currentTarget,
                        () => fld.value,
                        (nextVal) =>
                          updateBlock(box.id, (b) =>
                            b.type === 'infobox'
                              ? {
                                  ...b,
                                  fields: b.fields.map((f) =>
                                    f.id === fld.id ? { ...f, value: nextVal } : f
                                  ),
                                }
                              : b
                          )
                      )
                    }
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
                    placeholder="Wert (mehrzeilig möglich)..."
                    className="aap-shadow-inset min-w-0 rounded bg-[#131110] px-2 py-1 text-[11px] text-[#F2EDE8] resize-y"
                  />
                  <div className="flex items-center pt-1">
                    <button
                      type="button"
                      disabled={fIdx === 0}
                      onClick={() => moveInfoboxField(box.id, fIdx, -1)}
                      className="p-0.5 text-[#F2EDE8]/60 hover:text-white disabled:opacity-25 cursor-pointer"
                      aria-label="Feld hoch"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={fIdx === box.fields.length - 1}
                      onClick={() => moveInfoboxField(box.id, fIdx, 1)}
                      className="p-0.5 text-[#F2EDE8]/60 hover:text-white disabled:opacity-25 cursor-pointer"
                      aria-label="Feld runter"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateBlock(box.id, (b) =>
                          b.type === 'infobox'
                            ? { ...b, fields: b.fields.filter((f) => f.id !== fld.id) }
                            : b
                        )
                      }
                      className="p-0.5 text-[#F0715E] hover:text-white cursor-pointer"
                      aria-label="Feld entfernen"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              );
            });
          })()}
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() =>
              updateBlock(box.id, (b) =>
                b.type === 'infobox'
                  ? {
                      ...b,
                      fields: [
                        ...b.fields,
                        { id: uid('fld'), key: 'Eigenes Feld', value: '' },
                      ],
                    }
                  : b
              )
            }
            className="aap-shadow-control rounded-lg bg-[#131110] py-1.5 text-[11px] font-semibold text-[#5CD62E] hover:border-[#4AB91E] cursor-pointer"
          >
            + Eigenes Feld
          </button>
          <button
            type="button"
            onClick={() =>
              updateBlock(box.id, (b) =>
                b.type === 'infobox'
                  ? {
                      ...b,
                      fields: [
                        ...b.fields,
                        { id: uid('div'), key: 'Kategorie-Trenner', value: '', isDivider: true },
                      ],
                    }
                  : b
              )
            }
            className="aap-shadow-control rounded-lg bg-[#131110] py-1.5 text-[11px] font-semibold text-[#F2EDE8]/85 hover:border-[#4AB91E] cursor-pointer"
          >
            + Trenner
          </button>
          <button
            type="button"
            onClick={() =>
              updateBlock(box.id, (b) =>
                b.type === 'infobox'
                  ? {
                      ...b,
                      fields: [
                        ...b.fields,
                        { id: uid('spoil'), key: 'Spoiler-Infos', value: '', isSpoiler: true },
                      ],
                    }
                  : b
              )
            }
            className="aap-shadow-control rounded-lg border border-[#C4170A]/40 bg-[#131110] py-1.5 text-[11px] font-semibold text-[#F0715E] hover:border-[#C4170A] cursor-pointer"
          >
            + Spoiler
          </button>
        </div>
      </div>
    </div>
  );

  const renderImageDisplayControls = (
    block: Extract<WikiBlock, { type: 'image' }>
  ) => (
    <div className="mt-2.5 space-y-2 border-t border-black/80 pt-2.5 text-[11px]">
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
            className={`aap-shadow-control inline-flex items-center justify-center gap-1 rounded py-1 font-medium cursor-pointer ${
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
        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() =>
              updateBlock(block.id, (b) =>
                b.type === 'image' ? { ...b, wrapText: false } : b
              )
            }
            className={`aap-shadow-control rounded py-1 font-medium cursor-pointer ${
              block.wrapText !== true
                ? 'border-[#4AB91E] bg-[#4AB91E]/20 text-[#5CD62E]'
                : 'bg-[#131110] text-[#F2EDE8]/65'
            }`}
          >
            Zwischen Text
          </button>
          <button
            type="button"
            onClick={() =>
              updateBlock(block.id, (b) =>
                b.type === 'image' ? { ...b, wrapText: true } : b
              )
            }
            className={`aap-shadow-control rounded py-1 font-medium cursor-pointer ${
              block.wrapText === true
                ? 'border-[#4AB91E] bg-[#4AB91E]/20 text-[#5CD62E]'
                : 'bg-[#131110] text-[#F2EDE8]/65'
            }`}
          >
            Textumfluss
          </button>
        </div>
      )}

      {/* Darstellung: Ganz vs Ausgefüllt, Hintergrundlos, Bildname ausblenden */}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() =>
            updateBlock(block.id, (b) =>
              b.type === 'image'
                ? { ...b, fitMode: b.fitMode === 'contain' ? 'cover' : 'contain' }
                : b
            )
          }
          className={`aap-shadow-control rounded px-2 py-1 font-medium cursor-pointer ${
            block.fitMode === 'contain'
              ? 'border-[#4AB91E] bg-[#4AB91E]/20 text-[#5CD62E]'
              : 'bg-[#131110] text-[#F2EDE8]/70'
          }`}
        >
          {block.fitMode === 'contain' ? '✓ Ganz darstellen' : 'Zugeschnitten (Cover)'}
        </button>

        <button
          type="button"
          onClick={() =>
            updateBlock(block.id, (b) =>
              b.type === 'image' ? { ...b, noBackground: !b.noBackground } : b
            )
          }
          className={`aap-shadow-control rounded px-2 py-1 font-medium cursor-pointer ${
            block.noBackground
              ? 'border-[#4AB91E] bg-[#4AB91E]/20 text-[#5CD62E]'
              : 'bg-[#131110] text-[#F2EDE8]/70'
          }`}
        >
          {block.noBackground ? '✓ Hintergrundlos' : 'Mit Rahmenbox'}
        </button>

        <button
          type="button"
          onClick={() =>
            updateBlock(block.id, (b) =>
              b.type === 'image' ? { ...b, hideCaption: !b.hideCaption } : b
            )
          }
          className={`aap-shadow-control rounded px-2 py-1 font-medium cursor-pointer ${
            block.hideCaption
              ? 'border-[#4AB91E] bg-[#4AB91E]/20 text-[#5CD62E]'
              : 'bg-[#131110] text-[#F2EDE8]/70'
          }`}
        >
          {block.hideCaption ? '✓ Bildname ausgeblendet' : 'Bildname anzeigen'}
        </button>
      </div>

      {/* Format & Custom Dimensions */}
      <div className="grid grid-cols-2 gap-2">
        <label className="text-[#F2EDE8]/70">
          Format / Verhältnis
          <select
            value={block.aspectRatio || (block.align === 'wide' ? '16:9' : '4:3')}
            onChange={(e) =>
              updateBlock(block.id, (b) =>
                b.type === 'image'
                  ? { ...b, aspectRatio: e.target.value as ImageAspectRatio }
                  : b
              )
            }
            className="aap-shadow-inset mt-1 w-full rounded bg-[#131110] px-2 py-1 text-[#F2EDE8]"
          >
            <option value="auto">Original (Unbeschnitten)</option>
            <option value="1:1">1:1 Quadrat</option>
            <option value="4:3">4:3 Klassisch</option>
            <option value="16:9">16:9 Breitbild</option>
            <option value="3:4">3:4 Portrait</option>
            <option value="custom">Eigene Höhe (px)</option>
          </select>
        </label>

        {block.aspectRatio === 'custom' ? (
          <label className="text-[#F2EDE8]/70">
            Höhe (px)
            <input
              type="number"
              min={80}
              max={900}
              step={10}
              value={block.customHeightPx || 320}
              onChange={(e) =>
                updateBlock(block.id, (b) =>
                  b.type === 'image'
                    ? { ...b, customHeightPx: Number(e.target.value) }
                    : b
                )
              }
              className="aap-shadow-inset mt-1 w-full rounded bg-[#131110] px-2 py-1 font-mono text-[#5CD62E]"
            />
          </label>
        ) : block.align !== 'wide' ? (
          <label className="text-[#F2EDE8]/70">
            Breite (px)
            <input
              type="number"
              min={120}
              max={820}
              step={10}
              value={block.widthPx || 320}
              onChange={(e) =>
                updateBlock(block.id, (b) =>
                  b.type === 'image' ? { ...b, widthPx: Number(e.target.value) } : b
                )
              }
              className="aap-shadow-inset mt-1 w-full rounded bg-[#131110] px-2 py-1 font-mono text-[#5CD62E]"
            />
          </label>
        ) : (
          <div />
        )}
      </div>

      {!block.hideCaption && (
        <input
          type="text"
          value={block.caption || ''}
          onChange={(e) =>
            updateBlock(block.id, (b) =>
              b.type === 'image' ? { ...b, caption: e.target.value } : b
            )
          }
          placeholder="Bildunterschrift..."
          className="aap-shadow-inset w-full rounded bg-[#131110] px-2 py-1 text-[11px] text-[#F2EDE8]"
        />
      )}
    </div>
  );

  const renderGalleryEditor = (block: Extract<WikiBlock, { type: 'gallery' }>) => (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={block.title || ''}
            onChange={(e) =>
              updateBlock(block.id, (b) =>
                b.type === 'gallery' ? { ...b, title: e.target.value } : b
              )
            }
            placeholder="Galerie-Titel..."
            className="aap-shadow-inset rounded-lg bg-[#131110] px-3 py-1.5 text-sm font-semibold text-[#F2EDE8]"
          />
          <select
            value={block.mode}
            onChange={(e) =>
              updateBlock(block.id, (b) =>
                b.type === 'gallery'
                  ? {
                      ...b,
                      mode: e.target.value as 'grid' | 'slideshow' | 'ring',
                    }
                  : b
              )
            }
            className="aap-shadow-inset rounded-lg bg-[#131110] px-2.5 py-1.5 text-xs text-[#F2EDE8]"
          >
            <option value="grid">Raster</option>
            <option value="slideshow">Diashow</option>
            <option value="ring">3D-Rotationsgalerie</option>
          </select>
          {block.mode === 'grid' && (
            <select
              value={block.gridFormat || 'portrait'}
              onChange={(e) =>
                updateBlock(block.id, (b) =>
                  b.type === 'gallery'
                    ? {
                        ...b,
                        gridFormat: e.target.value as GalleryGridFormat,
                      }
                    : b
                )
              }
              aria-label="Raster-Bildformat"
              className="aap-shadow-inset rounded-lg bg-[#131110] px-2.5 py-1.5 text-xs text-[#5CD62E]"
            >
              <option value="portrait">Hochkant (3:4)</option>
              <option value="box">Boxen (1:1)</option>
              <option value="wide">Wide (16:9)</option>
              <option value="full">Komplett (Original)</option>
            </select>
          )}
        </div>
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
                        label: `Bild ${b.items.length + 1}`,
                      },
                    ],
                  }
                : b
            )
          }
          className="aap-shadow-control rounded-lg bg-[#131110] px-3 py-1.5 text-[11px] font-semibold text-[#5CD62E] cursor-pointer"
        >
          + Bild hinzufügen
        </button>
      </div>
      <p className="text-[11px] text-[#F2EDE8]/55">
        Bilder per Ziehen (Drag &amp; Drop) oder über die Pfeiltasten neu anordnen.
      </p>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
        {block.items.map((item: GalleryItem, itemIdx) => (
          <div
            key={item.id}
            draggable
            onDragStart={() => setDragGalleryState({ blockId: block.id, itemId: item.id })}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (!dragGalleryState || dragGalleryState.blockId !== block.id) return;
              const fromIdx = block.items.findIndex(
                (it) => it.id === dragGalleryState.itemId
              );
              reorderGalleryItems(block.id, fromIdx, itemIdx);
              setDragGalleryState(null);
            }}
            onDragEnd={() => setDragGalleryState(null)}
            className={`aap-shadow-inset rounded-lg bg-[#131110] p-2 space-y-1.5 cursor-grab active:cursor-grabbing ${
              dragGalleryState?.itemId === item.id ? 'opacity-50 ring-1 ring-[#4AB91E]' : ''
            }`}
          >
            <div className="flex items-center justify-between text-[10px] text-[#F2EDE8]/55">
              <span className="inline-flex items-center gap-1">
                <GripVertical className="h-3 w-3" /> #{itemIdx + 1}
              </span>
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  disabled={itemIdx === 0}
                  onClick={(e) => {
                    e.stopPropagation();
                    reorderGalleryItems(block.id, itemIdx, itemIdx - 1);
                  }}
                  className="p-0.5 hover:text-white disabled:opacity-25 cursor-pointer"
                  aria-label="Nach links"
                >
                  <ArrowLeft className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  disabled={itemIdx === block.items.length - 1}
                  onClick={(e) => {
                    e.stopPropagation();
                    reorderGalleryItems(block.id, itemIdx, itemIdx + 1);
                  }}
                  className="p-0.5 hover:text-white disabled:opacity-25 cursor-pointer"
                  aria-label="Nach rechts"
                >
                  <ArrowRight className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    updateBlock(block.id, (b) =>
                      b.type === 'gallery'
                        ? { ...b, items: b.items.filter((it) => it.id !== item.id) }
                        : b
                    );
                  }}
                  aria-label="Entfernen"
                  className="p-0.5 text-[#F0715E] hover:text-white cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            </div>

            <div
              onClick={(e) => {
                e.stopPropagation();
                setMediaTarget({
                  kind: 'gallery_item',
                  blockId: block.id,
                  itemId: item.id,
                });
              }}
              className={`relative overflow-hidden rounded cursor-pointer ${
                block.mode === 'grid' && block.gridFormat === 'box'
                  ? 'aspect-square'
                  : block.mode === 'grid' && block.gridFormat === 'wide'
                  ? 'aspect-[16/9]'
                  : block.mode === 'grid' && block.gridFormat === 'full'
                  ? 'bg-[#0A0908]'
                  : block.mode === 'grid'
                  ? 'aspect-[3/4]'
                  : 'aspect-[4/3]'
              }`}
            >
              <img
                src={withBasePath(item.url)}
                alt={item.label}
                referrerPolicy="no-referrer"
                className={
                  block.mode === 'grid' && block.gridFormat === 'full'
                    ? 'h-auto w-full object-contain'
                    : 'h-full w-full object-cover'
                }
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
              placeholder="Titel..."
              className="aap-shadow-inset w-full rounded bg-[#0A0908] px-1.5 py-0.5 text-[10px] text-[#F2EDE8]"
            />
            <input
              type="text"
              value={item.linkSlug || ''}
              onChange={(e) =>
                updateBlock(block.id, (b) =>
                  b.type === 'gallery'
                    ? {
                        ...b,
                        items: b.items.map((it) =>
                          it.id === item.id ? { ...it, linkSlug: e.target.value } : it
                        ),
                      }
                    : b
                )
              }
              placeholder="Seiten-Slug (optional)..."
              className="aap-shadow-inset w-full rounded bg-[#0A0908] px-1.5 py-0.5 text-[10px] text-[#5CD62E]"
            />
          </div>
        ))}
      </div>
    </div>
  );

  const renderTimelineEditor = (block: Extract<WikiBlock, { type: 'timeline' }>) => (
    <div className="space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={block.title || ''}
            onChange={(e) =>
              updateBlock(block.id, (b) =>
                b.type === 'timeline' ? { ...b, title: e.target.value } : b
              )
            }
            placeholder="Chronik-Titel..."
            className="aap-shadow-inset rounded-lg bg-[#131110] px-3 py-1.5 font-semibold text-[#F2EDE8]"
          />
          <select
            value={block.layout || 'vertical'}
            onChange={(e) =>
              updateBlock(block.id, (b) =>
                b.type === 'timeline'
                  ? {
                      ...b,
                      layout: e.target.value as 'vertical' | 'alternating' | 'compact',
                    }
                  : b
              )
            }
            className="aap-shadow-inset rounded-lg bg-[#131110] px-2.5 py-1.5 text-[#F2EDE8]"
          >
            <option value="vertical">Vertikal (Oben → Unten)</option>
            <option value="alternating">Zentral-Zeitstrahl (Abwechselnd)</option>
            <option value="compact">Kompakt-Karten (2-spaltig)</option>
          </select>
        </div>
        <button
          type="button"
          onClick={() =>
            updateBlock(block.id, (b) =>
              b.type === 'timeline'
                ? {
                    ...b,
                    entries: [
                      ...b.entries,
                      {
                        id: uid('tle'),
                        era: 'Phase / Datum',
                        title: 'Neues Ereignis',
                        detail: '',
                        accentColor: '#4AB91E',
                      },
                    ],
                  }
                : b
            )
          }
          className="aap-shadow-control rounded-lg bg-[#131110] px-2.5 py-1 font-semibold text-[#5CD62E] cursor-pointer"
        >
          + Eintrag am Ende
        </button>
      </div>
      <div className="space-y-2.5">
        {block.entries.map((entry, idx) => (
          <div
            key={entry.id}
            className="aap-shadow-inset rounded-lg bg-[#131110] p-3 space-y-2"
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded bg-[#0A0908] px-1.5 py-0.5 font-mono text-[10px] text-[#F2EDE8]/50 tabular-nums">
                #{idx + 1}
              </span>
              <input
                type="color"
                value={entry.accentColor || '#4AB91E'}
                onChange={(e) =>
                  updateBlock(block.id, (b) =>
                    b.type === 'timeline'
                      ? {
                          ...b,
                          entries: b.entries.map((en) =>
                            en.id === entry.id ? { ...en, accentColor: e.target.value } : en
                          ),
                        }
                      : b
                  )
                }
                title="Marker-Farbe"
                className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
              />
              <input
                type="text"
                value={entry.era}
                onChange={(e) =>
                  updateBlock(block.id, (b) =>
                    b.type === 'timeline'
                      ? {
                          ...b,
                          entries: b.entries.map((en) =>
                            en.id === entry.id ? { ...en, era: e.target.value } : en
                          ),
                        }
                      : b
                  )
                }
                placeholder="Jahr / Ära..."
                className="aap-shadow-inset w-32 rounded bg-[#0A0908] px-2 py-1 text-[11px] font-semibold text-[#5CD62E]"
              />
              <input
                type="text"
                value={entry.title}
                onChange={(e) =>
                  updateBlock(block.id, (b) =>
                    b.type === 'timeline'
                      ? {
                          ...b,
                          entries: b.entries.map((en) =>
                            en.id === entry.id ? { ...en, title: e.target.value } : en
                          ),
                        }
                      : b
                  )
                }
                placeholder="Ereignistitel..."
                className="aap-shadow-inset min-w-[140px] flex-1 rounded bg-[#0A0908] px-2 py-1 text-[11px] font-semibold text-[#F2EDE8]"
              />
              <select
                value={entry.linkSlug || ''}
                onChange={(e) =>
                  updateBlock(block.id, (b) =>
                    b.type === 'timeline'
                      ? {
                          ...b,
                          entries: b.entries.map((en) =>
                            en.id === entry.id
                              ? { ...en, linkSlug: e.target.value || undefined }
                              : en
                          ),
                        }
                      : b
                  )
                }
                className="aap-shadow-inset max-w-[140px] rounded bg-[#0A0908] px-2 py-1 text-[11px] text-[#5CD62E]"
              >
                <option value="">Kein Artikellink</option>
                {allPages.map((p) => (
                  <option key={p.slug} value={p.slug}>
                    {p.title}
                  </option>
                ))}
              </select>
              <button
                type="button"
                title="Neuen Punkt direkt danach einfügen"
                onClick={() =>
                  updateBlock(block.id, (b) => {
                    if (b.type !== 'timeline') return b;
                    const copy = [...b.entries];
                    copy.splice(idx + 1, 0, {
                      id: uid('tle'),
                      era: 'Phase / Datum',
                      title: 'Neues Ereignis',
                      detail: '',
                      accentColor: entry.accentColor || '#4AB91E',
                    });
                    return { ...b, entries: copy };
                  })
                }
                className="aap-shadow-control rounded bg-[#0A0908] px-2 py-1 text-[10px] font-semibold text-[#5CD62E] hover:border-[#4AB91E] cursor-pointer"
              >
                + Danach
              </button>
              <button
                type="button"
                disabled={idx === 0}
                onClick={() =>
                  updateBlock(block.id, (b) => {
                    if (b.type !== 'timeline' || idx === 0) return b;
                    const copy = [...b.entries];
                    const [m] = copy.splice(idx, 1);
                    copy.splice(idx - 1, 0, m);
                    return { ...b, entries: copy };
                  })
                }
                className="p-1 text-[#F2EDE8]/60 hover:text-white disabled:opacity-25 cursor-pointer"
              >
                <ArrowUp className="h-3 w-3" />
              </button>
              <button
                type="button"
                disabled={idx === block.entries.length - 1}
                onClick={() =>
                  updateBlock(block.id, (b) => {
                    if (b.type !== 'timeline' || idx >= b.entries.length - 1) return b;
                    const copy = [...b.entries];
                    const [m] = copy.splice(idx, 1);
                    copy.splice(idx + 1, 0, m);
                    return { ...b, entries: copy };
                  })
                }
                className="p-1 text-[#F2EDE8]/60 hover:text-white disabled:opacity-25 cursor-pointer"
              >
                <ArrowDown className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() =>
                  updateBlock(block.id, (b) =>
                    b.type === 'timeline'
                      ? {
                          ...b,
                          entries: b.entries.filter((en) => en.id !== entry.id),
                        }
                      : b
                  )
                }
                className="p-1 text-[#F0715E] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <textarea
              rows={2}
              value={entry.detail}
              onFocus={(e) =>
                registerActiveField(
                  e.currentTarget,
                  () => entry.detail,
                  (nextVal) =>
                    updateBlock(block.id, (b) =>
                      b.type === 'timeline'
                        ? {
                            ...b,
                            entries: b.entries.map((en) =>
                              en.id === entry.id ? { ...en, detail: nextVal } : en
                            ),
                          }
                        : b
                    )
                )
              }
              onChange={(e) =>
                updateBlock(block.id, (b) =>
                  b.type === 'timeline'
                    ? {
                        ...b,
                        entries: b.entries.map((en) =>
                          en.id === entry.id ? { ...en, detail: e.target.value } : en
                        ),
                      }
                    : b
                )
              }
              placeholder="Beschreibung..."
              className="aap-shadow-inset w-full rounded bg-[#0A0908] px-2 py-1 text-[11px] text-[#F2EDE8]/85"
            />
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-black/70 bg-[#0A0908]/75 p-2">
              {entry.imageUrl && (
                <div className="h-12 w-20 shrink-0 overflow-hidden rounded border border-white/10 bg-[#131110]">
                  <img
                    src={withBasePath(entry.imageUrl)}
                    alt={entry.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
              )}
              <button
                type="button"
                onClick={() =>
                  setMediaTarget({
                    kind: 'timeline_entry_image',
                    blockId: block.id,
                    entryId: entry.id,
                  })
                }
                className="aap-shadow-control inline-flex items-center gap-1.5 rounded bg-[#131110] px-2.5 py-1 text-[11px] font-semibold text-[#5CD62E] hover:border-[#4AB91E] cursor-pointer"
              >
                <ImageIcon className="h-3 w-3" />
                <span>{entry.imageUrl ? 'Bild ändern' : 'Bild hinzufügen'}</span>
              </button>
              {entry.imageUrl && (
                <>
                  <input
                    type="text"
                    value={entry.imageCaption || ''}
                    onChange={(e) =>
                      updateBlock(block.id, (b) =>
                        b.type === 'timeline'
                          ? {
                              ...b,
                              entries: b.entries.map((en) =>
                                en.id === entry.id
                                  ? { ...en, imageCaption: e.target.value }
                                  : en
                              ),
                            }
                          : b
                      )
                    }
                    placeholder="Bildunterschrift (optional)..."
                    className="aap-shadow-inset min-w-[140px] flex-1 rounded bg-[#131110] px-2 py-1 text-[11px] text-[#F2EDE8]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      updateBlock(block.id, (b) =>
                        b.type === 'timeline'
                          ? {
                              ...b,
                              entries: b.entries.map((en) =>
                                en.id === entry.id
                                  ? {
                                      ...en,
                                      imageUrl: undefined,
                                      imageCaption: undefined,
                                    }
                                  : en
                              ),
                            }
                          : b
                      )
                    }
                    className="rounded bg-[#131110] px-2 py-1 text-[10px] font-semibold text-[#F0715E] hover:bg-[#C4170A]/20 cursor-pointer"
                  >
                    Bild entfernen
                  </button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const renderTableEditor = (block: Extract<WikiBlock, { type: 'table' }>) => {
    const colCount = Math.max(
      1,
      block.headers.length,
      ...block.rows.map((r) => r.length)
    );
    const safeHeaders = Array.from({ length: colCount }, (_, idx) =>
      block.headers[idx] !== undefined ? block.headers[idx] : `Spalte ${idx + 1}`
    );
    const safeRows = block.rows.map((r) =>
      Array.from({ length: colCount }, (_, idx) => (r[idx] !== undefined ? r[idx] : ''))
    );
    const safeColAligns: TableCellAlign[] = Array.from(
      { length: colCount },
      (_, idx) => block.colAligns?.[idx] || 'left'
    );
    const currentScale: TableBlockScale = block.scale || 'md';
    const currentWidthPct =
      typeof block.widthPercent === 'number'
        ? block.widthPercent
        : block.widthMode === 'compact'
        ? 55
        : block.widthMode === 'normal'
        ? 78
        : block.widthMode === 'wide'
        ? 92
        : 100;

    const addColumn = () => {
      updateBlock(block.id, (b) => {
        if (b.type !== 'table') return b;
        return {
          ...b,
          headers: [...safeHeaders, `Spalte ${colCount + 1}`],
          rows: safeRows.map((r) => [...r, '']),
          colAligns: [...safeColAligns, 'left'],
        };
      });
    };

    const removeColumn = (colIdx: number) => {
      if (colCount <= 1) return;
      updateBlock(block.id, (b) => {
        if (b.type !== 'table') return b;
        return {
          ...b,
          headers: safeHeaders.filter((_, i) => i !== colIdx),
          rows: safeRows.map((r) => r.filter((_, i) => i !== colIdx)),
          colAligns: safeColAligns.filter((_, i) => i !== colIdx),
        };
      });
    };

    const moveColumn = (colIdx: number, dir: -1 | 1) => {
      const target = colIdx + dir;
      if (target < 0 || target >= colCount) return;
      const swap = <T,>(arr: T[]): T[] => {
        const copy = [...arr];
        const tmp = copy[colIdx];
        copy[colIdx] = copy[target];
        copy[target] = tmp;
        return copy;
      };
      updateBlock(block.id, (b) =>
        b.type === 'table'
          ? {
              ...b,
              headers: swap(safeHeaders),
              rows: safeRows.map(swap),
              colAligns: swap(safeColAligns),
            }
          : b
      );
    };

    const cycleColAlign = (colIdx: number) => {
      const order: TableCellAlign[] = ['left', 'center', 'right'];
      const cur = safeColAligns[colIdx];
      const next = order[(order.indexOf(cur) + 1) % order.length];
      updateBlock(block.id, (b) => {
        if (b.type !== 'table') return b;
        const nextAligns = [...safeColAligns];
        nextAligns[colIdx] = next;
        return { ...b, colAligns: nextAligns };
      });
    };

    const addRow = (insertAfterIdx?: number) => {
      updateBlock(block.id, (b) => {
        if (b.type !== 'table') return b;
        const emptyRow = Array.from({ length: colCount }, () => '');
        const nextRows = [...safeRows];
        if (typeof insertAfterIdx === 'number') {
          nextRows.splice(insertAfterIdx + 1, 0, emptyRow);
        } else {
          nextRows.push(emptyRow);
        }
        return { ...b, rows: nextRows };
      });
    };

    const removeRow = (rowIdx: number) => {
      if (safeRows.length <= 1) return;
      updateBlock(block.id, (b) =>
        b.type === 'table'
          ? { ...b, rows: safeRows.filter((_, i) => i !== rowIdx) }
          : b
      );
    };

    const moveRow = (rowIdx: number, dir: -1 | 1) => {
      const target = rowIdx + dir;
      if (target < 0 || target >= safeRows.length) return;
      updateBlock(block.id, (b) => {
        if (b.type !== 'table') return b;
        const copy = [...safeRows];
        const [moved] = copy.splice(rowIdx, 1);
        copy.splice(target, 0, moved);
        return { ...b, rows: copy };
      });
    };

    const cellInputSizeCls =
      currentScale === 'sm'
        ? 'px-2 py-1 text-[11px]'
        : currentScale === 'lg'
        ? 'px-3 py-2 text-sm'
        : 'px-2.5 py-1.5 text-xs';

    return (
      <div className="space-y-3 text-xs">
        {/* Top Row: Title + Quick Add Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <TableIcon className="h-4 w-4 shrink-0 text-[#5CD62E]" />
            <input
              type="text"
              value={block.title || ''}
              onFocus={(e) =>
                registerActiveField(
                  e.currentTarget,
                  () => block.title || '',
                  (nextVal) =>
                    updateBlock(block.id, (b) =>
                      b.type === 'table' ? { ...b, title: nextVal } : b
                    )
                )
              }
              onChange={(e) =>
                updateBlock(block.id, (b) =>
                  b.type === 'table' ? { ...b, title: e.target.value } : b
                )
              }
              placeholder="Tabellentitel (optional)..."
              className="aap-shadow-inset min-w-[180px] flex-1 rounded-lg bg-[#131110] px-3 py-1.5 font-semibold text-[#F2EDE8]"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={addColumn}
              className="aap-shadow-control rounded-lg bg-[#131110] px-2.5 py-1 font-semibold text-[#5CD62E] hover:border-[#4AB91E] cursor-pointer"
            >
              + Spalte
            </button>
            <button
              type="button"
              onClick={() => addRow()}
              className="aap-shadow-control rounded-lg bg-[#131110] px-2.5 py-1 font-semibold text-[#5CD62E] hover:border-[#4AB91E] cursor-pointer"
            >
              + Zeile
            </button>
          </div>
        </div>

        {/* Scale, Width, Alignment & Style Config Bar */}
        <div className="aap-shadow-inset flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl bg-[#131110] p-2.5 text-[11px]">
          <div className="flex items-center gap-1">
            <span className="font-semibold text-[#F2EDE8]/65 mr-1">Scale:</span>
            {(
              [
                ['sm', 'Klein'],
                ['md', 'Normal'],
                ['lg', 'Groß'],
              ] as const
            ).map(([sc, lbl]) => (
              <button
                key={sc}
                type="button"
                onClick={() =>
                  updateBlock(block.id, (b) =>
                    b.type === 'table' ? { ...b, scale: sc } : b
                  )
                }
                className={`rounded px-2 py-0.5 font-medium cursor-pointer ${
                  currentScale === sc
                    ? 'aap-gradient-bg text-white'
                    : 'bg-[#0A0908] text-[#F2EDE8]/70 hover:text-white'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold text-[#F2EDE8]/65">Breite:</span>
            {(
              [
                ['compact', '55%', 55],
                ['normal', '78%', 78],
                ['wide', '92%', 92],
                ['full', '100%', 100],
              ] as const
            ).map(([wMode, lbl, pct]) => (
              <button
                key={wMode}
                type="button"
                onClick={() =>
                  updateBlock(block.id, (b) =>
                    b.type === 'table'
                      ? { ...b, widthMode: wMode, widthPercent: pct }
                      : b
                  )
                }
                className={`rounded px-1.5 py-0.5 font-mono text-[10px] cursor-pointer ${
                  currentWidthPct === pct
                    ? 'aap-gradient-bg text-white'
                    : 'bg-[#0A0908] text-[#F2EDE8]/70 hover:text-white'
                }`}
              >
                {lbl}
              </button>
            ))}
            <input
              type="range"
              min={35}
              max={100}
              step={1}
              value={currentWidthPct}
              onChange={(e) => {
                const pct = Number(e.target.value);
                const wMode: TableBlockWidth =
                  pct <= 60
                    ? 'compact'
                    : pct <= 82
                    ? 'normal'
                    : pct < 98
                    ? 'wide'
                    : 'full';
                updateBlock(block.id, (b) =>
                  b.type === 'table'
                    ? { ...b, widthMode: wMode, widthPercent: pct }
                    : b
                );
              }}
              className="w-20 accent-[#5CD62E] cursor-pointer"
            />
            <span className="w-9 font-mono text-[10px] text-[#5CD62E] tabular-nums">
              {currentWidthPct}%
            </span>
          </div>

          {currentWidthPct < 100 && (
            <div className="flex items-center gap-1">
              <span className="font-semibold text-[#F2EDE8]/65">Position:</span>
              {(
                [
                  ['left', 'Links'],
                  ['center', 'Mitte'],
                  ['right', 'Rechts'],
                ] as const
              ).map(([al, lbl]) => (
                <button
                  key={al}
                  type="button"
                  onClick={() =>
                    updateBlock(block.id, (b) =>
                      b.type === 'table' ? { ...b, align: al } : b
                    )
                  }
                  className={`rounded px-1.5 py-0.5 text-[10px] cursor-pointer ${
                    (block.align || 'center') === al
                      ? 'aap-gradient-bg text-white'
                      : 'bg-[#0A0908] text-[#F2EDE8]/70 hover:text-white'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 text-[#F2EDE8]/80">
            <label className="inline-flex items-center gap-1 cursor-pointer">
              <input
                type="checkbox"
                checked={block.hasHeaderRow !== false}
                onChange={(e) =>
                  updateBlock(block.id, (b) =>
                    b.type === 'table' ? { ...b, hasHeaderRow: e.target.checked } : b
                  )
                }
                className="accent-[#4AB91E]"
              />
              <span>Kopfzeile</span>
            </label>
            <label className="inline-flex items-center gap-1 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(block.highlightFirstCol)}
                onChange={(e) =>
                  updateBlock(block.id, (b) =>
                    b.type === 'table'
                      ? { ...b, highlightFirstCol: e.target.checked }
                      : b
                  )
                }
                className="accent-[#4AB91E]"
              />
              <span>1. Spalte hervorheben</span>
            </label>
            <label className="inline-flex items-center gap-1 cursor-pointer">
              <input
                type="checkbox"
                checked={block.striped !== false}
                onChange={(e) =>
                  updateBlock(block.id, (b) =>
                    b.type === 'table' ? { ...b, striped: e.target.checked } : b
                  )
                }
                className="accent-[#4AB91E]"
              />
              <span>Zebra</span>
            </label>
            <label className="inline-flex items-center gap-1 cursor-pointer">
              <input
                type="checkbox"
                checked={block.bordered !== false}
                onChange={(e) =>
                  updateBlock(block.id, (b) =>
                    b.type === 'table' ? { ...b, bordered: e.target.checked } : b
                  )
                }
                className="accent-[#4AB91E]"
              />
              <span>Rahmen</span>
            </label>
          </div>
        </div>

        {/* Editable Table Grid (scaled preview width) */}
        <div
          style={
            currentWidthPct < 100
              ? { width: `${currentWidthPct}%`, maxWidth: '100%' }
              : undefined
          }
          className={`aap-shadow-inset overflow-x-auto rounded-xl border border-black/80 bg-[#0A0908] ${
            currentWidthPct >= 100
              ? 'w-full'
              : block.align === 'left'
              ? 'mr-auto'
              : block.align === 'right'
              ? 'ml-auto'
              : 'mx-auto'
          }`}
        >
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-black/80 bg-[#131110]/70">
                {safeHeaders.map((_, colIdx) => {
                  const colAlign = safeColAligns[colIdx];
                  return (
                    <th key={colIdx} className="p-1.5 text-left align-middle">
                      <div className="flex items-center justify-between gap-1 rounded bg-[#0A0908] px-1.5 py-0.5 text-[10px] text-[#F2EDE8]/65">
                        <span className="font-mono">Sp {colIdx + 1}</span>
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => cycleColAlign(colIdx)}
                            title={`Ausrichtung: ${colAlign} (Klicken zum Wechseln)`}
                            className="rounded p-0.5 text-[#5CD62E] hover:bg-white/10 cursor-pointer"
                          >
                            {colAlign === 'center' ? (
                              <AlignCenter className="h-3 w-3" />
                            ) : colAlign === 'right' ? (
                              <AlignRight className="h-3 w-3" />
                            ) : (
                              <AlignLeft className="h-3 w-3" />
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={colIdx === 0}
                            onClick={() => moveColumn(colIdx, -1)}
                            title="Spalte nach links"
                            className="rounded p-0.5 hover:bg-white/10 disabled:opacity-25 cursor-pointer"
                          >
                            <ArrowLeft className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={colIdx === colCount - 1}
                            onClick={() => moveColumn(colIdx, 1)}
                            title="Spalte nach rechts"
                            className="rounded p-0.5 hover:bg-white/10 disabled:opacity-25 cursor-pointer"
                          >
                            <ArrowRight className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={colCount <= 1}
                            onClick={() => removeColumn(colIdx)}
                            title="Spalte entfernen"
                            className="rounded p-0.5 text-[#F0715E] hover:bg-white/10 disabled:opacity-25 cursor-pointer"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    </th>
                  );
                })}
                <th className="w-20 p-1.5 text-center text-[10px] text-[#F2EDE8]/45">
                  Zeile
                </th>
              </tr>

              {block.hasHeaderRow !== false && (
                <tr className="border-b border-black/90 bg-white/[0.04]">
                  {safeHeaders.map((hdr, colIdx) => {
                    const colAlign = safeColAligns[colIdx];
                    return (
                      <th
                        key={colIdx}
                        className={`p-1 ${
                          block.bordered !== false && colIdx > 0
                            ? 'border-l border-black/60'
                            : ''
                        }`}
                      >
                        <input
                          type="text"
                          value={hdr}
                          onFocus={(e) =>
                            registerActiveField(
                              e.currentTarget,
                              () => hdr,
                              (nextVal) =>
                                updateBlock(block.id, (b) => {
                                  if (b.type !== 'table') return b;
                                  const nextHeaders = [...safeHeaders];
                                  nextHeaders[colIdx] = nextVal;
                                  return { ...b, headers: nextHeaders };
                                })
                            )
                          }
                          onChange={(e) =>
                            updateBlock(block.id, (b) => {
                              if (b.type !== 'table') return b;
                              const nextHeaders = [...safeHeaders];
                              nextHeaders[colIdx] = e.target.value;
                              return { ...b, headers: nextHeaders };
                            })
                          }
                          placeholder={`Kopf ${colIdx + 1}`}
                          style={{ textAlign: colAlign }}
                          className={`w-full rounded bg-transparent font-semibold text-[#5CD62E] focus:bg-[#131110] focus:outline-none ${cellInputSizeCls}`}
                        />
                      </th>
                    );
                  })}
                  <th className="p-1 text-center text-[10px] text-[#5CD62E]/70">
                    Kopf
                  </th>
                </tr>
              )}
            </thead>

            <tbody className="divide-y divide-black/75">
              {safeRows.map((row, rowIdx) => (
                <tr
                  key={rowIdx}
                  className={
                    block.striped !== false && rowIdx % 2 === 1
                      ? 'bg-white/[0.025]'
                      : ''
                  }
                >
                  {row.map((cell, colIdx) => {
                    const colAlign = safeColAligns[colIdx];
                    const isFirstCol = Boolean(block.highlightFirstCol) && colIdx === 0;
                    return (
                      <td
                        key={colIdx}
                        className={`p-1 ${
                          block.bordered !== false && colIdx > 0
                            ? 'border-l border-black/55'
                            : ''
                        } ${isFirstCol ? 'bg-white/[0.02]' : ''}`}
                      >
                        <input
                          type="text"
                          value={cell}
                          onFocus={(e) =>
                            registerActiveField(
                              e.currentTarget,
                              () => cell,
                              (nextVal) =>
                                updateBlock(block.id, (b) => {
                                  if (b.type !== 'table') return b;
                                  const nextRows = safeRows.map((r, rIdx) =>
                                    rIdx === rowIdx
                                      ? r.map((c, cIdx) => (cIdx === colIdx ? nextVal : c))
                                      : r
                                  );
                                  return { ...b, rows: nextRows };
                                })
                            )
                          }
                          onChange={(e) =>
                            updateBlock(block.id, (b) => {
                              if (b.type !== 'table') return b;
                              const nextRows = safeRows.map((r, rIdx) =>
                                rIdx === rowIdx
                                  ? r.map((c, cIdx) => (cIdx === colIdx ? e.target.value : c))
                                  : r
                              );
                              return { ...b, rows: nextRows };
                            })
                          }
                          placeholder="Zelle..."
                          style={{ textAlign: colAlign }}
                          className={`w-full rounded bg-transparent focus:bg-[#131110] focus:outline-none ${cellInputSizeCls} ${
                            isFirstCol
                              ? 'font-semibold text-[#F2EDE8]'
                              : 'text-[#F2EDE8]/88'
                          }`}
                        />
                      </td>
                    );
                  })}
                  <td className="p-1">
                    <div className="flex items-center justify-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => addRow(rowIdx)}
                        title="Zeile darunter einfügen"
                        className="rounded p-1 text-[#5CD62E] hover:bg-white/10 cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={rowIdx === 0}
                        onClick={() => moveRow(rowIdx, -1)}
                        title="Nach oben"
                        className="rounded p-1 text-[#F2EDE8]/60 hover:bg-white/10 disabled:opacity-25 cursor-pointer"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={rowIdx === safeRows.length - 1}
                        onClick={() => moveRow(rowIdx, 1)}
                        title="Nach unten"
                        className="rounded p-1 text-[#F2EDE8]/60 hover:bg-white/10 disabled:opacity-25 cursor-pointer"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={safeRows.length <= 1}
                        onClick={() => removeRow(rowIdx)}
                        title="Zeile löschen"
                        className="rounded p-1 text-[#F0715E] hover:bg-white/10 disabled:opacity-25 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <input
            type="text"
            value={block.caption || ''}
            onFocus={(e) =>
              registerActiveField(
                e.currentTarget,
                () => block.caption || '',
                (nextVal) =>
                  updateBlock(block.id, (b) =>
                    b.type === 'table' ? { ...b, caption: nextVal } : b
                  )
              )
            }
            onChange={(e) =>
              updateBlock(block.id, (b) =>
                b.type === 'table' ? { ...b, caption: e.target.value } : b
              )
            }
            placeholder="Tabellen-Unterschrift / Quelle (optional)..."
            className="aap-shadow-inset min-w-[200px] flex-1 rounded-lg bg-[#131110] px-3 py-1.5 text-[11px] text-[#F2EDE8]/85"
          />
          <span className="text-[10px] text-[#F2EDE8]/50">
            Tipp: Text in Zellen markieren für Fett, Farbe, Seiten- oder [[Kategorie:...]]-Links.
          </span>
        </div>
      </div>
    );
  };

  const renderCustomLoreGraphEditor = (
    block: Extract<WikiBlock, { type: 'lore_graph' }>
  ) => (
    <div className="space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Network className="h-4 w-4 text-[#5CD62E]" />
          <input
            type="text"
            value={block.title || ''}
            onChange={(e) =>
              updateBlock(block.id, (b) =>
                b.type === 'lore_graph' ? { ...b, title: e.target.value } : b
              )
            }
            placeholder="Graph-Titel..."
            className="aap-shadow-inset rounded-lg bg-[#131110] px-3 py-1.5 font-semibold text-[#F2EDE8]"
          />
          <label className="flex items-center gap-1.5 text-[11px] text-[#F2EDE8]/70">
            Höhe:
            <input
              type="number"
              min={240}
              max={640}
              step={20}
              value={block.heightPx || 360}
              onChange={(e) =>
                updateBlock(block.id, (b) =>
                  b.type === 'lore_graph'
                    ? { ...b, heightPx: Number(e.target.value) }
                    : b
                )
              }
              className="aap-shadow-inset w-20 rounded bg-[#131110] px-2 py-1 font-mono text-[#5CD62E]"
            />
          </label>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              const newNode: CustomGraphNode = {
                id: uid('gn'),
                label: `Knoten ${block.nodes.length + 1}`,
                color: '#4AB91E',
                x: 20 + ((block.nodes.length * 19) % 60),
                y: 25 + ((block.nodes.length * 23) % 50),
              };
              updateBlock(block.id, (b) =>
                b.type === 'lore_graph'
                  ? { ...b, nodes: [...b.nodes, newNode] }
                  : b
              );
            }}
            className="aap-shadow-control rounded-lg bg-[#131110] px-2.5 py-1 font-semibold text-[#5CD62E] cursor-pointer"
          >
            + Knoten
          </button>
          <button
            type="button"
            disabled={block.nodes.length < 2}
            onClick={() => {
              if (block.nodes.length < 2) return;
              const newEdge: CustomGraphEdge = {
                id: uid('ge'),
                sourceId: block.nodes[0].id,
                targetId: block.nodes[block.nodes.length - 1].id,
                label: 'Beziehung',
                color: '#5CD62E',
                dashed: false,
              };
              updateBlock(block.id, (b) =>
                b.type === 'lore_graph'
                  ? { ...b, edges: [...b.edges, newEdge] }
                  : b
              );
            }}
            className="aap-shadow-control rounded-lg bg-[#131110] px-2.5 py-1 font-semibold text-[#F0715E] disabled:opacity-40 cursor-pointer"
          >
            + Verbindung
          </button>
        </div>
      </div>

      {/* Live Preview Canvas */}
      <div className="aap-shadow-inset relative h-52 w-full overflow-hidden rounded-xl bg-[#070605]">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full">
          {block.edges.map((edge) => {
            const from = block.nodes.find((n) => n.id === edge.sourceId);
            const to = block.nodes.find((n) => n.id === edge.targetId);
            if (!from || !to) return null;
            const fx = from.x ?? 50;
            const fy = from.y ?? 50;
            const tx = to.x ?? 50;
            const ty = to.y ?? 50;
            return (
              <g key={edge.id}>
                <line
                  x1={fx}
                  y1={fy}
                  x2={tx}
                  y2={ty}
                  stroke={edge.color || '#5CD62E'}
                  strokeWidth="0.7"
                  strokeDasharray={edge.dashed ? '2 1.2' : undefined}
                />
                {edge.label && (
                  <text
                    x={(fx + tx) / 2}
                    y={(fy + ty) / 2 - 1}
                    textAnchor="middle"
                    fill="#F2EDE8"
                    fontSize="3.2"
                  >
                    {edge.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
        {block.nodes.map((node) => (
          <div
            key={node.id}
            style={{
              left: `${node.x ?? 50}%`,
              top: `${node.y ?? 50}%`,
              borderColor: node.color,
            }}
            className="aap-shadow-control absolute -translate-x-1/2 -translate-y-1/2 rounded-lg border-2 bg-[#131110] px-2.5 py-1 text-[11px] font-semibold text-[#F2EDE8]"
          >
            {node.label}
          </div>
        ))}
      </div>

      {/* Nodes List */}
      <div className="space-y-1.5">
        <p className="text-[11px] font-semibold text-[#F2EDE8]/70">
          Knoten ({block.nodes.length})
        </p>
        {block.nodes.map((node) => (
          <div
            key={node.id}
            className="aap-shadow-inset grid grid-cols-1 gap-1.5 rounded-lg bg-[#131110] p-2 sm:grid-cols-[auto_1fr_1fr_64px_64px_auto]"
          >
            <input
              type="color"
              value={node.color}
              onChange={(e) =>
                updateBlock(block.id, (b) =>
                  b.type === 'lore_graph'
                    ? {
                        ...b,
                        nodes: b.nodes.map((n) =>
                          n.id === node.id ? { ...n, color: e.target.value } : n
                        ),
                      }
                    : b
                )
              }
              className="h-7 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
            />
            <input
              type="text"
              value={node.label}
              onChange={(e) =>
                updateBlock(block.id, (b) =>
                  b.type === 'lore_graph'
                    ? {
                        ...b,
                        nodes: b.nodes.map((n) =>
                          n.id === node.id ? { ...n, label: e.target.value } : n
                        ),
                      }
                    : b
                )
              }
              placeholder="Knotenname..."
              className="aap-shadow-inset rounded bg-[#0A0908] px-2 py-1 text-[11px] text-[#F2EDE8]"
            />
            <select
              value={node.linkSlug || ''}
              onChange={(e) =>
                updateBlock(block.id, (b) =>
                  b.type === 'lore_graph'
                    ? {
                        ...b,
                        nodes: b.nodes.map((n) =>
                          n.id === node.id
                            ? { ...n, linkSlug: e.target.value || undefined }
                            : n
                        ),
                      }
                    : b
                )
              }
              className="aap-shadow-inset rounded bg-[#0A0908] px-2 py-1 text-[11px] text-[#5CD62E]"
            >
              <option value="">Kein Wiki-Link</option>
              {allPages.map((p) => (
                <option key={p.slug} value={p.slug}>
                  {p.title}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={5}
              max={95}
              value={Math.round(node.x ?? 50)}
              onChange={(e) =>
                updateBlock(block.id, (b) =>
                  b.type === 'lore_graph'
                    ? {
                        ...b,
                        nodes: b.nodes.map((n) =>
                          n.id === node.id ? { ...n, x: Number(e.target.value) } : n
                        ),
                      }
                    : b
                )
              }
              title="X (%)"
              className="aap-shadow-inset rounded bg-[#0A0908] px-1.5 py-1 font-mono text-[11px] text-[#F2EDE8]"
            />
            <input
              type="number"
              min={8}
              max={92}
              value={Math.round(node.y ?? 50)}
              onChange={(e) =>
                updateBlock(block.id, (b) =>
                  b.type === 'lore_graph'
                    ? {
                        ...b,
                        nodes: b.nodes.map((n) =>
                          n.id === node.id ? { ...n, y: Number(e.target.value) } : n
                        ),
                      }
                    : b
                )
              }
              title="Y (%)"
              className="aap-shadow-inset rounded bg-[#0A0908] px-1.5 py-1 font-mono text-[11px] text-[#F2EDE8]"
            />
            <button
              type="button"
              onClick={() =>
                updateBlock(block.id, (b) =>
                  b.type === 'lore_graph'
                    ? {
                        ...b,
                        nodes: b.nodes.filter((n) => n.id !== node.id),
                        edges: b.edges.filter(
                          (ed) => ed.sourceId !== node.id && ed.targetId !== node.id
                        ),
                      }
                    : b
                )
              }
              className="px-1 text-[#F0715E] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Edges List */}
      <div className="space-y-1.5">
        <p className="text-[11px] font-semibold text-[#F2EDE8]/70">
          Verbindungen ({block.edges.length})
        </p>
        {block.edges.map((edge) => (
          <div
            key={edge.id}
            className="aap-shadow-inset grid grid-cols-1 gap-1.5 rounded-lg bg-[#131110] p-2 sm:grid-cols-[1fr_1fr_1.2fr_auto_auto_auto]"
          >
            <select
              value={edge.sourceId}
              onChange={(e) =>
                updateBlock(block.id, (b) =>
                  b.type === 'lore_graph'
                    ? {
                        ...b,
                        edges: b.edges.map((ed) =>
                          ed.id === edge.id ? { ...ed, sourceId: e.target.value } : ed
                        ),
                      }
                    : b
                )
              }
              className="aap-shadow-inset rounded bg-[#0A0908] px-2 py-1 text-[11px] text-[#F2EDE8]"
            >
              {block.nodes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.label}
                </option>
              ))}
            </select>
            <select
              value={edge.targetId}
              onChange={(e) =>
                updateBlock(block.id, (b) =>
                  b.type === 'lore_graph'
                    ? {
                        ...b,
                        edges: b.edges.map((ed) =>
                          ed.id === edge.id ? { ...ed, targetId: e.target.value } : ed
                        ),
                      }
                    : b
                )
              }
              className="aap-shadow-inset rounded bg-[#0A0908] px-2 py-1 text-[11px] text-[#F2EDE8]"
            >
              {block.nodes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.label}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={edge.label}
              onChange={(e) =>
                updateBlock(block.id, (b) =>
                  b.type === 'lore_graph'
                    ? {
                        ...b,
                        edges: b.edges.map((ed) =>
                          ed.id === edge.id ? { ...ed, label: e.target.value } : ed
                        ),
                      }
                    : b
                )
              }
              placeholder="Beschriftung..."
              className="aap-shadow-inset rounded bg-[#0A0908] px-2 py-1 text-[11px] text-[#F2EDE8]"
            />
            <input
              type="color"
              value={edge.color || '#5CD62E'}
              onChange={(e) =>
                updateBlock(block.id, (b) =>
                  b.type === 'lore_graph'
                    ? {
                        ...b,
                        edges: b.edges.map((ed) =>
                          ed.id === edge.id ? { ...ed, color: e.target.value } : ed
                        ),
                      }
                    : b
                )
              }
              className="h-7 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
            />
            <button
              type="button"
              onClick={() =>
                updateBlock(block.id, (b) =>
                  b.type === 'lore_graph'
                    ? {
                        ...b,
                        edges: b.edges.map((ed) =>
                          ed.id === edge.id ? { ...ed, dashed: !ed.dashed } : ed
                        ),
                      }
                    : b
                )
              }
              className={`rounded px-2 py-1 text-[10px] font-semibold cursor-pointer ${
                edge.dashed
                  ? 'bg-[#C4170A]/25 text-[#F0715E]'
                  : 'bg-[#0A0908] text-[#F2EDE8]/70'
              }`}
            >
              {edge.dashed ? 'Gestrichelt' : 'Durchgezogen'}
            </button>
            <button
              type="button"
              onClick={() =>
                updateBlock(block.id, (b) =>
                  b.type === 'lore_graph'
                    ? { ...b, edges: b.edges.filter((ed) => ed.id !== edge.id) }
                    : b
                )
              }
              className="px-1 text-[#F0715E] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );

  const renderHotspotMapBlockEditor = (
    block: Extract<WikiBlock, { type: 'hotspot_map' }>
  ) => {
    const customMap = block.customMap || {
      id: uid('cmap'),
      title: block.title || 'Eigene Karte',
      description: '',
      imageUrl: '/temp/temp-bad-voslau-map.svg',
      spots: [],
      updatedAt: new Date().toISOString(),
    };
    const isCustom = block.mapMode === 'custom';
    const isPlacing = placingPinBlockId === block.id;
    const zoom = customMapZooms[block.id] ?? 1;
    const pan = customMapPans[block.id] ?? { x: 0, y: 0 };

    const setZoomForBlock = (nextZoomRaw: number) => {
      const clamped = Math.max(1, Math.min(4, Number(nextZoomRaw.toFixed(2))));
      setCustomMapZooms((prev) => ({ ...prev, [block.id]: clamped }));
      if (clamped <= 1) {
        setCustomMapPans((prev) => ({ ...prev, [block.id]: { x: 0, y: 0 } }));
      }
    };

    const clampBlockPan = (nx: number, ny: number, z: number, rect?: DOMRect) => {
      if (z <= 1 || !rect) return { x: 0, y: 0 };
      const maxX = ((z - 1) * rect.width) / 2;
      const maxY = ((z - 1) * rect.height) / 2;
      return {
        x: Math.max(-maxX, Math.min(maxX, nx)),
        y: Math.max(-maxY, Math.min(maxY, ny)),
      };
    };

    return (
      <div className="space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#5CD62E]">
            <MapPin className="h-3.5 w-3.5" /> Interaktive Karte
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                updateBlock(block.id, (b) =>
                  b.type === 'hotspot_map' ? { ...b, mapMode: 'global' } : b
                )
              }
              className={`aap-shadow-control rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                !isCustom ? 'aap-gradient-bg text-white' : 'bg-[#131110] text-[#F2EDE8]/70'
              }`}
            >
              Weltkarte wählen
            </button>
            <button
              type="button"
              onClick={() =>
                updateBlock(block.id, (b) =>
                  b.type === 'hotspot_map'
                    ? { ...b, mapMode: 'custom', customMap }
                    : b
                )
              }
              className={`aap-shadow-control rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                isCustom ? 'aap-gradient-bg text-white' : 'bg-[#131110] text-[#F2EDE8]/70'
              }`}
            >
              Eigenes Bild mit Pins
            </button>
          </div>
        </div>

        {!isCustom ? (
          <select
            value={block.mapId}
            onChange={(e) =>
              updateBlock(block.id, (b) =>
                b.type === 'hotspot_map' ? { ...b, mapId: e.target.value } : b
              )
            }
            className="aap-shadow-inset w-full rounded-lg bg-[#131110] px-3 py-2 text-xs text-[#F2EDE8]"
          >
            {hotspotMaps.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title} ({m.realm === 'underworld' ? 'Unterwelt' : 'Oberwelt'})
              </option>
            ))}
          </select>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={customMap.title}
                onChange={(e) =>
                  updateBlock(block.id, (b) =>
                    b.type === 'hotspot_map'
                      ? {
                          ...b,
                          customMap: { ...customMap, title: e.target.value },
                        }
                      : b
                  )
                }
                placeholder="Kartentitel..."
                className="aap-shadow-inset flex-1 min-w-[160px] rounded-lg bg-[#131110] px-2.5 py-1.5 text-xs text-[#F2EDE8]"
              />
              <button
                type="button"
                onClick={() =>
                  setMediaTarget({ kind: 'custom_map_image', blockId: block.id })
                }
                className="aap-shadow-control rounded-lg bg-[#131110] px-3 py-1.5 text-[11px] font-semibold text-[#5CD62E] cursor-pointer"
              >
                Kartenbild wählen
              </button>
              <button
                type="button"
                onClick={() =>
                  setPlacingPinBlockId(isPlacing ? null : block.id)
                }
                className={`aap-shadow-control rounded-lg px-3 py-1.5 text-[11px] font-semibold cursor-pointer ${
                  isPlacing
                    ? 'aap-gradient-bg text-white'
                    : 'bg-[#131110] text-[#F0715E]'
                }`}
              >
                {isPlacing ? 'Auf Bild klicken zum Pin setzen...' : '+ Pin auf Bild setzen'}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <input
                type="text"
                value={customMap.description || ''}
                onChange={(e) =>
                  updateBlock(block.id, (b) =>
                    b.type === 'hotspot_map'
                      ? {
                          ...b,
                          customMap: { ...customMap, description: e.target.value },
                        }
                      : b
                  )
                }
                placeholder="Kartenbeschreibung (optional)..."
                className="aap-shadow-inset min-w-[200px] flex-1 rounded-lg bg-[#131110] px-2.5 py-1.5 text-[11px] text-[#F2EDE8]"
              />
              <div className="aap-shadow-inset flex items-center gap-1 rounded-lg bg-[#131110] p-1">
                <button
                  type="button"
                  onClick={() => setZoomForBlock(zoom - 0.5)}
                  disabled={zoom <= 1}
                  title="Herauszoomen"
                  className="rounded p-1 text-[#F2EDE8]/75 hover:bg-black/40 disabled:opacity-30 cursor-pointer"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <span className="min-w-[44px] text-center font-mono text-[10px] text-[#5CD62E] tabular-nums">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoomForBlock(zoom + 0.5)}
                  disabled={zoom >= 4}
                  title="Hineinzoomen"
                  className="rounded p-1 text-[#F2EDE8]/75 hover:bg-black/40 disabled:opacity-30 cursor-pointer"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
                {zoom > 1 && (
                  <button
                    type="button"
                    onClick={() => setZoomForBlock(1)}
                    title="Zoom zurücksetzen"
                    className="rounded p-1 text-[#F0715E] hover:bg-black/40 cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>

            <div
              onPointerDown={(e) => {
                if (zoom <= 1) return;
                setDraggingMapBlockId(block.id);
                customMapPanDragRef.current = {
                  blockId: block.id,
                  startX: e.clientX,
                  startY: e.clientY,
                  originX: pan.x,
                  originY: pan.y,
                  moved: false,
                };
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                const drag = customMapPanDragRef.current;
                if (!drag || drag.blockId !== block.id) return;
                const dx = e.clientX - drag.startX;
                const dy = e.clientY - drag.startY;
                if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
                  drag.moved = true;
                }
                const rect = e.currentTarget.getBoundingClientRect();
                const clamped = clampBlockPan(
                  drag.originX + dx,
                  drag.originY + dy,
                  zoom,
                  rect
                );
                setCustomMapPans((prev) => ({ ...prev, [block.id]: clamped }));
              }}
              onPointerUp={() => {
                setDraggingMapBlockId((cur) => (cur === block.id ? null : cur));
                setTimeout(() => {
                  if (customMapPanDragRef.current?.blockId === block.id) {
                    customMapPanDragRef.current = null;
                  }
                }, 40);
              }}
              onClick={(e) => {
                if (!isPlacing) return;
                if (customMapPanDragRef.current?.moved) return;
                const layer = customMapLayerRefs.current[block.id] || e.currentTarget;
                const rect = layer.getBoundingClientRect();
                const x = Math.round(((e.clientX - rect.left) / rect.width) * 100);
                const y = Math.round(((e.clientY - rect.top) / rect.height) * 100);
                const newSpot: HotspotSpot = {
                  id: uid('spot'),
                  x: Math.max(2, Math.min(98, x)),
                  y: Math.max(2, Math.min(98, y)),
                  label: `Pin ${customMap.spots.length + 1}`,
                  summary: '',
                  targetSlug: '',
                  kind: 'Ort',
                };
                updateBlock(block.id, (b) =>
                  b.type === 'hotspot_map'
                    ? {
                        ...b,
                        customMap: {
                          ...customMap,
                          spots: [...customMap.spots, newSpot],
                        },
                      }
                    : b
                );
                setPlacingPinBlockId(null);
              }}
              onDoubleClick={() => setZoomForBlock(zoom >= 2.2 ? 1 : zoom + 0.8)}
              className={`aap-shadow-inset relative aspect-[16/9] w-full overflow-hidden rounded-xl bg-[#070605] select-none touch-none ${
                isPlacing
                  ? 'cursor-crosshair ring-2 ring-[#4AB91E]'
                  : zoom > 1
                  ? 'cursor-grab active:cursor-grabbing'
                  : ''
              }`}
            >
              <div
                ref={(el) => {
                  customMapLayerRefs.current[block.id] = el;
                }}
                style={{
                  transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
                  transformOrigin: 'center center',
                  transition: draggingMapBlockId === block.id ? 'none' : 'transform 180ms ease-out',
                }}
                className="relative h-full w-full"
              >
                <img
                  src={withBasePath(customMap.imageUrl)}
                  alt={customMap.title}
                  draggable={false}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
                {customMap.spots.map((sp) => (
                  <div
                    key={sp.id}
                    style={{
                      left: `${sp.x}%`,
                      top: `${sp.y}%`,
                      transform: `translate(-50%, -50%) scale(${1 / zoom})`,
                    }}
                    className="absolute"
                  >
                    <div className="aap-gradient-bg aap-shadow-control flex h-5 w-5 items-center justify-center rounded-full text-white ring-1 ring-black/60">
                      <MapPin className="h-2.5 w-2.5" />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {customMap.spots.map((sp) => (
              <div
                key={sp.id}
                className="aap-shadow-inset grid grid-cols-1 gap-1.5 rounded-lg bg-[#131110] p-2 sm:grid-cols-[1fr_1fr_1fr_auto]"
              >
                <input
                  type="text"
                  value={sp.label}
                  onChange={(e) =>
                    updateBlock(block.id, (b) =>
                      b.type === 'hotspot_map'
                        ? {
                            ...b,
                            customMap: {
                              ...customMap,
                              spots: customMap.spots.map((s) =>
                                s.id === sp.id ? { ...s, label: e.target.value } : s
                              ),
                            },
                          }
                        : b
                    )
                  }
                  placeholder="Pin-Name..."
                  className="aap-shadow-inset rounded bg-[#0A0908] px-2 py-1 text-[11px] text-[#F2EDE8]"
                />
                <input
                  type="text"
                  value={sp.summary}
                  onChange={(e) =>
                    updateBlock(block.id, (b) =>
                      b.type === 'hotspot_map'
                        ? {
                            ...b,
                            customMap: {
                              ...customMap,
                              spots: customMap.spots.map((s) =>
                                s.id === sp.id ? { ...s, summary: e.target.value } : s
                              ),
                            },
                          }
                        : b
                    )
                  }
                  placeholder="Kurzbeschreibung..."
                  className="aap-shadow-inset rounded bg-[#0A0908] px-2 py-1 text-[11px] text-[#F2EDE8]"
                />
                <select
                  value={sp.targetSlug}
                  onChange={(e) =>
                    updateBlock(block.id, (b) =>
                      b.type === 'hotspot_map'
                        ? {
                            ...b,
                            customMap: {
                              ...customMap,
                              spots: customMap.spots.map((s) =>
                                s.id === sp.id ? { ...s, targetSlug: e.target.value } : s
                              ),
                            },
                          }
                        : b
                    )
                  }
                  className="aap-shadow-inset rounded bg-[#0A0908] px-2 py-1 text-[11px] text-[#5CD62E]"
                >
                  <option value="">Kein Artikel-Ziel</option>
                  {allPages.map((p) => (
                    <option key={p.slug} value={p.slug}>
                      {p.title}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() =>
                    updateBlock(block.id, (b) =>
                      b.type === 'hotspot_map'
                        ? {
                            ...b,
                            customMap: {
                              ...customMap,
                              spots: customMap.spots.filter((s) => s.id !== sp.id),
                            },
                          }
                        : b
                    )
                  }
                  className="px-1 text-[#F0715E] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4 pb-20">
      {/* 1. FANDOM-STYLE TOP EDITOR BAR (SEITE BEARBEITEN + 3-MODE SWITCHER + SAVE) */}
      <div className="aap-shadow-panel sticky top-[54px] z-30 rounded-2xl bg-[#131110]/96 backdrop-blur-md overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-b border-black/80">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-[10px] font-semibold tracking-[0.2em] uppercase text-[#F0715E]">
                {isNewPage ? 'Neue Seite erstellen' : 'Seite bearbeiten'}
              </p>
              {isDirty && (
                <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300 border border-amber-400/35">
                  <AlertTriangle className="h-3 w-3" />
                  Ungespeicherte Änderungen
                </span>
              )}
              {lastAutosavedAt && (
                <span
                  title="Lokal im Browser zwischengespeichert"
                  className="inline-flex items-center gap-1 rounded border border-[#4AB91E]/35 bg-[#4AB91E]/15 px-2 py-0.5 text-[10px] font-medium text-[#5CD62E] tabular-nums"
                >
                  Autosave ·{' '}
                  {new Date(lastAutosavedAt).toLocaleTimeString('de-AT', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  })}
                </span>
              )}
            </div>
            <h2 className="truncate font-display text-xl font-semibold text-[#F2EDE8]">
              {title.trim() || 'Unbenannte Seite'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* 3-Mode Editor Switcher */}
            <div className="aap-shadow-inset flex items-center rounded-xl bg-[#0A0908] p-1">
              <button
                type="button"
                onClick={() => switchEditorMode('visual')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  mode === 'visual'
                    ? 'aap-gradient-bg text-white shadow'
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
                    ? 'aap-gradient-bg text-white shadow'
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
                    ? 'aap-gradient-bg text-white shadow'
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
              className={`aap-shadow-control inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                settingsOpen
                  ? 'border-[#4AB91E] bg-[#4AB91E]/15 text-[#5CD62E]'
                  : 'bg-[#0A0908] text-[#F2EDE8]/80 hover:text-white'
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
              className="aap-shadow-control hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-[#0A0908] px-3.5 py-1.5 text-xs font-medium text-[#5CD62E] hover:border-[#4AB91E] whitespace-nowrap cursor-pointer"
            >
              <FileCode2 className="h-3.5 w-3.5" />
              <span>Fandom Import</span>
            </button>

            {!isNewPage && canDelete && onDelete && (
              confirmDelete ? (
                <div className="aap-shadow-control flex items-center gap-1.5 rounded-xl border border-[#C4170A] bg-[#C4170A]/20 px-3 py-1">
                  <button
                    type="button"
                    onClick={() => onDelete(initialPage.slug)}
                    className="rounded-lg bg-[#C4170A] px-2.5 py-0.5 text-[11px] font-semibold text-white cursor-pointer"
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
                  className="aap-shadow-control rounded-xl bg-[#0A0908] p-2 text-[#F0715E] hover:bg-[#C4170A]/20 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )
            )}

            <button
              type="button"
              onClick={handleRequestCancel}
              className="aap-shadow-control inline-flex items-center gap-1 rounded-xl bg-[#0A0908] px-3.5 py-1.5 text-xs font-medium text-[#F2EDE8]/80 hover:text-white whitespace-nowrap cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              <span>Abbrechen</span>
            </button>

            <button
              type="button"
              onClick={handleSave}
              className="aap-gradient-bg aap-shadow-control inline-flex items-center gap-1.5 rounded-xl px-5 py-1.5 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Speichern</span>
            </button>
          </div>
        </div>

        {activeOtherEditors && activeOtherEditors.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b border-amber-500/35 bg-amber-500/15 px-5 py-2 text-xs text-amber-200">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300" />
            <span>
              <strong>Gleichzeitige Bearbeitung:</strong>{' '}
              {activeOtherEditors.map((e) => e.editorDisplayName).join(', ')} bearbeitet diese Seite ebenfalls gerade. Bitte stimmt eure Änderungen ab.
            </span>
          </div>
        )}

        {/* SORTED & LABELED VISUAL RIBBON TOOLBAR (Active in Visual Live Mode) */}
        {mode === 'visual' && (
          <div className="flex flex-wrap items-center gap-2 bg-[#0A0908]/95 px-4 py-2 text-xs">
            {/* Gruppe 1: Überschriften */}
            <div className="flex items-center gap-1 rounded-lg bg-[#131110]/70 px-1.5 py-1">
              <span className="px-1 text-[9px] font-bold uppercase tracking-wider text-[#F2EDE8]/45">
                Titel
              </span>
              {(
                [
                  [1, Heading1, 'H1'],
                  [2, Heading2, 'H2'],
                  [3, Heading3, 'H3'],
                  [4, Heading4, 'H4'],
                ] as const
              ).map(([lvl, Icon, lbl]) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => addBlock('heading', { level: lvl })}
                  title={`Überschrift ${lbl}`}
                  className="aap-shadow-control inline-flex items-center gap-1 rounded bg-[#0A0908] px-2 py-1 text-[11px] font-medium text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
                >
                  <Icon className="h-3 w-3 text-[#5CD62E]" />
                  <span>{lbl}</span>
                </button>
              ))}
            </div>

            {/* Gruppe 2: Text & Markierung (auch für Header & Boxen) */}
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#131110]/70 px-1.5 py-1">
              <span className="px-1 text-[9px] font-bold uppercase tracking-wider text-[#F2EDE8]/45">
                Text
              </span>
              <button
                type="button"
                onClick={() => addBlock('paragraph')}
                title="Neuer Textabsatz"
                className="aap-shadow-control inline-flex items-center gap-1 rounded bg-[#0A0908] px-2 py-1 text-[11px] font-medium text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
              >
                <Plus className="h-3 w-3 text-[#5CD62E]" />
                <span>Absatz</span>
              </button>

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() =>
                  applySelectionTransform((sel) => `**${sel}**`, '**Fett**')
                }
                title="Markierten Text fett formatieren"
                className="aap-shadow-control inline-flex h-6 w-6 items-center justify-center rounded bg-[#0A0908] text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
              >
                <Bold className="h-3 w-3" />
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() =>
                  applySelectionTransform((sel) => `*${sel}*`, '*Kursiv*')
                }
                title="Markierten Text kursiv formatieren"
                className="aap-shadow-control inline-flex h-6 w-6 items-center justify-center rounded bg-[#0A0908] text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
              >
                <Italic className="h-3 w-3" />
              </button>

              {/* Auswahl einfärben */}
              <div className="relative">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setColorPickerOpen((v) => !v)}
                  title="Markierten Text (auch Header oder Box-Text) einfärben"
                  className="aap-shadow-control inline-flex items-center gap-1 rounded bg-[#0A0908] px-2 py-1 text-[11px] font-medium text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-white/40"
                    style={{ backgroundColor: customTextColor }}
                  />
                  <span>Textfarbe</span>
                </button>
                {colorPickerOpen && (
                  <div
                    onMouseDown={(e) => e.preventDefault()}
                    className="aap-top-accent aap-shadow-panel absolute top-full left-0 z-50 mt-1.5 w-60 rounded-xl bg-[#131110] p-3 space-y-2.5"
                  >
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#F2EDE8]/60">
                      Auswahl färben (inkl. Header &amp; Boxen)
                    </p>
                    <div className="grid grid-cols-4 gap-1.5">
                      {TEXT_COLOR_SWATCHES.map((sw) => (
                        <button
                          key={sw.hex}
                          type="button"
                          title={sw.name}
                          onClick={() => {
                            setCustomTextColor(sw.hex);
                            applySelectionTransform(
                              (sel) => `{{farbe:${sw.hex}|${sel}}}`,
                              `{{farbe:${sw.hex}|Farbiger Text}}`
                            );
                            setColorPickerOpen(false);
                          }}
                          style={{ backgroundColor: sw.hex }}
                          className="h-6 rounded border border-black/80 transition-transform hover:scale-105 cursor-pointer"
                        />
                      ))}
                    </div>
                    <div className="flex items-center gap-2 border-t border-black/80 pt-2">
                      <input
                        type="color"
                        value={customTextColor}
                        onChange={(e) => setCustomTextColor(e.target.value)}
                        className="h-7 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          applySelectionTransform(
                            (sel) => `{{farbe:${customTextColor}|${sel}}}`,
                            `{{farbe:${customTextColor}|Farbiger Text}}`
                          );
                          setColorPickerOpen(false);
                        }}
                        className="aap-gradient-bg flex-1 rounded-lg py-1 text-[11px] font-semibold text-white cursor-pointer"
                      >
                        Anwenden
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Box-Formatierung auf Auswahl */}
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() =>
                  applySelectionTransform((sel) => `## ${sel}`, '## Zwischenüberschrift')
                }
                title="Auswahl als Überschrift (in Boxen/Text) setzen"
                className="aap-shadow-control inline-flex items-center gap-1 rounded bg-[#0A0908] px-1.5 py-1 text-[10px] font-semibold text-[#F2EDE8]/85 hover:border-[#4AB91E] cursor-pointer"
              >
                <span>##</span>
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() =>
                  applySelectionTransform(
                    (sel) =>
                      sel
                        .split('\n')
                        .map((line) => (line.startsWith('- ') ? line : `- ${line}`))
                        .join('\n'),
                    '- Listenpunkt'
                  )
                }
                title="Auswahl als Aufzählung formatieren (auch innerhalb von Boxen)"
                className="aap-shadow-control inline-flex h-6 w-6 items-center justify-center rounded bg-[#0A0908] text-[#F2EDE8]/85 hover:border-[#4AB91E] cursor-pointer"
              >
                <ListOrdered className="h-3 w-3" />
              </button>

              <div className="relative">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setLinkDropdownQuery('');
                    setToolbarLinkDropdownOpen((v) => !v);
                  }}
                  className="aap-shadow-control inline-flex items-center gap-1 rounded bg-[#0A0908] px-2 py-1 text-[11px] font-medium text-[#5CD62E] hover:border-[#4AB91E] cursor-pointer"
                >
                  <LinkIcon className="h-3 w-3" />
                  <span>Wiki-Link</span>
                </button>
                {toolbarLinkDropdownOpen && (
                  <div
                    onMouseDown={(e) => e.stopPropagation()}
                    className="aap-top-accent aap-shadow-panel absolute top-full left-0 z-50 mt-1.5 w-68 rounded-xl bg-[#131110] p-2 space-y-2"
                  >
                    <div className="aap-shadow-inset grid grid-cols-2 gap-1 rounded-lg bg-[#0A0908] p-0.5 text-[10px] font-semibold">
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => setLinkDropdownTab('pages')}
                        className={`rounded-md py-1 cursor-pointer ${
                          linkDropdownTab === 'pages'
                            ? 'aap-gradient-bg text-white'
                            : 'text-[#F2EDE8]/65 hover:text-white'
                        }`}
                      >
                        Seiten ({allPages.length})
                      </button>
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => setLinkDropdownTab('categories')}
                        className={`inline-flex items-center justify-center gap-1 rounded-md py-1 cursor-pointer ${
                          linkDropdownTab === 'categories'
                            ? 'aap-gradient-bg text-white'
                            : 'text-[#34D399]/85 hover:text-white'
                        }`}
                      >
                        <FolderOpen className="h-3 w-3" />
                        <span>Kategorien ({availableCategoryNames.length})</span>
                      </button>
                    </div>
                    <div className="relative">
                      <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3 w-3 -translate-y-1/2 text-[#F2EDE8]/45" />
                      <input
                        type="text"
                        value={linkDropdownQuery}
                        onChange={(e) => setLinkDropdownQuery(e.target.value)}
                        placeholder={
                          linkDropdownTab === 'pages' ? 'Seite suchen...' : 'Kategorie suchen...'
                        }
                        className="aap-shadow-inset w-full rounded-lg bg-[#0A0908] py-1 pr-2 pl-7 text-[11px] text-[#F2EDE8] focus:outline-none"
                      />
                    </div>
                    <div className="max-h-52 overflow-y-auto space-y-0.5">
                      {linkDropdownTab === 'pages'
                        ? allPages
                            .filter((p) => {
                              const q = linkDropdownQuery.trim().toLowerCase();
                              return (
                                !q ||
                                p.title.toLowerCase().includes(q) ||
                                p.slug.toLowerCase().includes(q)
                              );
                            })
                            .sort((a, b) =>
                              a.title.localeCompare(b.title, 'de', { sensitivity: 'base' })
                            )
                            .map((p) => (
                              <button
                                key={p.slug}
                                type="button"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => {
                                  applySelectionTransform(
                                    (sel) =>
                                      sel && sel !== 'Text'
                                        ? `[[${p.title}|${sel}]]`
                                        : `[[${p.title}]]`,
                                    `[[${p.title}]]`
                                  );
                                  setToolbarLinkDropdownOpen(false);
                                }}
                                className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[11px] text-[#F2EDE8] hover:bg-white/[0.06] cursor-pointer"
                              >
                                <span className="truncate">{p.title}</span>
                                <Plus className="h-3 w-3 shrink-0 text-[#4AB91E]" />
                              </button>
                            ))
                        : availableCategoryNames
                            .filter((cat) => {
                              const q = linkDropdownQuery.trim().toLowerCase();
                              return !q || cat.toLowerCase().includes(q);
                            })
                            .map((cat) => (
                              <button
                                key={cat}
                                type="button"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => {
                                  applySelectionTransform(
                                    (sel) =>
                                      sel && sel !== 'Text'
                                        ? `[[Kategorie:${cat}|${sel}]]`
                                        : `[[Kategorie:${cat}]]`,
                                    `[[Kategorie:${cat}]]`
                                  );
                                  setToolbarLinkDropdownOpen(false);
                                }}
                                className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-[11px] text-[#34D399] hover:bg-white/[0.06] cursor-pointer"
                              >
                                <span className="inline-flex min-w-0 items-center gap-1.5">
                                  <FolderOpen className="h-3 w-3 shrink-0 opacity-85" />
                                  <span className="truncate text-[#F2EDE8]">{cat}</span>
                                </span>
                                <Plus className="h-3 w-3 shrink-0 text-[#34D399]" />
                              </button>
                            ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Gruppe 3: Boxen & Struktur */}
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#131110]/70 px-1.5 py-1">
              <span className="px-1 text-[9px] font-bold uppercase tracking-wider text-[#F2EDE8]/45">
                Boxen
              </span>
              <button
                type="button"
                onClick={() => addBlock('callout', { calloutKind: 'summary' })}
                className="aap-shadow-control inline-flex items-center gap-1 rounded bg-[#0A0908] px-2 py-1 text-[11px] font-medium text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
              >
                <BookOpen className="h-3 w-3 text-[#5CD62E]" />
                <span>Zusammenfassung</span>
              </button>
              <button
                type="button"
                onClick={() => addBlock('list')}
                className="aap-shadow-control inline-flex items-center gap-1 rounded bg-[#0A0908] px-2 py-1 text-[11px] font-medium text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
              >
                <List className="h-3 w-3 text-[#5CD62E]" />
                <span>Liste</span>
              </button>
              <button
                type="button"
                onClick={() => addBlock('quote')}
                className="aap-shadow-control inline-flex items-center gap-1 rounded bg-[#0A0908] px-2 py-1 text-[11px] font-medium text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
              >
                <Quote className="h-3 w-3 text-[#5CD62E]" />
                <span>Zitat</span>
              </button>
              <button
                type="button"
                onClick={() => addBlock('tabs')}
                className="aap-shadow-control inline-flex items-center gap-1 rounded bg-[#0A0908] px-2 py-1 text-[11px] font-medium text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
              >
                <Layers className="h-3 w-3 text-[#5CD62E]" />
                <span>Reiter</span>
              </button>
              <button
                type="button"
                onClick={() => addBlock('infobox')}
                className="aap-shadow-control inline-flex items-center gap-1 rounded bg-[#0A0908] px-2 py-1 text-[11px] font-medium text-[#5CD62E] hover:border-[#4AB91E] cursor-pointer"
              >
                <LayoutList className="h-3 w-3" />
                <span>Infobox</span>
              </button>
              <button
                type="button"
                onClick={() => addBlock('spoiler')}
                className="aap-shadow-control inline-flex items-center gap-1 rounded bg-[#0A0908] px-2 py-1 text-[11px] font-medium text-[#F0715E] hover:border-[#C4170A] cursor-pointer"
              >
                <ShieldAlert className="h-3 w-3" />
                <span>Spoiler</span>
              </button>
            </div>

            {/* Gruppe 4: Medien & Daten */}
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#131110]/70 px-1.5 py-1">
              <span className="px-1 text-[9px] font-bold uppercase tracking-wider text-[#F2EDE8]/45">
                Medien
              </span>
              <button
                type="button"
                onClick={() => {
                  const created = addBlock('image', { align: 'center' });
                  setMediaTarget({ kind: 'image_block', blockId: created.id });
                }}
                className="aap-shadow-control inline-flex items-center gap-1 rounded bg-[#0A0908] px-2 py-1 text-[11px] font-medium text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
              >
                <ImageIcon className="h-3 w-3 text-[#F0715E]" />
                <span>Bild</span>
              </button>
              <button
                type="button"
                onClick={() => addBlock('gallery')}
                className="aap-shadow-control inline-flex items-center gap-1 rounded bg-[#0A0908] px-2 py-1 text-[11px] font-medium text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
              >
                <Images className="h-3 w-3 text-[#F0715E]" />
                <span>Galerie</span>
              </button>
              <button
                type="button"
                onClick={() => addBlock('stats')}
                className="aap-shadow-control inline-flex items-center gap-1 rounded bg-[#0A0908] px-2 py-1 text-[11px] font-medium text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
              >
                <BarChart3 className="h-3 w-3 text-[#5CD62E]" />
                <span>Werte</span>
              </button>
              <button
                type="button"
                onClick={() => addBlock('table')}
                className="aap-shadow-control inline-flex items-center gap-1 rounded bg-[#0A0908] px-2 py-1 text-[11px] font-medium text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
              >
                <TableIcon className="h-3 w-3 text-[#5CD62E]" />
                <span>Tabelle</span>
              </button>
              <button
                type="button"
                onClick={() => addBlock('timeline')}
                className="aap-shadow-control inline-flex items-center gap-1 rounded bg-[#0A0908] px-2 py-1 text-[11px] font-medium text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
              >
                <Clock className="h-3 w-3 text-[#F0715E]" />
                <span>Chronik</span>
              </button>
              <button
                type="button"
                onClick={() => addBlock('lore_graph')}
                className="aap-shadow-control inline-flex items-center gap-1 rounded bg-[#0A0908] px-2 py-1 text-[11px] font-medium text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
              >
                <Network className="h-3 w-3 text-[#5CD62E]" />
                <span>Graph</span>
              </button>
              <button
                type="button"
                onClick={() => addBlock('hotspot_map')}
                className="aap-shadow-control inline-flex items-center gap-1 rounded bg-[#0A0908] px-2 py-1 text-[11px] font-medium text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
              >
                <MapPin className="h-3 w-3 text-[#F0715E]" />
                <span>Karte</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const created = addBlock('video', { align: 'center' });
                  setMediaTarget({ kind: 'video_block', blockId: created.id });
                }}
                className="aap-shadow-control inline-flex items-center gap-1 rounded bg-[#0A0908] px-2 py-1 text-[11px] font-medium text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
              >
                <VideoIcon className="h-3 w-3 text-[#5CD62E]" />
                <span>Video</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const created = addBlock('audio', { align: 'center' });
                  setMediaTarget({ kind: 'audio_block', blockId: created.id });
                }}
                className="aap-shadow-control inline-flex items-center gap-1 rounded bg-[#0A0908] px-2 py-1 text-[11px] font-medium text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
              >
                <Music className="h-3 w-3 text-[#5CD62E]" />
                <span>Audio</span>
              </button>
            </div>

            {/* Gruppe 5: Inhaltsverzeichnis-Position */}
            <div className="flex items-center gap-1.5 rounded-lg bg-[#131110]/70 px-2 py-1">
              <ListTree className="h-3 w-3 text-[#5CD62E]" />
              <span className="text-[9px] font-bold uppercase tracking-wider text-[#F2EDE8]/45">
                TOC
              </span>
              <select
                value={tocPosition}
                onChange={(e) => setTocPosition(e.target.value as WikiTocPosition)}
                title="Position des Inhaltsverzeichnisses festlegen"
                className="aap-shadow-inset rounded bg-[#0A0908] px-2 py-1 text-[11px] text-[#F2EDE8] focus:outline-none cursor-pointer"
              >
                <option value="inline">Im Text (neben Infobox)</option>
                <option value="top">Ganz oben</option>
                <option value="sidebar">Seitenleiste (unter Infobox)</option>
                <option value="hidden">Ausgeblendet</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Autosave Recovery Banner */}
      {pendingAutosave && (
        <div className="aap-top-accent aap-shadow-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#4AB91E]/50 bg-[#0D1A0E] px-5 py-3.5 text-xs">
          <div className="flex items-center gap-2.5 text-[#D8F5CC]">
            <RotateCcw className="h-4 w-4 text-[#5CD62E] shrink-0" />
            <span>
              Automatische Sicherung vom{' '}
              <strong className="tabular-nums">
                {new Date(pendingAutosave.savedAt).toLocaleString('de-AT', {
                  day: '2-digit',
                  month: '2-digit',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </strong>{' '}
              gefunden. Möchtest du deinen letzten ungespeicherten Stand wiederherstellen?
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={clearAutosave}
              className="aap-shadow-control rounded-lg bg-[#0A0908] px-3 py-1.5 font-medium text-[#F2EDE8]/80 hover:text-white cursor-pointer"
            >
              Verwerfen
            </button>
            <button
              type="button"
              onClick={restorePendingAutosave}
              className="aap-gradient-bg rounded-lg px-3.5 py-1.5 font-semibold text-white cursor-pointer"
            >
              Sicherung wiederherstellen
            </button>
          </div>
        </div>
      )}

      {/* Discard Changes Confirmation Banner */}
      {confirmDiscardOpen && (
        <div className="aap-top-accent aap-shadow-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/50 bg-[#1A130B] px-5 py-3.5 text-xs">
          <div className="flex items-center gap-2.5 text-amber-200">
            <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
            <span>
              Du hast ungespeicherte Änderungen an dieser Seite. Wirklich abbrechen und verwerfen?
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmDiscardOpen(false)}
              className="aap-shadow-control rounded-lg bg-[#0A0908] px-3 py-1.5 font-medium text-[#F2EDE8] cursor-pointer"
            >
              Weiter bearbeiten
            </button>
            <button
              type="button"
              onClick={() => {
                clearAutosave();
                onCancel();
              }}
              className="rounded-lg bg-[#C4170A] px-3.5 py-1.5 font-semibold text-white cursor-pointer"
            >
              Änderungen verwerfen
            </button>
          </div>
        </div>
      )}

      {validationError && (
        <div className="rounded-xl border border-[#C4170A]/60 bg-[#C4170A]/15 px-4 py-3 text-xs font-medium text-[#F0715E]">
          {validationError}
        </div>
      )}

      {/* COLLAPSIBLE METADATA, CATEGORIES, CUSTOM BACKGROUND & SPLIT PAGE COLOR SCHEME */}
      {settingsOpen && (
        <section className="aap-top-accent aap-shadow-panel rounded-2xl bg-[#131110]/94 p-6 backdrop-blur-md space-y-6">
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
                    className="aap-shadow-inset w-full rounded-xl bg-[#0A0908] px-3.5 py-2 text-sm font-medium text-[#F2EDE8] focus:border-[#4AB91E] focus:outline-none"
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
                      className="aap-shadow-inset rounded-xl bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8]"
                    >
                      {!(pageTypes && pageTypes.length > 0 ? pageTypes : DEFAULT_PAGE_TYPES).some(
                        (pt) => pt.id === pageType
                      ) && (
                        <option value={pageType}>{pageType}</option>
                      )}
                      {(pageTypes && pageTypes.length > 0 ? pageTypes : DEFAULT_PAGE_TYPES).map(
                        (pt) => (
                          <option key={pt.id} value={pt.id}>
                            {pt.label}
                          </option>
                        )
                      )}
                    </select>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as 'published' | 'draft')}
                      className="aap-shadow-inset rounded-xl bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8]"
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
                    className="aap-shadow-inset w-full rounded-xl bg-[#0A0908] px-3.5 py-2 text-xs text-[#F2EDE8]"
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
                    className="aap-shadow-inset w-full rounded-xl bg-[#0A0908] px-3.5 py-2 text-xs text-[#F2EDE8]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#F2EDE8]/80">
                    Kurzbeschreibung (für Suche &amp; Karten)
                  </label>
                  <textarea
                    rows={2}
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    className="aap-shadow-inset w-full rounded-xl bg-[#0A0908] px-3.5 py-2 text-xs text-[#F2EDE8]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#F2EDE8]/80">
                    <ListTree className="h-3.5 w-3.5 text-[#5CD62E]" />
                    <span>Inhaltsverzeichnis Position</span>
                  </label>
                  <select
                    value={tocPosition}
                    onChange={(e) => setTocPosition(e.target.value as WikiTocPosition)}
                    className="aap-shadow-inset w-full rounded-xl bg-[#0A0908] px-3.5 py-2.5 text-xs text-[#F2EDE8]"
                  >
                    <option value="inline">Im Text (nach erstem Absatz)</option>
                    <option value="top">Ganz oben über dem Artikel</option>
                    <option value="sidebar">In Seitenleiste unter Infobox</option>
                    <option value="hidden">Ausgeblendet</option>
                  </select>
                </div>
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
                        className={`aap-shadow-control rounded-xl px-3 py-1 text-xs font-medium cursor-pointer ${
                          active
                            ? 'border-[#4AB91E] bg-[#4AB91E]/20 text-[#5CD62E]'
                            : 'bg-[#0A0908] text-[#F2EDE8]/65 hover:text-white'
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
                      placeholder="Neue Kategorie..."
                      className="aap-shadow-inset w-36 rounded-xl bg-[#0A0908] px-3 py-1 text-xs text-[#F2EDE8]"
                    />
                    <button
                      type="button"
                      onClick={addCustomCategory}
                      className="aap-shadow-control rounded-xl bg-[#131110] px-2.5 py-1 text-xs text-[#F2EDE8] cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#F2EDE8]/80">
                  „Das könnte dich interessieren“ – 4 Artikel (optional seitenbezogen pinnen)
                </label>
                <p className="mb-2 text-[11px] text-[#F2EDE8]/55">
                  Leer lassen, um automatisch nach Zufall und Interesse zu wählen.
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {[0, 1, 2, 3].map((slotIdx) => {
                    const currentVal = recommendedSlugs[slotIdx] || '';
                    return (
                      <select
                        key={slotIdx}
                        value={currentVal}
                        onChange={(e) => {
                          const val = e.target.value;
                          setRecommendedSlugs((prev) => {
                            const next = [...prev];
                            while (next.length < 4) next.push('');
                            next[slotIdx] = val;
                            return next.slice(0, 4);
                          });
                        }}
                        className="aap-shadow-inset w-full rounded-xl bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8]"
                      >
                        <option value="">Standard (Zufall / Interesse)</option>
                        {allPages
                          .filter((pg) => pg.slug !== initialPage.slug)
                          .map((pg) => (
                            <option key={pg.slug} value={pg.slug}>
                              {pg.title}
                            </option>
                          ))}
                      </select>
                    );
                  })}
                </div>
              </div>

              {/* Split Per-Page Color Scheme */}
              <div className="aap-shadow-panel rounded-xl bg-[#0A0908] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F2EDE8]">
                      <Palette className="h-3.5 w-3.5 text-[#5CD62E]" />
                      <span>Split-Farbschema (Panels, Rahmen, Text &amp; Links getrennt)</span>
                    </div>
                    <p className="text-[11px] text-[#F2EDE8]/55">
                      Trenne den Seiten-Hintergrund sauber von Panels (Inhaltsverzeichnis, Zusammenfassung, Karten), Text- und Linkfarben.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setColorScheme((prev) => ({ ...prev, enabled: !prev.enabled }))
                    }
                    className={`aap-shadow-control rounded-lg px-3 py-1 text-[11px] font-semibold cursor-pointer ${
                      colorScheme.enabled
                        ? 'aap-gradient-bg text-white'
                        : 'bg-[#131110] text-[#F2EDE8]/70 hover:text-white'
                    }`}
                  >
                    {colorScheme.enabled ? 'Aktiviert' : 'Standard nutzen'}
                  </button>
                </div>

                {colorScheme.enabled && (
                  <div className="space-y-3 border-t border-black/80 pt-3">
                    <div className="flex flex-wrap gap-1.5">
                      {PAGE_COLOR_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() =>
                            setColorScheme({
                              enabled: true,
                              presetId: preset.id,
                              canvasColor: preset.canvasColor,
                              surfaceColor: preset.surfaceColor,
                              panelBorderColor: preset.panelBorderColor,
                              textColor: preset.textColor,
                              linkColor: preset.linkColor,
                              missingLinkColor: preset.missingLinkColor,
                              accentPrimary: preset.accentPrimary,
                              accentSecondary: preset.accentSecondary,
                            })
                          }
                          className={`aap-shadow-control inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] cursor-pointer ${
                            colorScheme.presetId === preset.id
                              ? 'border-[#4AB91E] bg-[#131110] text-[#5CD62E]'
                              : 'bg-[#131110] text-[#F2EDE8]/75 hover:text-white'
                          }`}
                        >
                          <span
                            className="h-2.5 w-2.5 rounded-sm"
                            style={{
                              background: `linear-gradient(135deg, ${preset.accentPrimary}, ${preset.accentSecondary})`,
                            }}
                          />
                          <span>{preset.name}</span>
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 text-[11px]">
                      {(
                        [
                          ['canvasColor', 'Hintergrund', '#0A0908'],
                          ['surfaceColor', 'Panels & TOC', '#131110'],
                          ['panelBorderColor', 'Panel-Rahmen', '#1F1B18'],
                          ['textColor', 'Textfarbe', '#F2EDE8'],
                          ['linkColor', 'Link-Farbe', '#5CD62E'],
                          ['missingLinkColor', 'Fehl-Links', '#F0715E'],
                          ['accentPrimary', 'Akzent 1', '#C4170A'],
                          ['accentSecondary', 'Akzent 2', '#4AB91E'],
                        ] as const
                      ).map(([field, lbl, fallbackHex]) => {
                        const val = colorScheme[field] || fallbackHex;
                        return (
                          <label
                            key={field}
                            className="aap-shadow-inset flex items-center gap-2 rounded-lg bg-[#131110] px-2.5 py-1.5"
                          >
                            <input
                              type="color"
                              value={val}
                              onChange={(e) =>
                                setColorScheme((prev) => ({
                                  ...prev,
                                  presetId: 'custom',
                                  [field]: e.target.value,
                                }))
                              }
                              className="h-5 w-6 shrink-0 cursor-pointer rounded bg-transparent border-0 p-0"
                            />
                            <div className="min-w-0">
                              <span className="block text-[10px] text-[#F2EDE8]/60">{lbl}</span>
                              <span className="block font-mono text-[10px] text-[#F2EDE8]">
                                {val.toUpperCase()}
                              </span>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Featured Card Image + Custom Page Background & Pattern */}
            <div className="aap-shadow-panel space-y-4 rounded-xl bg-[#0A0908] p-4">
              <div>
                <span className="text-xs font-semibold text-[#F2EDE8]/80 block mb-2">
                  Karten-Vorschaubild
                </span>
                <div className="flex items-center gap-3">
                  <div className="aap-shadow-inset h-16 w-12 shrink-0 overflow-hidden rounded-lg bg-[#131110]">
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
                    className="aap-shadow-control rounded-lg bg-[#131110] px-3 py-1.5 text-xs font-medium text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
                  >
                    Bild wählen
                  </button>
                </div>
              </div>

              <div className="border-t border-black/80 pt-3 space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F2EDE8]">
                  <Palette className="h-3.5 w-3.5 text-[#5CD62E]" />
                  <span>Seiten-Hintergrund &amp; Muster</span>
                </div>

                <div className="aap-shadow-inset grid grid-cols-3 gap-1 rounded-lg bg-[#131110] p-1 text-[11px]">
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
                          gradientVariant: prev.gradientVariant || 'radial-aura',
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
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-2 gap-2 text-[11px]">
                      <label className="aap-shadow-inset flex items-center gap-2 rounded bg-[#131110] px-2 py-1">
                        <input
                          type="color"
                          value={background.color || '#2A0B0A'}
                          onChange={(e) =>
                            setBackground((prev) => ({ ...prev, color: e.target.value }))
                          }
                          className="h-5 w-5 border-0 bg-transparent p-0 cursor-pointer"
                        />
                        <span>Farbe 1</span>
                      </label>
                      <label className="aap-shadow-inset flex items-center gap-2 rounded bg-[#131110] px-2 py-1">
                        <input
                          type="color"
                          value={background.secondaryColor || '#0E2411'}
                          onChange={(e) =>
                            setBackground((prev) => ({
                              ...prev,
                              secondaryColor: e.target.value,
                            }))
                          }
                          className="h-5 w-5 border-0 bg-transparent p-0 cursor-pointer"
                        />
                        <span>Farbe 2</span>
                      </label>
                    </div>

                    <label className="block text-[11px] text-[#F2EDE8]/70">
                      Verlaufs-Effekt
                      <select
                        value={background.gradientVariant || 'radial-aura'}
                        onChange={(e) =>
                          setBackground((prev) => ({
                            ...prev,
                            gradientVariant: e.target.value as BackgroundGradientVariant,
                          }))
                        }
                        className="aap-shadow-inset mt-1 w-full rounded bg-[#131110] px-2 py-1.5 text-xs text-[#F2EDE8]"
                      >
                        {GRADIENT_VARIANTS.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <div className="grid grid-cols-2 gap-1.5">
                      {GRADIENT_PRESETS.map((p) => (
                        <button
                          key={p.name}
                          type="button"
                          onClick={() =>
                            setBackground((prev) => ({
                              ...prev,
                              mode: 'gradient',
                              color: p.color,
                              secondaryColor: p.secondaryColor,
                            }))
                          }
                          className="aap-shadow-control rounded bg-[#131110] px-2 py-1 text-[10px] text-left text-[#F2EDE8]/85 hover:border-[#4AB91E] cursor-pointer"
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
                      className="aap-shadow-control w-full rounded-lg bg-[#131110] py-1.5 text-xs text-[#5CD62E] cursor-pointer"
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

                {/* Background Pattern Overlay */}
                <div className="border-t border-black/80 pt-2.5 space-y-2 text-[11px]">
                  <label className="block text-[#F2EDE8]/70">
                    Muster-Overlay
                    <select
                      value={background.pattern || 'none'}
                      onChange={(e) =>
                        setBackground((prev) => ({
                          ...prev,
                          pattern: e.target.value as BackgroundPatternType,
                          patternOpacity: prev.patternOpacity ?? 0.14,
                        }))
                      }
                      className="aap-shadow-inset mt-1 w-full rounded bg-[#131110] px-2 py-1 text-xs text-[#F2EDE8]"
                    >
                      {PATTERN_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  {background.pattern && background.pattern !== 'none' && (
                    <label className="block text-[#F2EDE8]/65">
                      Muster-Deckkraft: {Math.round((background.patternOpacity ?? 0.14) * 100)}%
                      <input
                        type="range"
                        min={0.04}
                        max={0.4}
                        step={0.02}
                        value={background.patternOpacity ?? 0.14}
                        onChange={(e) =>
                          setBackground((prev) => ({
                            ...prev,
                            patternOpacity: Number(e.target.value),
                          }))
                        }
                        className="mt-1 w-full accent-[#4AB91E]"
                      />
                    </label>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* MODE 1: FANDOM-STYLE VISUAL LIVE EDITOR                               */}
      {/* ===================================================================== */}
      {mode === 'visual' && (
        <article className="aap-top-accent aap-themed-sheet aap-shadow-panel rounded-2xl bg-[#131110]/94 p-6 backdrop-blur-md sm:p-9">
          <header className="border-b border-black/80 pb-5 mb-8">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Seitentitel eingeben..."
              className="w-full bg-transparent font-display text-4xl font-semibold leading-tight text-[#F2EDE8] sm:text-5xl focus:outline-none focus:ring-1 focus:ring-[#4AB91E]/50 rounded px-1 -mx-1"
            />
            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="Untertitel / Beschreibung direkt eingeben..."
              className="mt-2 w-full bg-transparent text-base text-[#F2EDE8]/70 focus:outline-none focus:ring-1 focus:ring-[#4AB91E]/40 rounded px-1 -mx-1"
            />
          </header>

          <div
            style={
              infoboxBlocks.length > 0
                ? ({ '--infobox-col-width': `${maxInfoboxWidth}px` } as React.CSSProperties)
                : undefined
            }
            className={
              infoboxBlocks.length > 0
                ? 'grid grid-cols-1 items-start gap-8 lg:grid-cols-[1fr_var(--infobox-col-width,320px)]'
                : 'w-full'
            }
          >
            {/* Left / Main Flow-Root Canvas */}
            <div className="flow-root min-w-0 w-full">
              {bodyBlocks.map((block) => {
                const idx = blocks.findIndex((b) => b.id === block.id);
                const isSelected = selectedBlockId === block.id;

                const blockControls = isSelected ? (
                  <div className="aap-shadow-control mb-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border-[#4AB91E]/45 bg-[#0A0908]/95 px-2.5 py-1 text-[11px]">
                    <span className="font-semibold text-[#5CD62E] uppercase tracking-wider text-[10px]">
                      {block.type === 'image'
                        ? 'Bild-Optionen'
                        : block.type === 'callout'
                        ? 'Box / Zusammenfassung'
                        : block.type === 'hotspot_map'
                        ? 'Interaktive Karte'
                        : block.type === 'stats'
                        ? 'Werte & Balken'
                        : block.type === 'timeline'
                        ? 'Chronik'
                        : block.type === 'tabs'
                        ? 'Reiter / Tabs'
                        : block.type === 'lore_graph'
                        ? 'Custom Graph'
                        : block.type === 'table'
                        ? 'Tabelle'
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
                  const wrapText = block.wrapText === true;
                  const posClass =
                    block.align === 'wide'
                      ? 'w-full clear-both'
                      : wrapText && block.align === 'left'
                      ? `${block.widthPx ? '' : 'max-w-xs'} sm:float-left sm:mr-6 sm:mb-4`
                      : wrapText && block.align === 'right'
                      ? `${block.widthPx ? '' : 'max-w-xs'} sm:float-right sm:ml-6 sm:mb-4`
                      : block.align === 'left'
                      ? `${block.widthPx ? '' : 'max-w-md'} clear-both mr-auto`
                      : block.align === 'right'
                      ? `${block.widthPx ? '' : 'max-w-md'} clear-both ml-auto`
                      : `${block.widthPx ? 'mx-auto' : 'mx-auto max-w-md'} clear-both`;

                  const currentWidth = block.widthPx || 320;

                  return (
                    <div
                      key={block.id}
                      onClick={() => setSelectedBlockId(block.id)}
                      style={
                        block.align !== 'wide' && block.widthPx
                          ? { width: `${block.widthPx}px`, maxWidth: '100%' }
                          : undefined
                      }
                      className={`relative my-4 rounded-xl p-2 transition-all cursor-pointer ${posClass} ${
                        isSelected
                          ? 'ring-2 ring-[#4AB91E] bg-[#0A0908]/90'
                          : 'hover:ring-1 hover:ring-black'
                      }`}
                    >
                      {blockControls}
                      <div className="relative">
                        <WikiImage
                          src={block.url}
                          alt={block.alt || title}
                          caption={block.caption}
                          aspectClass={block.align === 'wide' ? 'aspect-[16/9]' : 'aspect-[4/3]'}
                          aspectRatio={block.aspectRatio}
                          customHeightPx={block.customHeightPx}
                          fitMode={block.fitMode}
                          noBackground={block.noBackground}
                          hideCaption={block.hideCaption}
                          enableLightbox={false}
                        />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setMediaTarget({ kind: 'image_block', blockId: block.id });
                          }}
                          className="aap-shadow-control absolute right-2 top-2 rounded-lg bg-black/85 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#4AB91E] cursor-pointer"
                        >
                          Bild ändern
                        </button>

                        {/* Edge-Drag Horizontal Resize Handle */}
                        {block.align !== 'wide' && (
                          <div
                            title="Am Rand ziehen, um Breite anzupassen"
                            onPointerDown={(e) =>
                              startEdgeResize(
                                e,
                                currentWidth,
                                120,
                                780,
                                block.align === 'right',
                                (nextW) =>
                                  updateBlock(block.id, (b) =>
                                    b.type === 'image' ? { ...b, widthPx: nextW } : b
                                  )
                              )
                            }
                            className={`absolute top-2 bottom-2 w-2.5 rounded-full bg-[#4AB91E]/35 opacity-0 hover:opacity-100 transition-opacity cursor-ew-resize ${
                              block.align === 'right' ? 'left-0' : 'right-0'
                            } ${isSelected ? 'opacity-80' : ''}`}
                          />
                        )}
                      </div>

                      {isSelected && (
                        <div onClick={(e) => e.stopPropagation()}>
                          {renderImageDisplayControls(block)}
                        </div>
                      )}
                    </div>
                  );
                }

                if (block.type === 'video') {
                  return (
                    <div
                      key={block.id}
                      onClick={() => setSelectedBlockId(block.id)}
                      style={
                        block.widthPx
                          ? { width: `${block.widthPx}px`, maxWidth: '100%' }
                          : undefined
                      }
                      className={`my-5 clear-both mx-auto rounded-xl bg-[#0A0908]/90 p-3 transition-all cursor-pointer ${
                        isSelected ? 'ring-2 ring-[#4AB91E]' : 'hover:ring-1 hover:ring-black'
                      }`}
                    >
                      {blockControls}
                      <div className="relative overflow-hidden rounded-lg bg-black">
                        <video
                          src={withBasePath(block.url)}
                          controls
                          loop={block.loop}
                          muted={block.muted}
                          className="max-h-[460px] w-full object-contain"
                        />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setMediaTarget({ kind: 'video_block', blockId: block.id });
                          }}
                          className="aap-shadow-control absolute top-2 right-2 rounded-lg bg-black/85 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#4AB91E] cursor-pointer"
                        >
                          Video ändern
                        </button>
                      </div>
                      {isSelected && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs"
                        >
                          <input
                            type="text"
                            value={block.title || ''}
                            onChange={(e) =>
                              updateBlock(block.id, (b) =>
                                b.type === 'video' ? { ...b, title: e.target.value } : b
                              )
                            }
                            placeholder="Video-Titel..."
                            className="aap-shadow-inset rounded bg-[#131110] px-2.5 py-1.5 text-[#F2EDE8]"
                          />
                          <input
                            type="text"
                            value={block.caption || ''}
                            onChange={(e) =>
                              updateBlock(block.id, (b) =>
                                b.type === 'video' ? { ...b, caption: e.target.value } : b
                              )
                            }
                            placeholder="Untertitel..."
                            className="aap-shadow-inset rounded bg-[#131110] px-2.5 py-1.5 text-[#F2EDE8]"
                          />
                        </div>
                      )}
                    </div>
                  );
                }

                if (block.type === 'audio') {
                  return (
                    <div
                      key={block.id}
                      onClick={() => setSelectedBlockId(block.id)}
                      style={
                        block.widthPx
                          ? { width: `${block.widthPx}px`, maxWidth: '100%' }
                          : undefined
                      }
                      className={`my-5 clear-both mx-auto rounded-xl border border-[#4AB91E]/30 bg-[#0A0908]/95 p-4 transition-all cursor-pointer ${
                        isSelected ? 'ring-2 ring-[#4AB91E]' : 'hover:ring-1 hover:ring-black'
                      }`}
                    >
                      {blockControls}
                      <div className="mb-2.5 flex items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-2">
                          <Music className="h-4 w-4 shrink-0 text-[#5CD62E]" />
                          <span className="truncate text-sm font-semibold text-[#F2EDE8]">
                            {block.title || 'Audiotrack'}
                          </span>
                          {block.artist && (
                            <span className="truncate text-xs text-[#F2EDE8]/55">
                              · {block.artist}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setMediaTarget({ kind: 'audio_block', blockId: block.id });
                          }}
                          className="aap-shadow-control shrink-0 rounded-lg bg-[#131110] px-2.5 py-1 text-[11px] font-semibold text-[#5CD62E] hover:border-[#4AB91E] cursor-pointer"
                        >
                          Audio ändern
                        </button>
                      </div>
                      <audio
                        src={withBasePath(block.url)}
                        controls
                        loop={block.loop}
                        className="w-full"
                      />
                      {isSelected && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3 text-xs"
                        >
                          <input
                            type="text"
                            value={block.title || ''}
                            onChange={(e) =>
                              updateBlock(block.id, (b) =>
                                b.type === 'audio' ? { ...b, title: e.target.value } : b
                              )
                            }
                            placeholder="Audiotitel..."
                            className="aap-shadow-inset rounded bg-[#131110] px-2.5 py-1.5 text-[#F2EDE8]"
                          />
                          <input
                            type="text"
                            value={block.artist || ''}
                            onChange={(e) =>
                              updateBlock(block.id, (b) =>
                                b.type === 'audio' ? { ...b, artist: e.target.value } : b
                              )
                            }
                            placeholder="Interpret / Künstler..."
                            className="aap-shadow-inset rounded bg-[#131110] px-2.5 py-1.5 text-[#F2EDE8]"
                          />
                          <input
                            type="text"
                            value={block.caption || ''}
                            onChange={(e) =>
                              updateBlock(block.id, (b) =>
                                b.type === 'audio' ? { ...b, caption: e.target.value } : b
                              )
                            }
                            placeholder="Beschreibung..."
                            className="aap-shadow-inset rounded bg-[#131110] px-2.5 py-1.5 text-[#F2EDE8]"
                          />
                        </div>
                      )}
                    </div>
                  );
                }

                if (block.type === 'heading') {
                  const sizeCls =
                    block.level === 1
                      ? 'border-b-2 border-black/85 pb-2 text-4xl font-bold'
                      : block.level === 2
                      ? 'border-b border-black/80 pb-1.5 text-3xl font-semibold'
                      : block.level === 4
                      ? 'text-lg font-semibold uppercase tracking-wide'
                      : 'text-2xl font-semibold';

                  return (
                    <div
                      key={block.id}
                      onClick={() => setSelectedBlockId(block.id)}
                      className={`my-4 rounded-xl px-2 py-1 transition-all ${
                        isSelected ? 'ring-1 ring-[#4AB91E]/60 bg-white/[0.02]' : ''
                      }`}
                    >
                      {blockControls}
                      <div className="flex items-center gap-2">
                        {isSelected && (
                          <select
                            value={block.level}
                            onChange={(e) =>
                              updateBlock(block.id, (b) =>
                                b.type === 'heading'
                                  ? { ...b, level: Number(e.target.value) as 1 | 2 | 3 | 4 }
                                  : b
                              )
                            }
                            className="aap-shadow-inset rounded bg-[#0A0908] px-2 py-1 text-xs font-semibold text-[#5CD62E]"
                          >
                            <option value={1}>H1</option>
                            <option value={2}>H2</option>
                            <option value={3}>H3</option>
                            <option value={4}>H4</option>
                          </select>
                        )}
                        <input
                          type="text"
                          value={block.text}
                          onFocus={(e) =>
                            registerActiveField(
                              e.currentTarget,
                              () => block.text,
                              (nextVal) =>
                                updateBlock(block.id, (b) =>
                                  b.type === 'heading' ? { ...b, text: nextVal } : b
                                )
                            )
                          }
                          onChange={(e) =>
                            updateBlock(block.id, (b) =>
                              b.type === 'heading' ? { ...b, text: e.target.value } : b
                            )
                          }
                          className={`w-full bg-transparent font-display text-[#F2EDE8] focus:outline-none ${sizeCls}`}
                        />
                      </div>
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
                            onFocus={(e) =>
                              registerActiveField(
                                e.currentTarget,
                                () => block.text,
                                (nextVal) =>
                                  updateBlock(block.id, (b) =>
                                    b.type === 'paragraph' ? { ...b, text: nextVal } : b
                                  )
                              )
                            }
                            onChange={(e) =>
                              updateBlock(block.id, (b) =>
                                b.type === 'paragraph' ? { ...b, text: e.target.value } : b
                              )
                            }
                            placeholder="Text schreiben (markieren und oben Farbe/Fett/Link klicken)..."
                            className="aap-shadow-inset w-full rounded-lg bg-[#0A0908] p-3 text-[15px] leading-relaxed text-[#F2EDE8] focus:border-[#4AB91E] focus:outline-none"
                          />
                          <div className="text-[11px] text-[#F2EDE8]/55">
                            Live-Vorschau:{' '}
                            <span className="text-[#F2EDE8]/85">
                              <InlineWikiText
                                text={block.text}
                                knownSlugs={knownSlugs}
                                onNavigatePage={() => {}}
                                knownCategories={knownCategoriesMap}
                              />
                            </span>
                          </div>
                        </div>
                      ) : (
                        <p className="text-[15.5px] leading-[1.82] text-[#F2EDE8]/85 cursor-text whitespace-pre-line">
                          {block.text ? (
                            <InlineWikiText
                              text={block.text}
                              knownSlugs={knownSlugs}
                              onNavigatePage={() => {}}
                              knownCategories={knownCategoriesMap}
                            />
                          ) : (
                            <span className="text-[#F2EDE8]/35">
                              Klicken, um Absatz zu schreiben...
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
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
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
                          className="aap-shadow-inset rounded bg-[#0A0908] px-2 py-1 text-[11px] font-semibold text-[#5CD62E]"
                        >
                          <option value="summary">Zusammenfassung</option>
                          <option value="lore">Lore-Kontext</option>
                          <option value="note">Hinweis</option>
                        </select>
                        <label className="inline-flex items-center gap-1.5 text-[11px] text-[#F2EDE8]/75 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={
                              block.kind === 'summary'
                                ? block.collapsedByDefault ?? true
                                : Boolean(block.collapsedByDefault)
                            }
                            onChange={(e) =>
                              updateBlock(block.id, (b) =>
                                b.type === 'callout'
                                  ? { ...b, collapsedByDefault: e.target.checked }
                                  : b
                              )
                            }
                            className="accent-[#4AB91E]"
                          />
                          Standardmäßig eingeklappt
                        </label>
                      </div>
                      <input
                        type="text"
                        value={block.title}
                        onFocus={(e) =>
                          registerActiveField(
                            e.currentTarget,
                            () => block.title,
                            (nextVal) =>
                              updateBlock(block.id, (b) =>
                                b.type === 'callout' ? { ...b, title: nextVal } : b
                              )
                          )
                        }
                        onChange={(e) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'callout' ? { ...b, title: e.target.value } : b
                          )
                        }
                        className="w-full bg-transparent font-display text-xl font-semibold text-[#F2EDE8] focus:outline-none"
                      />
                      <textarea
                        rows={4}
                        value={block.text}
                        onFocus={(e) =>
                          registerActiveField(
                            e.currentTarget,
                            () => block.text,
                            (nextVal) =>
                              updateBlock(block.id, (b) =>
                                b.type === 'callout' ? { ...b, text: nextVal } : b
                              )
                          )
                        }
                        onChange={(e) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'callout' ? { ...b, text: e.target.value } : b
                          )
                        }
                        placeholder="Unterstützt ## Überschriften, - Listen, Farben, [[Links]]..."
                        className="aap-shadow-inset mt-1.5 w-full rounded-lg bg-[#0A0908]/75 p-2.5 text-xs text-[#F2EDE8]/90 focus:outline-none"
                      />
                      {isSelected && block.text && (
                        <div className="mt-2 rounded-lg border border-black/75 bg-black/25 p-2.5 text-xs opacity-85">
                          <RichBoxContent
                            text={block.text}
                            knownSlugs={knownSlugs}
                            onNavigatePage={() => {}}
                            knownCategories={knownCategoriesMap}
                            textClassName="text-xs leading-relaxed"
                          />
                        </div>
                      )}
                    </div>
                  );
                }

                if (block.type === 'quote') {
                  return (
                    <blockquote
                      key={block.id}
                      onClick={() => setSelectedBlockId(block.id)}
                      className={`aap-shadow-panel my-5 clear-both rounded-xl bg-[#0A0908]/85 p-4 ${
                        isSelected ? 'ring-2 ring-[#4AB91E]' : ''
                      }`}
                    >
                      {blockControls}
                      <textarea
                        rows={2}
                        value={block.text}
                        onFocus={(e) =>
                          registerActiveField(
                            e.currentTarget,
                            () => block.text,
                            (nextVal) =>
                              updateBlock(block.id, (b) =>
                                b.type === 'quote' ? { ...b, text: nextVal } : b
                              )
                          )
                        }
                        onChange={(e) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'quote' ? { ...b, text: e.target.value } : b
                          )
                        }
                        className="w-full bg-transparent font-display text-xl text-[#F2EDE8] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={block.attribution || ''}
                        onFocus={(e) =>
                          registerActiveField(
                            e.currentTarget,
                            () => block.attribution || '',
                            (nextVal) =>
                              updateBlock(block.id, (b) =>
                                b.type === 'quote' ? { ...b, attribution: nextVal } : b
                              )
                          )
                        }
                        onChange={(e) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'quote' ? { ...b, attribution: e.target.value } : b
                          )
                        }
                        placeholder="Sprecher / Quelle..."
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
                      className={`aap-shadow-panel my-4 clear-both rounded-xl bg-[#0A0908]/65 p-4 ${
                        isSelected ? 'ring-2 ring-[#4AB91E]' : ''
                      }`}
                    >
                      {blockControls}
                      <textarea
                        rows={Math.max(2, block.items.length)}
                        value={block.items.join('\n')}
                        onFocus={(e) =>
                          registerActiveField(
                            e.currentTarget,
                            () => block.items.join('\n'),
                            (nextVal) =>
                              updateBlock(block.id, (b) =>
                                b.type === 'list' ? { ...b, items: nextVal.split('\n') } : b
                              )
                          )
                        }
                        onChange={(e) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'list'
                              ? { ...b, items: e.target.value.split('\n') }
                              : b
                          )
                        }
                        className="aap-shadow-inset w-full rounded-lg bg-[#131110] p-2.5 text-xs text-[#F2EDE8]"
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
                        className="aap-shadow-inset w-full rounded-lg bg-[#0A0908] px-3 py-1.5 text-xs font-semibold text-[#F2EDE8]"
                      />
                    </div>
                  );
                }

                if (block.type === 'hotspot_map') {
                  return (
                    <div
                      key={block.id}
                      onClick={() => setSelectedBlockId(block.id)}
                      className={`aap-shadow-panel my-6 clear-both rounded-xl bg-[#0A0908] p-4 ${
                        isSelected ? 'ring-2 ring-[#4AB91E]' : ''
                      }`}
                    >
                      {blockControls}
                      {renderHotspotMapBlockEditor(block)}
                    </div>
                  );
                }

                if (block.type === 'lore_graph') {
                  return (
                    <div
                      key={block.id}
                      onClick={() => setSelectedBlockId(block.id)}
                      className={`aap-shadow-panel my-6 clear-both rounded-xl bg-[#0A0908] p-4 ${
                        isSelected ? 'ring-2 ring-[#4AB91E]' : ''
                      }`}
                    >
                      {blockControls}
                      {renderCustomLoreGraphEditor(block)}
                    </div>
                  );
                }

                if (block.type === 'gallery') {
                  return (
                    <div
                      key={block.id}
                      onClick={() => setSelectedBlockId(block.id)}
                      className={`aap-shadow-panel aap-themed-card my-6 clear-both rounded-xl bg-[#0A0908] p-4 ${
                        isSelected ? 'ring-2 ring-[#4AB91E]' : ''
                      }`}
                    >
                      {blockControls}
                      {renderGalleryEditor(block)}
                    </div>
                  );
                }

                if (block.type === 'stats') {
                  return (
                    <div
                      key={block.id}
                      onClick={() => setSelectedBlockId(block.id)}
                      className={`aap-shadow-panel aap-themed-card my-6 clear-both rounded-xl bg-[#0A0908] p-4 space-y-3 ${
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
                              b.type === 'stats' ? { ...b, title: e.target.value } : b
                            )
                          }
                          placeholder="Werte-Titel..."
                          className="bg-transparent font-display text-lg font-semibold text-[#F2EDE8] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateBlock(block.id, (b) =>
                              b.type === 'stats'
                                ? {
                                    ...b,
                                    items: [
                                      ...b.items,
                                      { id: uid('st'), label: 'Neuer Wert', value: 50, max: 100 },
                                    ],
                                  }
                                : b
                            )
                          }
                          className="aap-shadow-control rounded-lg bg-[#131110] px-2.5 py-1 text-[11px] font-semibold text-[#5CD62E] cursor-pointer"
                        >
                          + Balken
                        </button>
                      </div>
                      <div className="space-y-2 text-xs">
                        {block.items.map((item) => (
                          <div
                            key={item.id}
                            className="aap-shadow-inset grid grid-cols-[1fr_64px_64px_auto] items-center gap-1.5 rounded-lg bg-[#131110] p-2"
                          >
                            <input
                              type="text"
                              value={item.label}
                              onChange={(e) =>
                                updateBlock(block.id, (b) =>
                                  b.type === 'stats'
                                    ? {
                                        ...b,
                                        items: b.items.map((it) =>
                                          it.id === item.id ? { ...it, label: e.target.value } : it
                                        ),
                                      }
                                    : b
                                )
                              }
                              className="aap-shadow-inset rounded bg-[#0A0908] px-2 py-1 text-[11px] text-[#F2EDE8]"
                            />
                            <input
                              type="number"
                              min={0}
                              max={item.max || 100}
                              value={item.value}
                              onChange={(e) =>
                                updateBlock(block.id, (b) =>
                                  b.type === 'stats'
                                    ? {
                                        ...b,
                                        items: b.items.map((it) =>
                                          it.id === item.id
                                            ? { ...it, value: Number(e.target.value) }
                                            : it
                                        ),
                                      }
                                    : b
                                )
                              }
                              className="aap-shadow-inset rounded bg-[#0A0908] px-2 py-1 text-[11px] font-mono text-[#5CD62E]"
                            />
                            <input
                              type="number"
                              min={1}
                              max={9999}
                              value={item.max || 100}
                              onChange={(e) =>
                                updateBlock(block.id, (b) =>
                                  b.type === 'stats'
                                    ? {
                                        ...b,
                                        items: b.items.map((it) =>
                                          it.id === item.id
                                            ? { ...it, max: Math.max(1, Number(e.target.value)) }
                                            : it
                                        ),
                                      }
                                    : b
                                )
                              }
                              className="aap-shadow-inset rounded bg-[#0A0908] px-2 py-1 text-[11px] font-mono text-[#F2EDE8]/70"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updateBlock(block.id, (b) =>
                                  b.type === 'stats'
                                    ? {
                                        ...b,
                                        items: b.items.filter((it) => it.id !== item.id),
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
                      </div>
                    </div>
                  );
                }

                if (block.type === 'timeline') {
                  return (
                    <div
                      key={block.id}
                      onClick={() => setSelectedBlockId(block.id)}
                      className={`aap-shadow-panel aap-themed-card my-6 clear-both rounded-xl bg-[#0A0908] p-4 ${
                        isSelected ? 'ring-2 ring-[#4AB91E]' : ''
                      }`}
                    >
                      {blockControls}
                      {renderTimelineEditor(block)}
                    </div>
                  );
                }

                if (block.type === 'tabs') {
                  return (
                    <div
                      key={block.id}
                      onClick={() => setSelectedBlockId(block.id)}
                      className={`aap-shadow-panel aap-themed-card my-6 clear-both rounded-xl bg-[#0A0908] p-4 space-y-3 ${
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
                              b.type === 'tabs' ? { ...b, title: e.target.value } : b
                            )
                          }
                          placeholder="Reiter-Block Titel..."
                          className="bg-transparent font-display text-lg font-semibold text-[#F2EDE8] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateBlock(block.id, (b) =>
                              b.type === 'tabs'
                                ? {
                                    ...b,
                                    tabs: [
                                      ...b.tabs,
                                      {
                                        id: uid('tb'),
                                        label: `Tab ${b.tabs.length + 1}`,
                                        body: '',
                                      },
                                    ],
                                  }
                                : b
                            )
                          }
                          className="aap-shadow-control rounded-lg bg-[#131110] px-2.5 py-1 text-[11px] font-semibold text-[#5CD62E] cursor-pointer"
                        >
                          + Reiter
                        </button>
                      </div>
                      <div className="space-y-2 text-xs">
                        {block.tabs.map((tab) => (
                          <div
                            key={tab.id}
                            className="aap-shadow-inset rounded-lg bg-[#131110] p-2.5 space-y-1.5"
                          >
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={tab.label}
                                onChange={(e) =>
                                  updateBlock(block.id, (b) =>
                                    b.type === 'tabs'
                                      ? {
                                          ...b,
                                          tabs: b.tabs.map((t) =>
                                            t.id === tab.id ? { ...t, label: e.target.value } : t
                                          ),
                                        }
                                      : b
                                  )
                                }
                                placeholder="Tab-Label..."
                                className="aap-shadow-inset w-36 rounded bg-[#0A0908] px-2 py-1 text-[11px] font-semibold text-[#5CD62E]"
                              />
                              <input
                                type="text"
                                value={tab.heading || ''}
                                onFocus={(e) =>
                                  registerActiveField(
                                    e.currentTarget,
                                    () => tab.heading || '',
                                    (nextVal) =>
                                      updateBlock(block.id, (b) =>
                                        b.type === 'tabs'
                                          ? {
                                              ...b,
                                              tabs: b.tabs.map((t) =>
                                                t.id === tab.id ? { ...t, heading: nextVal } : t
                                              ),
                                            }
                                          : b
                                      )
                                  )
                                }
                                onChange={(e) =>
                                  updateBlock(block.id, (b) =>
                                    b.type === 'tabs'
                                      ? {
                                          ...b,
                                          tabs: b.tabs.map((t) =>
                                            t.id === tab.id ? { ...t, heading: e.target.value } : t
                                          ),
                                        }
                                      : b
                                  )
                                }
                                placeholder="Überschrift (optional)..."
                                className="aap-shadow-inset flex-1 rounded bg-[#0A0908] px-2 py-1 text-[11px] text-[#F2EDE8]"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  updateBlock(block.id, (b) =>
                                    b.type === 'tabs'
                                      ? {
                                          ...b,
                                          tabs: b.tabs.filter((t) => t.id !== tab.id),
                                        }
                                      : b
                                  )
                                }
                                className="p-1 text-[#F0715E] cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                            <textarea
                              rows={2}
                              value={tab.body}
                              onFocus={(e) =>
                                registerActiveField(
                                  e.currentTarget,
                                  () => tab.body,
                                  (nextVal) =>
                                    updateBlock(block.id, (b) =>
                                      b.type === 'tabs'
                                        ? {
                                            ...b,
                                            tabs: b.tabs.map((t) =>
                                              t.id === tab.id ? { ...t, body: nextVal } : t
                                            ),
                                          }
                                        : b
                                    )
                                )
                              }
                              onChange={(e) =>
                                updateBlock(block.id, (b) =>
                                  b.type === 'tabs'
                                    ? {
                                        ...b,
                                        tabs: b.tabs.map((t) =>
                                          t.id === tab.id ? { ...t, body: e.target.value } : t
                                        ),
                                      }
                                    : b
                                )
                              }
                              placeholder="Text für diesen Reiter (unterstützt ##, Listen, Farben, [[WikiLinks]])..."
                              className="aap-shadow-inset w-full rounded bg-[#0A0908] px-2 py-1 text-[11px] text-[#F2EDE8]/85"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                }

                if (block.type === 'table') {
                  return (
                    <div
                      key={block.id}
                      onClick={() => setSelectedBlockId(block.id)}
                      className={`aap-shadow-panel aap-themed-card my-6 clear-both rounded-xl bg-[#0A0908] p-4 ${
                        isSelected ? 'ring-2 ring-[#4AB91E]' : ''
                      }`}
                    >
                      {blockControls}
                      {renderTableEditor(block)}
                    </div>
                  );
                }

                return null;
              })}
            </div>

            {/* Right Sticky Infobox Column (only rendered when at least one Infobox exists) */}
            {infoboxBlocks.length > 0 && (
              <aside className="space-y-4 lg:sticky lg:top-36">
                {infoboxBlocks.map((box) => (
                  <div key={box.id} className="relative space-y-3">
                    {/* Edge-drag horizontal resize handle on left border */}
                    <div
                      title="Am linken Rand ziehen, um Infobox-Breite zu skalieren"
                      onPointerDown={(e) =>
                        startEdgeResize(
                          e,
                          box.widthPx || 320,
                          260,
                          520,
                          true,
                          (nextW) =>
                            updateBlock(box.id, (b) =>
                              b.type === 'infobox' ? { ...b, widthPx: nextW } : b
                            )
                        )
                      }
                      className="hidden lg:block absolute top-3 -left-2.5 bottom-3 z-20 w-2 rounded-full bg-[#4AB91E]/35 opacity-45 hover:opacity-100 transition-opacity cursor-ew-resize"
                    />
                    <InfoboxCard
                      templateName={box.templateName}
                      title={box.title}
                      tabs={box.tabs}
                      fields={box.fields}
                      imageDisplayMode={box.imageDisplayMode}
                      knownSlugs={knownSlugs}
                      onNavigatePage={() => {}}
                    />
                    {renderInfoboxEditorControls(box)}
                  </div>
                ))}
              </aside>
            )}
          </div>

          {infoboxBlocks.length === 0 && (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-black/80 bg-[#0A0908]/45 px-4 py-3 text-xs">
              <span className="text-[#F2EDE8]/65">
                Vollbild-Layout aktiv (ohne Infobox nutzt der Text die gesamte Breite).
              </span>
              <button
                type="button"
                onClick={() => addBlock('infobox')}
                className="aap-shadow-control inline-flex items-center gap-1.5 rounded-lg bg-[#131110] px-3 py-1.5 font-semibold text-[#5CD62E] hover:border-[#4AB91E] cursor-pointer"
              >
                <LayoutList className="h-3.5 w-3.5" />
                <span>+ Infobox hinzufügen</span>
              </button>
            </div>
          )}
        </article>
      )}

      {/* ===================================================================== */}
      {/* MODE 2: CLASSIC STRUCTURED BLOCK CARDS (BAUKASTEN-ANSICHT)            */}
      {/* ===================================================================== */}
      {mode === 'blocks' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 px-1">
            <h3 className="font-display text-2xl font-semibold text-[#F2EDE8]">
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
                  ['table', 'Tabelle'],
                  ['stats', 'Werte'],
                  ['timeline', 'Chronik'],
                  ['tabs', 'Reiter'],
                  ['lore_graph', 'Graph'],
                  ['quote', 'Zitat'],
                  ['list', 'Liste'],
                  ['spoiler', 'Spoiler'],
                  ['hotspot_map', 'Karte'],
                  ['video', 'Video'],
                  ['audio', 'Audio'],
                ] as const
              ).map(([bType, bLabel]) => (
                <button
                  key={bType}
                  type="button"
                  onClick={() => addBlock(bType)}
                  className="aap-shadow-control rounded-lg bg-[#131110] px-2.5 py-1.5 text-xs text-[#F2EDE8]/85 hover:border-[#4AB91E] hover:text-[#5CD62E] cursor-pointer"
                >
                  + {bLabel}
                </button>
              ))}
            </div>
          </div>

          {blocks.map((block, index) => (
            <div
              key={block.id}
              className="aap-shadow-panel aap-themed-sheet rounded-2xl bg-[#131110]/94 p-5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2 border-b border-black/80 pb-2.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#5CD62E]">
                  #{index + 1} · {block.type}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => moveBlock(index, -1)}
                    className="aap-shadow-control rounded p-1 text-[#F2EDE8]/70 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={index === blocks.length - 1}
                    onClick={() => moveBlock(index, 1)}
                    className="aap-shadow-control rounded p-1 text-[#F2EDE8]/70 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => duplicateBlock(index)}
                    className="aap-shadow-control rounded p-1 text-[#F2EDE8]/70 cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeBlock(block.id)}
                    className="aap-shadow-control rounded p-1 text-[#F0715E] cursor-pointer"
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
                          ? { ...b, level: Number(e.target.value) as 1 | 2 | 3 | 4 }
                          : b
                      )
                    }
                    className="aap-shadow-inset rounded-lg bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8]"
                  >
                    <option value={1}>H1</option>
                    <option value={2}>H2</option>
                    <option value={3}>H3</option>
                    <option value={4}>H4</option>
                  </select>
                  <input
                    type="text"
                    value={block.text}
                    onFocus={(e) =>
                      registerActiveField(
                        e.currentTarget,
                        () => block.text,
                        (nextVal) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'heading' ? { ...b, text: nextVal } : b
                          )
                      )
                    }
                    onChange={(e) =>
                      updateBlock(block.id, (b) =>
                        b.type === 'heading' ? { ...b, text: e.target.value } : b
                      )
                    }
                    className="aap-shadow-inset flex-1 rounded-lg bg-[#0A0908] px-3 py-2 text-sm text-[#F2EDE8]"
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
                      className="aap-shadow-control rounded bg-[#0A0908] px-2 py-1 text-[11px] text-[#F2EDE8] cursor-pointer"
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
                      className="aap-shadow-control rounded bg-[#0A0908] px-2 py-1 text-[11px] text-[#F2EDE8] cursor-pointer"
                    >
                      *Kursiv*
                    </button>
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => {
                          setLinkDropdownQuery('');
                          setLinkHelperBlockId((cur) =>
                            cur === block.id ? null : block.id
                          );
                        }}
                        className="aap-shadow-control rounded bg-[#0A0908] px-2 py-1 text-[11px] text-[#5CD62E] cursor-pointer"
                      >
                        [[WikiLink / Kategorie]]
                      </button>
                      {linkHelperBlockId === block.id && (
                        <div className="aap-top-accent aap-shadow-panel absolute top-full left-0 z-30 mt-1 w-68 rounded-xl bg-[#0A0908] p-2 space-y-2">
                          <div className="aap-shadow-inset grid grid-cols-2 gap-1 rounded-lg bg-[#131110] p-0.5 text-[10px] font-semibold">
                            <button
                              type="button"
                              onClick={() => setLinkDropdownTab('pages')}
                              className={`rounded-md py-1 cursor-pointer ${
                                linkDropdownTab === 'pages'
                                  ? 'aap-gradient-bg text-white'
                                  : 'text-[#F2EDE8]/65 hover:text-white'
                              }`}
                            >
                              Seiten ({allPages.length})
                            </button>
                            <button
                              type="button"
                              onClick={() => setLinkDropdownTab('categories')}
                              className={`inline-flex items-center justify-center gap-1 rounded-md py-1 cursor-pointer ${
                                linkDropdownTab === 'categories'
                                  ? 'aap-gradient-bg text-white'
                                  : 'text-[#34D399]/85 hover:text-white'
                              }`}
                            >
                              <FolderOpen className="h-3 w-3" />
                              <span>Kategorien ({availableCategoryNames.length})</span>
                            </button>
                          </div>
                          <div className="relative">
                            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3 w-3 -translate-y-1/2 text-[#F2EDE8]/45" />
                            <input
                              type="text"
                              value={linkDropdownQuery}
                              onChange={(e) => setLinkDropdownQuery(e.target.value)}
                              placeholder={
                                linkDropdownTab === 'pages'
                                  ? 'Seite suchen...'
                                  : 'Kategorie suchen...'
                              }
                              className="aap-shadow-inset w-full rounded-lg bg-[#131110] py-1 pr-2 pl-7 text-[11px] text-[#F2EDE8] focus:outline-none"
                            />
                          </div>
                          <div className="max-h-48 overflow-y-auto space-y-0.5">
                            {linkDropdownTab === 'pages'
                              ? allPages
                                  .filter((p) => {
                                    const q = linkDropdownQuery.trim().toLowerCase();
                                    return (
                                      !q ||
                                      p.title.toLowerCase().includes(q) ||
                                      p.slug.toLowerCase().includes(q)
                                    );
                                  })
                                  .sort((a, b) =>
                                    a.title.localeCompare(b.title, 'de', { sensitivity: 'base' })
                                  )
                                  .map((p) => (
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
                                  ))
                              : availableCategoryNames
                                  .filter((cat) => {
                                    const q = linkDropdownQuery.trim().toLowerCase();
                                    return !q || cat.toLowerCase().includes(q);
                                  })
                                  .map((cat) => (
                                    <button
                                      key={cat}
                                      type="button"
                                      onClick={() => {
                                        updateBlock(block.id, (b) =>
                                          b.type === 'paragraph'
                                            ? { ...b, text: `${b.text} [[Kategorie:${cat}]]` }
                                            : b
                                        );
                                        setLinkHelperBlockId(null);
                                      }}
                                      className="flex w-full items-center gap-1.5 truncate rounded px-2 py-1 text-left text-[11px] text-[#34D399] hover:bg-white/10 cursor-pointer"
                                    >
                                      <FolderOpen className="h-3 w-3 shrink-0 opacity-85" />
                                      <span className="truncate text-[#F2EDE8]">{cat}</span>
                                    </button>
                                  ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                  <textarea
                    rows={4}
                    value={block.text}
                    onFocus={(e) =>
                      registerActiveField(
                        e.currentTarget,
                        () => block.text,
                        (nextVal) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'paragraph' ? { ...b, text: nextVal } : b
                          )
                      )
                    }
                    onChange={(e) =>
                      updateBlock(block.id, (b) =>
                        b.type === 'paragraph' ? { ...b, text: e.target.value } : b
                      )
                    }
                    className="aap-shadow-inset w-full rounded-xl bg-[#0A0908] p-3 text-xs leading-relaxed text-[#F2EDE8]"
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
                      className="aap-shadow-inset rounded-lg bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8]"
                    >
                      <option value="summary">Zusammenfassung</option>
                      <option value="lore">Lore-Kontext</option>
                      <option value="note">Hinweis</option>
                    </select>
                    <input
                      type="text"
                      value={block.title}
                      onFocus={(e) =>
                        registerActiveField(
                          e.currentTarget,
                          () => block.title,
                          (nextVal) =>
                            updateBlock(block.id, (b) =>
                              b.type === 'callout' ? { ...b, title: nextVal } : b
                            )
                        )
                      }
                      onChange={(e) =>
                        updateBlock(block.id, (b) =>
                          b.type === 'callout' ? { ...b, title: e.target.value } : b
                        )
                      }
                      placeholder="Box-Titel..."
                      className="aap-shadow-inset sm:col-span-2 rounded-lg bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8]"
                    />
                  </div>
                  <textarea
                    rows={4}
                    value={block.text}
                    onFocus={(e) =>
                      registerActiveField(
                        e.currentTarget,
                        () => block.text,
                        (nextVal) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'callout' ? { ...b, text: nextVal } : b
                          )
                      )
                    }
                    onChange={(e) =>
                      updateBlock(block.id, (b) =>
                        b.type === 'callout' ? { ...b, text: e.target.value } : b
                      )
                    }
                    className="aap-shadow-inset w-full rounded-xl bg-[#0A0908] p-3 text-xs text-[#F2EDE8]"
                  />
                </div>
              )}

              {block.type === 'image' && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-[160px_1fr]">
                  <div className="space-y-2">
                    <div className="aap-shadow-panel aspect-[4/3] overflow-hidden rounded-lg bg-[#0A0908]">
                      <img
                        src={withBasePath(block.url)}
                        alt={block.alt}
                        referrerPolicy="no-referrer"
                        className={`h-full w-full ${
                          block.fitMode === 'contain' ? 'object-contain' : 'object-cover'
                        }`}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setMediaTarget({ kind: 'image_block', blockId: block.id })
                      }
                      className="aap-gradient-bg aap-shadow-control w-full rounded-lg px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                    >
                      Bild aus Mediathek
                    </button>
                  </div>
                  <div>{renderImageDisplayControls(block)}</div>
                </div>
              )}

              {block.type === 'video' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        setMediaTarget({ kind: 'video_block', blockId: block.id })
                      }
                      className="aap-gradient-bg aap-shadow-control rounded-lg px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                    >
                      Video aus Mediathek wählen
                    </button>
                    <span className="truncate text-xs text-[#F2EDE8]/60 font-mono">
                      {block.url}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      value={block.title || ''}
                      onChange={(e) =>
                        updateBlock(block.id, (b) =>
                          b.type === 'video' ? { ...b, title: e.target.value } : b
                        )
                      }
                      placeholder="Video-Titel..."
                      className="aap-shadow-inset rounded-lg bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8]"
                    />
                    <input
                      type="text"
                      value={block.caption || ''}
                      onChange={(e) =>
                        updateBlock(block.id, (b) =>
                          b.type === 'video' ? { ...b, caption: e.target.value } : b
                        )
                      }
                      placeholder="Untertitel / Beschreibung..."
                      className="aap-shadow-inset rounded-lg bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8]"
                    />
                  </div>
                </div>
              )}

              {block.type === 'audio' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        setMediaTarget({ kind: 'audio_block', blockId: block.id })
                      }
                      className="aap-gradient-bg aap-shadow-control rounded-lg px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                    >
                      Audio aus Mediathek wählen
                    </button>
                    <span className="truncate text-xs text-[#F2EDE8]/60 font-mono">
                      {block.url}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <input
                      type="text"
                      value={block.title || ''}
                      onChange={(e) =>
                        updateBlock(block.id, (b) =>
                          b.type === 'audio' ? { ...b, title: e.target.value } : b
                        )
                      }
                      placeholder="Audiotitel..."
                      className="aap-shadow-inset rounded-lg bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8]"
                    />
                    <input
                      type="text"
                      value={block.artist || ''}
                      onChange={(e) =>
                        updateBlock(block.id, (b) =>
                          b.type === 'audio' ? { ...b, artist: e.target.value } : b
                        )
                      }
                      placeholder="Interpret / Künstler..."
                      className="aap-shadow-inset rounded-lg bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8]"
                    />
                    <input
                      type="text"
                      value={block.caption || ''}
                      onChange={(e) =>
                        updateBlock(block.id, (b) =>
                          b.type === 'audio' ? { ...b, caption: e.target.value } : b
                        )
                      }
                      placeholder="Beschreibung..."
                      className="aap-shadow-inset rounded-lg bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8]"
                    />
                  </div>
                </div>
              )}

              {block.type === 'quote' && (
                <div className="space-y-2">
                  <textarea
                    rows={2}
                    value={block.text}
                    onFocus={(e) =>
                      registerActiveField(
                        e.currentTarget,
                        () => block.text,
                        (nextVal) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'quote' ? { ...b, text: nextVal } : b
                          )
                      )
                    }
                    onChange={(e) =>
                      updateBlock(block.id, (b) =>
                        b.type === 'quote' ? { ...b, text: e.target.value } : b
                      )
                    }
                    className="aap-shadow-inset w-full rounded-lg bg-[#0A0908] p-2.5 text-xs text-[#F2EDE8]"
                  />
                  <input
                    type="text"
                    value={block.attribution || ''}
                    onFocus={(e) =>
                      registerActiveField(
                        e.currentTarget,
                        () => block.attribution || '',
                        (nextVal) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'quote' ? { ...b, attribution: nextVal } : b
                          )
                      )
                    }
                    onChange={(e) =>
                      updateBlock(block.id, (b) =>
                        b.type === 'quote' ? { ...b, attribution: e.target.value } : b
                      )
                    }
                    placeholder="Autor / Quelle..."
                    className="aap-shadow-inset w-full rounded-lg bg-[#0A0908] px-3 py-1.5 text-xs text-[#F2EDE8]"
                  />
                </div>
              )}

              {block.type === 'list' && (
                <textarea
                  rows={Math.max(3, block.items.length)}
                  value={block.items.join('\n')}
                  onFocus={(e) =>
                    registerActiveField(
                      e.currentTarget,
                      () => block.items.join('\n'),
                      (nextVal) =>
                        updateBlock(block.id, (b) =>
                          b.type === 'list' ? { ...b, items: nextVal.split('\n') } : b
                        )
                    )
                  }
                  onChange={(e) =>
                    updateBlock(block.id, (b) =>
                      b.type === 'list' ? { ...b, items: e.target.value.split('\n') } : b
                    )
                  }
                  className="aap-shadow-inset w-full rounded-lg bg-[#0A0908] p-2.5 text-xs text-[#F2EDE8]"
                />
              )}

              {block.type === 'hotspot_map' && renderHotspotMapBlockEditor(block)}

              {block.type === 'lore_graph' && renderCustomLoreGraphEditor(block)}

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
                    className="aap-shadow-inset w-full rounded-lg bg-[#0A0908] px-3 py-1.5 text-xs text-[#F2EDE8]"
                  />
                  <input
                    type="text"
                    value={block.warningText}
                    onChange={(e) =>
                      updateBlock(block.id, (b) =>
                        b.type === 'spoiler' ? { ...b, warningText: e.target.value } : b
                      )
                    }
                    className="aap-shadow-inset w-full rounded-lg bg-[#0A0908] px-3 py-1.5 text-xs text-[#F2EDE8]"
                  />
                </div>
              )}

              {block.type === 'infobox' && renderInfoboxEditorControls(block)}

              {block.type === 'gallery' && renderGalleryEditor(block)}

              {block.type === 'stats' && (
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={block.title || ''}
                      onChange={(e) =>
                        updateBlock(block.id, (b) =>
                          b.type === 'stats' ? { ...b, title: e.target.value } : b
                        )
                      }
                      placeholder="Titel..."
                      className="aap-shadow-inset rounded-lg bg-[#0A0908] px-3 py-1.5 text-[#F2EDE8]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateBlock(block.id, (b) =>
                          b.type === 'stats'
                            ? {
                                ...b,
                                items: [
                                  ...b.items,
                                  { id: uid('st'), label: 'Neuer Wert', value: 50, max: 100 },
                                ],
                              }
                            : b
                        )
                      }
                      className="aap-shadow-control rounded-lg bg-[#0A0908] px-2.5 py-1 text-[#5CD62E] cursor-pointer"
                    >
                      + Balken
                    </button>
                  </div>
                  {block.items.map((item) => (
                    <div key={item.id} className="grid grid-cols-[1fr_70px_70px_auto] gap-1.5">
                      <input
                        type="text"
                        value={item.label}
                        onChange={(e) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'stats'
                              ? {
                                  ...b,
                                  items: b.items.map((it) =>
                                    it.id === item.id ? { ...it, label: e.target.value } : it
                                  ),
                                }
                              : b
                          )
                        }
                        className="aap-shadow-inset rounded bg-[#0A0908] px-2 py-1 text-[#F2EDE8]"
                      />
                      <input
                        type="number"
                        value={item.value}
                        onChange={(e) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'stats'
                              ? {
                                  ...b,
                                  items: b.items.map((it) =>
                                    it.id === item.id
                                      ? { ...it, value: Number(e.target.value) }
                                      : it
                                  ),
                                }
                              : b
                          )
                        }
                        className="aap-shadow-inset rounded bg-[#0A0908] px-2 py-1 font-mono text-[#5CD62E]"
                      />
                      <input
                        type="number"
                        value={item.max || 100}
                        onChange={(e) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'stats'
                              ? {
                                  ...b,
                                  items: b.items.map((it) =>
                                    it.id === item.id
                                      ? { ...it, max: Math.max(1, Number(e.target.value)) }
                                      : it
                                  ),
                                }
                              : b
                          )
                        }
                        className="aap-shadow-inset rounded bg-[#0A0908] px-2 py-1 font-mono text-[#F2EDE8]/70"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateBlock(block.id, (b) =>
                            b.type === 'stats'
                              ? { ...b, items: b.items.filter((it) => it.id !== item.id) }
                              : b
                          )
                        }
                        className="px-1.5 text-[#F0715E] cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {block.type === 'timeline' && renderTimelineEditor(block)}

              {block.type === 'tabs' && (
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={block.title || ''}
                      onChange={(e) =>
                        updateBlock(block.id, (b) =>
                          b.type === 'tabs' ? { ...b, title: e.target.value } : b
                        )
                      }
                      placeholder="Reiter-Block Titel..."
                      className="aap-shadow-inset rounded-lg bg-[#0A0908] px-3 py-1.5 text-[#F2EDE8]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateBlock(block.id, (b) =>
                          b.type === 'tabs'
                            ? {
                                ...b,
                                tabs: [
                                  ...b.tabs,
                                  { id: uid('tb'), label: `Tab ${b.tabs.length + 1}`, body: '' },
                                ],
                              }
                            : b
                        )
                      }
                      className="aap-shadow-control rounded-lg bg-[#0A0908] px-2.5 py-1 text-[#5CD62E] cursor-pointer"
                    >
                      + Reiter
                    </button>
                  </div>
                  {block.tabs.map((tab) => (
                    <div key={tab.id} className="aap-shadow-inset rounded-lg bg-[#0A0908] p-2 space-y-1.5">
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={tab.label}
                          onChange={(e) =>
                            updateBlock(block.id, (b) =>
                              b.type === 'tabs'
                                ? {
                                    ...b,
                                    tabs: b.tabs.map((t) =>
                                      t.id === tab.id ? { ...t, label: e.target.value } : t
                                    ),
                                  }
                                : b
                            )
                          }
                          className="aap-shadow-inset w-36 rounded bg-[#131110] px-2 py-1 text-[#5CD62E]"
                        />
                        <input
                          type="text"
                          value={tab.heading || ''}
                          onFocus={(e) =>
                            registerActiveField(
                              e.currentTarget,
                              () => tab.heading || '',
                              (nextVal) =>
                                updateBlock(block.id, (b) =>
                                  b.type === 'tabs'
                                    ? {
                                        ...b,
                                        tabs: b.tabs.map((t) =>
                                          t.id === tab.id ? { ...t, heading: nextVal } : t
                                        ),
                                      }
                                    : b
                                )
                            )
                          }
                          onChange={(e) =>
                            updateBlock(block.id, (b) =>
                              b.type === 'tabs'
                                ? {
                                    ...b,
                                    tabs: b.tabs.map((t) =>
                                      t.id === tab.id ? { ...t, heading: e.target.value } : t
                                    ),
                                  }
                                : b
                            )
                          }
                          placeholder="Überschrift..."
                          className="aap-shadow-inset flex-1 rounded bg-[#131110] px-2 py-1 text-[#F2EDE8]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateBlock(block.id, (b) =>
                              b.type === 'tabs'
                                ? { ...b, tabs: b.tabs.filter((t) => t.id !== tab.id) }
                                : b
                            )
                          }
                          className="px-1 text-[#F0715E] cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <textarea
                        rows={2}
                        value={tab.body}
                        onFocus={(e) =>
                          registerActiveField(
                            e.currentTarget,
                            () => tab.body,
                            (nextVal) =>
                              updateBlock(block.id, (b) =>
                                b.type === 'tabs'
                                  ? {
                                      ...b,
                                      tabs: b.tabs.map((t) =>
                                        t.id === tab.id ? { ...t, body: nextVal } : t
                                      ),
                                    }
                                  : b
                              )
                          )
                        }
                        onChange={(e) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'tabs'
                              ? {
                                  ...b,
                                  tabs: b.tabs.map((t) =>
                                    t.id === tab.id ? { ...t, body: e.target.value } : t
                                  ),
                                }
                              : b
                          )
                        }
                        className="aap-shadow-inset w-full rounded bg-[#131110] px-2 py-1 text-[#F2EDE8]"
                      />
                    </div>
                  ))}
                </div>
              )}

              {block.type === 'table' && renderTableEditor(block)}
            </div>
          ))}
        </section>
      )}

      {/* ===================================================================== */}
      {/* MODE 3: SIMPLIFIED AAP SOURCE CODE EDITOR                             */}
      {/* ===================================================================== */}
      {mode === 'source' && (
        <section className="space-y-4">
          <div className="aap-shadow-panel rounded-2xl bg-[#131110]/95 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-xl font-semibold text-[#F2EDE8]">
                  AAP Quellcode-Editor (Einfache Klartext-Syntax ohne HTML)
                </h3>
                <p className="text-[11px] text-[#F2EDE8]/55">
                  Nutze direkt Kurzbefehle für Überschriften (H1-H4), Zusammenfassungen, Graphen, Werte, Chroniken, Farbschema &amp; Karten.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSourceSplitPreview((v) => !v)}
                className="aap-shadow-control inline-flex items-center gap-1.5 rounded-xl bg-[#0A0908] px-3 py-1.5 text-xs text-[#F2EDE8]/85 hover:border-[#4AB91E] cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#5CD62E]" />
                <span>{sourceSplitPreview ? 'Nur Code' : 'Split-Vorschau'}</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5 border-t border-black/80 pt-3">
              <button
                type="button"
                onClick={() =>
                  insertSnippetInSource(
                    '[[zusammenfassung: Kurzüberblick | Wichtigste Fakten dieses Abschnitts in 2 Sätzen.]]'
                  )
                }
                className="aap-shadow-control rounded-lg bg-[#0A0908] px-2.5 py-1 text-[11px] font-medium text-[#5CD62E] hover:border-[#4AB91E] cursor-pointer"
              >
                + Zusammenfassung
              </button>
              <button
                type="button"
                onClick={() =>
                  insertSnippetInSource(
                    `[[karte: ${hotspotMaps[0]?.id || 'oberwelt-map'} | Titel: Schauplatz-Karte]]`
                  )
                }
                className="aap-shadow-control rounded-lg bg-[#0A0908] px-2.5 py-1 text-[11px] font-medium text-[#F0715E] hover:border-[#C4170A] cursor-pointer"
              >
                + Interaktive Karte
              </button>
              <button
                type="button"
                onClick={() =>
                  insertSnippetInSource(
                    '[[bild: /temp/temp-aap-hero.svg | position: center | breite: 340 | beschreibung: Beschreibung]]'
                  )
                }
                className="aap-shadow-control rounded-lg bg-[#0A0908] px-2.5 py-1 text-[11px] font-medium text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
              >
                + Bild
              </button>
              <button
                type="button"
                onClick={() =>
                  insertSnippetInSource(
                    '[[galerie: rotation | Titel: 3D-Rotationsgalerie\n/temp/temp-rodriguez-haupt.svg :: Figur 1 :: rodriguez-sanchez\n/temp/temp-aap-hero.svg :: Szene 2\n]]'
                  )
                }
                className="aap-shadow-control inline-flex items-center gap-1 rounded-lg bg-[#0A0908] px-2.5 py-1 text-[11px] font-medium text-[#5CD62E] hover:border-[#4AB91E] cursor-pointer"
              >
                <RotateCw className="h-3 w-3" />
                <span>+ 3D-Rotation</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  insertSnippetInSource(
                    '[[werte: Fähigkeiten\nKampfstärke: 85/100 | Sehr gefährlich im Nahkampf\nStrategie: 70/100\n]]'
                  )
                }
                className="aap-shadow-control rounded-lg bg-[#0A0908] px-2.5 py-1 text-[11px] font-medium text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
              >
                + Werte
              </button>
              <button
                type="button"
                onClick={() =>
                  insertSnippetInSource(
                    '[[tabelle: Übersichtstabelle | scale: md | breite: full\nkopf: Name :: Bereich :: Status\nzeile: Eintrag 1 :: Details :: Aktiv\n]]'
                  )
                }
                className="aap-shadow-control rounded-lg bg-[#0A0908] px-2.5 py-1 text-[11px] font-medium text-[#5CD62E] hover:border-[#4AB91E] cursor-pointer"
              >
                + Tabelle
              </button>
              <button
                type="button"
                onClick={() =>
                  insertSnippetInSource(
                    '[[chronik: Wendepunkte\nPhase I :: Beginn :: Ankunft in Bad Vöslau\n]]'
                  )
                }
                className="aap-shadow-control rounded-lg bg-[#0A0908] px-2.5 py-1 text-[11px] font-medium text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
              >
                + Chronik
              </button>
              <button
                type="button"
                onClick={() =>
                  insertSnippetInSource(
                    '[[reiter: Ansichten\nErste Ära :: Vorgeschichte :: Text für den ersten Tab\nGegenwart :: Heute :: Text für den zweiten Tab\n]]'
                  )
                }
                className="aap-shadow-control rounded-lg bg-[#0A0908] px-2.5 py-1 text-[11px] font-medium text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
              >
                + Reiter
              </button>
              <button
                type="button"
                onClick={() =>
                  insertSnippetInSource(
                    '[[infobox: Infobox Charakter\nTitel: Name\ntab: Standard = /temp/temp-rodriguez-haupt.svg | Hauptansicht\nZugehörigkeit: AAP Kollektiv\nStatus: Aktiv\n]]'
                  )
                }
                className="aap-shadow-control rounded-lg bg-[#0A0908] px-2.5 py-1 text-[11px] font-medium text-[#5CD62E] hover:border-[#4AB91E] cursor-pointer"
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
                className="aap-shadow-control rounded-lg bg-[#0A0908] px-2.5 py-1 text-[11px] font-medium text-[#F0715E] hover:border-[#C4170A] cursor-pointer"
              >
                + Spoiler-Gate
              </button>
              <button
                type="button"
                onClick={() => insertSnippetInSource('@farbschema: #0A0908 | #131110 | #C4170A | #4AB91E')}
                className="aap-shadow-control rounded-lg bg-[#0A0908] px-2.5 py-1 text-[11px] font-medium text-[#F2EDE8]/85 hover:border-[#4AB91E] cursor-pointer"
              >
                + Farbschema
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
              className="aap-shadow-inset w-full rounded-2xl bg-[#0A0908] p-5 font-mono text-xs leading-relaxed text-[#F2EDE8] focus:border-[#4AB91E] focus:outline-none"
            />

            {sourceSplitPreview && parsedSourcePreview && (
              <div className="aap-shadow-panel aap-themed-sheet max-h-[640px] overflow-y-auto rounded-2xl bg-[#131110]/94 p-6 space-y-4">
                <div className="border-b border-black/80 pb-3">
                  <span className="text-[10px] font-semibold uppercase tracking-widest text-[#5CD62E]">
                    Live-Vorschau · {parsedSourcePreview.blocks.length} erkannte Blöcke
                  </span>
                  <h3 className="mt-1 font-display text-2xl font-semibold text-[#F2EDE8]">
                    {parsedSourcePreview.title || 'Unbenannte Seite'}
                  </h3>
                </div>
                <div className="flow-root space-y-3 text-xs text-[#F2EDE8]/85">
                  {parsedSourcePreview.blocks.map((b) => {
                    if (b.type === 'heading') {
                      return (
                        <p key={b.id} className="font-display text-lg font-semibold text-[#F2EDE8] pt-2">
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
                            knownCategories={knownCategoriesMap}
                          />
                        </p>
                      );
                    }
                    if (b.type === 'table') {
                      return (
                        <div key={b.id} className="overflow-x-auto rounded-lg border border-black/80 bg-[#0A0908] p-2">
                          {b.title && <p className="mb-1 font-semibold text-[#5CD62E]">{b.title}</p>}
                          <table className="w-full border-collapse text-[11px]">
                            {b.hasHeaderRow !== false && (
                              <thead>
                                <tr className="border-b border-black/80">
                                  {b.headers.map((h, i) => (
                                    <th key={i} className="px-2 py-1 text-left font-semibold text-[#5CD62E]">
                                      {h}
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                            )}
                            <tbody>
                              {b.rows.map((r, ri) => (
                                <tr key={ri} className="border-b border-black/50 last:border-b-0">
                                  {r.map((c, ci) => (
                                    <td key={ci} className="px-2 py-1 text-[#F2EDE8]/85">
                                      <InlineWikiText
                                        text={c}
                                        knownSlugs={knownSlugs}
                                        onNavigatePage={() => {}}
                                        knownCategories={knownCategoriesMap}
                                      />
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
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
                          className={`aap-shadow-panel rounded-lg bg-[#0A0908] p-2 ${
                            b.wrapText && b.align === 'left'
                              ? 'float-left mr-3 mb-2'
                              : b.wrapText && b.align === 'right'
                              ? 'float-right ml-3 mb-2'
                              : b.align === 'right'
                              ? 'clear-both ml-auto'
                              : b.align === 'center'
                              ? 'clear-both mx-auto'
                              : 'clear-both mr-auto'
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
                    return (
                      <div key={b.id} className="aap-shadow-panel rounded p-2 text-[#F2EDE8]/70">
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

      {/* Floating Selection Formatting Popover */}
      <SelectionFormattingPopover
        activeFieldRef={activeFieldRef}
        allPages={allPages}
        categories={categories}
        onApplyTransform={(transform) => applySelectionTransform(transform)}
        enabled={mode !== 'source'}
      />

      {/* Modals */}
      <MediaPickerModal
        isOpen={mediaTarget !== null}
        allowedMediaType={
          mediaTarget?.kind === 'video_block'
            ? 'video'
            : mediaTarget?.kind === 'audio_block'
            ? 'audio'
            : mediaTarget?.kind === 'image_block' ||
              mediaTarget?.kind === 'featured_image' ||
              mediaTarget?.kind === 'page_background' ||
              mediaTarget?.kind === 'infobox_tab' ||
              mediaTarget?.kind === 'gallery_item' ||
              mediaTarget?.kind === 'custom_map_image' ||
              mediaTarget?.kind === 'timeline_entry_image'
            ? 'image'
            : 'all'
        }
        initialCategory={
          mediaTarget?.kind === 'video_block'
            ? 'misc'
            : mediaTarget?.kind === 'audio_block'
            ? 'misc'
            : 'all'
        }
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
