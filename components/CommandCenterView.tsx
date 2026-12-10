'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CommandCenterPresence,
  CrystalPortalNode,
  CrystalTone,
  HeaderNavDropdown,
  HeaderNavIcon,
  HeaderNavLinkItem,
  PageEditPresence,
  PageTypeDefinition,
  SiteConfig,
  SiteRingWorkItem,
  WikiCategory,
  WikiDatabase,
  WikiPage,
  WikiPageType,
} from '@/types/wiki';
import { MediaAsset, MediaAssetCategory } from '@/types/media';
import {
  DEFAULT_APP_VERSION,
  DEFAULT_PAGE_TYPES,
  DEFAULT_SITE_CONFIG,
  getPageTypeLabel,
  resolvePageTypes,
  resolveSiteConfig,
} from '@/lib/site-config';
import { withBasePath } from '@/lib/assets';
import { convertImageFileOrUrlToWebp } from '@/lib/image-convert';
import { slugifyTitle } from '@/lib/slug';
import {
  fetchMediaAssetsFromServer,
  loadMediaAssets,
  registerExternalMediaLinkOnServer,
  removeMediaAsset,
  replaceMediaOnServer,
  uploadMediaAsset,
} from '@/lib/storage/media-store';
import { useWikiAuth } from '@/lib/auth-context';
import { MediaPickerModal } from './MediaPickerModal';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Database,
  Download,
  Eye,
  FileText,
  FolderOpen,
  FolderTree,
  Gem,
  HardDrive,
  Image as ImageIcon,
  Link2,
  Menu,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Film,
  Music,
  Video as VideoIcon,
} from 'lucide-react';
import { detectMediaType } from '@/lib/storage/media-store';

export type CommandCenterTab = 'storage' | 'pages' | 'categories' | 'header' | 'frontpage';

interface ServerStatsSummary {
  dataDirLabel: string;
  uploadsDirLabel: string;
  wikiFileExists: boolean;
  wikiFileBytes: number;
  physicalMediaCount: number;
  physicalMediaBytes: number;
  seedMediaCount: number;
  pageCount: number;
}

interface CommandCenterViewProps {
  db: WikiDatabase;
  initialTab?: CommandCenterTab;
  activeTab?: CommandCenterTab;
  onTabChange?: (tab: CommandCenterTab) => void;
  serverStorageConnected: boolean;
  serverStats: ServerStatsSummary | null;
  activePageLocks?: PageEditPresence[];
  activeCommandAdmins?: CommandCenterPresence[];
  onRefreshFromServer?: () => void;
  onUpdateSiteConfig: (config: SiteConfig) => boolean | void | Promise<boolean | void>;
  onSavePageTypes?: (pageTypes: PageTypeDefinition[]) => boolean | void | Promise<boolean | void>;
  onSaveHeaderNav?: (headerNav: HeaderNavDropdown[]) => boolean | void | Promise<boolean | void>;
  onSaveFrontpageConfig?: (siteConfig: SiteConfig) => boolean | void | Promise<boolean | void>;
  onReplaceDb?: (nextDb: WikiDatabase, toast?: string) => void;
  onSaveCategories?: (
    nextCategories: WikiCategory[],
    renamedPairs?: { oldName: string; newName: string }[]
  ) => boolean | void | Promise<boolean | void>;
  onOpenEditor: (page: WikiPage) => void;
  onCreatePage: (presetTitle?: string) => void;
  onDuplicatePage: (page: WikiPage) => void;
  onTogglePageStatus: (slug: string) => void;
  onDeletePage: (slug: string) => void;
  onOpenPage: (slug: string) => void;
  onExportArchive: () => void | Promise<void>;
  onImportArchive: (
    jsonText: string
  ) => boolean | { ok: boolean; message?: string } | Promise<boolean | { ok: boolean; message?: string }>;
  onResetArchive: () => void;
  onOpenLoginModal: () => void;
}

const PAGE_TYPE_LABEL: Record<WikiPageType, string> = {
  character: 'Charakter',
  work: 'Werk',
  location: 'Schauplatz',
  system: 'System',
  hub: 'Portal',
};

const ICON_OPTIONS: { value: HeaderNavIcon | 'clock'; label: string }[] = [
  { value: 'compass', label: 'Kompass' },
  { value: 'book', label: 'Buch / Handlung' },
  { value: 'film', label: 'Film / Medien' },
  { value: 'clock', label: 'Uhr / Timeline' },
  { value: 'users', label: 'Personen' },
  { value: 'globe', label: 'Welt / Globus' },
  { value: 'map', label: 'Karte' },
  { value: 'network', label: 'Netzwerk / Graph' },
  { value: 'sparkles', label: 'Stern / Portal' },
];

const CRYSTAL_TONE_OPTIONS: { value: CrystalTone; label: string; swatch: string }[] = [
  { value: 'emerald', label: 'Smaragdgrün', swatch: '#4AB91E' },
  { value: 'crimson', label: 'Karminrot', swatch: '#C4170A' },
  { value: 'amber', label: 'Bernstein', swatch: '#D97706' },
  { value: 'jade', label: 'Jadegrün', swatch: '#10B981' },
  { value: 'sapphire', label: 'Saphirblau', swatch: '#2563EB' },
  { value: 'amethyst', label: 'Amethystviolett', swatch: '#9333EA' },
  { value: 'ruby', label: 'Rubinrot', swatch: '#E11D48' },
  { value: 'cyan', label: 'Kristall-Cyan', swatch: '#06B6D4' },
  { value: 'plasma', label: 'Plasmaviolett', swatch: '#C026D3' },
  { value: 'obsidian', label: 'Obsidian', swatch: '#64748B' },
  { value: 'gold', label: 'Reingold', swatch: '#EAB308' },
];

const DEFAULT_TEMP_BY_TYPE: Record<WikiPageType, string> = {
  character: '/temp/temp-rodriguez-haupt.svg',
  work: '/temp/temp-der-flexer.svg',
  location: '/temp/temp-bad-voslau-map.svg',
  system: '/temp/temp-overload.svg',
  hub: '/temp/temp-aap-hero.svg',
};

function formatBytes(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function CommandCenterView({
  db,
  initialTab = 'storage',
  activeTab: controlledTab,
  onTabChange,
  serverStorageConnected,
  serverStats,
  activePageLocks,
  activeCommandAdmins,
  onRefreshFromServer,
  onUpdateSiteConfig,
  onSavePageTypes,
  onSaveHeaderNav,
  onSaveFrontpageConfig,
  onReplaceDb,
  onSaveCategories,
  onOpenEditor,
  onCreatePage,
  onDuplicatePage,
  onTogglePageStatus,
  onDeletePage,
  onOpenPage,
  onExportArchive,
  onImportArchive,
  onResetArchive,
  onOpenLoginModal,
}: CommandCenterViewProps) {
  const { user, token, isLoggedIn } = useWikiAuth();
  const [internalTab, setInternalTab] = useState<CommandCenterTab>(initialTab);
  const activeTab = controlledTab ?? internalTab;
  const setActiveTab = (tab: CommandCenterTab) => {
    if (onTabChange) onTabChange(tab);
    else setInternalTab(tab);
  };

  // Media / Storage Ledger state
  const [assets, setAssets] = useState<MediaAsset[]>(() => loadMediaAssets());
  const [mediaFilter, setMediaFilter] = useState<'all' | 'physical' | 'links' | 'temp'>('all');
  const [mediaTypeFilter, setMediaTypeFilter] = useState<'all' | 'image' | 'video' | 'audio'>('all');
  const [mediaSearch, setMediaSearch] = useState('');
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadCaption, setUploadCaption] = useState('');
  const [uploadCategory, setUploadCategory] = useState<MediaAssetCategory>('character');
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgressText, setUploadProgressText] = useState<string | null>(null);

  // External link media form
  const [linkUrl, setLinkUrl] = useState('');
  const [linkTitle, setLinkTitle] = useState('');
  const [linkCategory, setLinkCategory] = useState<MediaAssetCategory>('character');
  const [isSavingLink, setIsSavingLink] = useState(false);

  // Replace Any Media Asset state
  const [replacingAsset, setReplacingAsset] = useState<MediaAsset | null>(null);
  const replaceAssetFileRef = useRef<HTMLInputElement>(null);

  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [confirmDeleteAsset, setConfirmDeleteAsset] = useState<string | null>(null);

  // Pages Manager state
  const [pageSearch, setPageSearch] = useState('');
  const [pageStatusFilter, setPageStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [pageSort, setPageSort] = useState<'alpha' | 'newest'>('alpha');
  const [confirmDeleteSlug, setConfirmDeleteSlug] = useState<string | null>(null);

  // Categories Manager state (auto-syncs with server db when not locally edited)
  const [catDirty, setCatDirty] = useState(false);
  const [catDraftsState, setCatDraftsState] = useState<WikiCategory[]>(() =>
    structuredClone(db.categories)
  );
  const catDrafts = catDirty ? catDraftsState : db.categories;
  const setCatDrafts = (
    val: WikiCategory[] | ((prev: WikiCategory[]) => WikiCategory[])
  ) => {
    const next = typeof val === 'function' ? val(catDrafts) : val;
    setCatDirty(true);
    setCatDraftsState(next);
  };

  const [catRenameMap, setCatRenameMap] = useState<Record<string, string>>({});
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [newTypeLabel, setNewTypeLabel] = useState('');
  const [newTypePlural, setNewTypePlural] = useState('');
  const [newTypeColor, setNewTypeColor] = useState('#5CD62E');

  // Editable SiteConfig split by independent section so concurrent admins never clobber other sections
  const serverResolvedSite = useMemo(
    () => resolveSiteConfig(db.siteConfig),
    [db.siteConfig]
  );
  const [pageTypesDirty, setPageTypesDirty] = useState(false);
  const [pageTypesState, setPageTypesState] = useState<PageTypeDefinition[]>(() =>
    structuredClone(resolvePageTypes(db.siteConfig))
  );
  const [headerNavDirty, setHeaderNavDirty] = useState(false);
  const [headerNavState, setHeaderNavState] = useState<HeaderNavDropdown[]>(() =>
    structuredClone(resolveSiteConfig(db.siteConfig).headerNav)
  );
  const [frontpageDirty, setFrontpageDirty] = useState(false);
  const [frontpageState, setFrontpageState] = useState<SiteConfig>(() =>
    structuredClone(resolveSiteConfig(db.siteConfig))
  );

  const siteDraft: SiteConfig = useMemo(
    () => ({
      ...(frontpageDirty ? frontpageState : serverResolvedSite),
      headerNav: headerNavDirty ? headerNavState : serverResolvedSite.headerNav,
      pageTypes: pageTypesDirty
        ? pageTypesState
        : serverResolvedSite.pageTypes && serverResolvedSite.pageTypes.length > 0
          ? serverResolvedSite.pageTypes
          : DEFAULT_PAGE_TYPES,
    }),
    [
      frontpageDirty,
      frontpageState,
      headerNavDirty,
      headerNavState,
      pageTypesDirty,
      pageTypesState,
      serverResolvedSite,
    ]
  );

  const setSiteDraft = (val: SiteConfig | ((prev: SiteConfig) => SiteConfig)) => {
    const next = typeof val === 'function' ? val(siteDraft) : val;
    const headerChanged = next.headerNav !== siteDraft.headerNav;
    const typesChanged = next.pageTypes !== siteDraft.pageTypes;
    if (headerChanged) {
      setHeaderNavDirty(true);
      setHeaderNavState(next.headerNav);
    }
    if (typesChanged) {
      setPageTypesDirty(true);
      setPageTypesState(
        next.pageTypes && next.pageTypes.length > 0 ? next.pageTypes : DEFAULT_PAGE_TYPES
      );
    }
    if (!headerChanged && !typesChanged) {
      setFrontpageDirty(true);
      setFrontpageState(next);
    }
  };

  const [heroMediaPickerOpen, setHeroMediaPickerOpen] = useState(false);
  const [ringWorkPickerTargetId, setRingWorkPickerTargetId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isSavingConfig, setIsSavingConfig] = useState(false);
  const [confirmResetDb, setConfirmResetDb] = useState(false);

  const imageFileInputRef = useRef<HTMLInputElement>(null);
  const jsonImportRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    fetchMediaAssetsFromServer().then((res) => {
      if (active) setAssets(res.assets);
    });
    return () => {
      active = false;
    };
  }, []);

  const flashStatus = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => {
      setStatusMessage((cur) => (cur === msg ? null : cur));
    }, 4000);
  };

  const refreshMedia = async () => {
    const res = await fetchMediaAssetsFromServer();
    setAssets(res.assets);
  };

  // Determine which pages/maps/timelines/frontpage entries reference each media URL
  const mediaUsageMap = useMemo(() => {
    const map = new Map<string, string[]>();
    const addUsage = (url: string | undefined, label: string) => {
      if (!url) return;
      const list = map.get(url) || [];
      if (!list.includes(label)) list.push(label);
      map.set(url, list);
    };
    for (const p of db.pages) {
      addUsage(p.featuredImage, p.title);
      addUsage(p.background?.imageUrl, p.title);
      for (const b of p.blocks) {
        if (b.type === 'image') addUsage(b.url, p.title);
        else if (b.type === 'infobox') b.tabs.forEach((t) => addUsage(t.imageUrl, p.title));
        else if (b.type === 'gallery') b.items.forEach((it) => addUsage(it.url, p.title));
        else if (b.type === 'video') {
          addUsage(b.url, p.title);
          addUsage(b.posterUrl, p.title);
        } else if (b.type === 'audio') {
          addUsage(b.url, p.title);
        } else if (b.type === 'hotspot_map') {
          addUsage(b.customMap?.imageUrl, p.title);
        } else if (b.type === 'timeline') {
          b.entries.forEach((en) => addUsage(en.imageUrl, p.title));
        }
      }
    }
    for (const m of db.hotspotMaps) {
      addUsage(m.imageUrl, `Karte: ${m.title}`);
    }
    for (const tl of db.timelines || []) {
      tl.entries.forEach((en) => addUsage(en.imageUrl, `Timeline: ${tl.title}`));
    }
    if (db.siteConfig?.heroBackdropUrl) {
      addUsage(db.siteConfig.heroBackdropUrl, 'Startseite: Hero-Hintergrund');
    }
    for (const w of db.siteConfig?.ringWorks || []) {
      addUsage(w.image, `Startseite: ${w.title}`);
    }
    return map;
  }, [db.pages, db.hotspotMaps, db.timelines, db.siteConfig]);

  // Count pages missing featuredImage or having empty infobox tab URLs
  const pagesMissingImagesCount = useMemo(() => {
    return db.pages.filter((p) => {
      if (!p.featuredImage) return true;
      return p.blocks.some(
        (b) => b.type === 'infobox' && b.tabs.some((t) => !t.imageUrl || !t.imageUrl.trim())
      );
    }).length;
  }, [db.pages]);

  const filteredAssets = useMemo(() => {
    const q = mediaSearch.trim().toLowerCase();
    return assets.filter((a) => {
      const actualType = a.mediaType || detectMediaType(a.filename || a.url);
      if (mediaTypeFilter !== 'all' && actualType !== mediaTypeFilter) return false;
      const isLink = a.sourceType === 'link' || a.url.startsWith('http://') || a.url.startsWith('https://');
      const isTemp = a.isPlaceholder || a.sourceType === 'temp';
      if (mediaFilter === 'physical' && (isTemp || isLink)) return false;
      if (mediaFilter === 'links' && !isLink) return false;
      if (mediaFilter === 'temp' && !isTemp) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.filename.toLowerCase().includes(q) ||
        a.url.toLowerCase().includes(q)
      );
    });
  }, [assets, mediaFilter, mediaTypeFilter, mediaSearch]);

  const filteredPages = useMemo(() => {
    const q = pageSearch.trim().toLowerCase();
    return db.pages
      .filter((p) => {
        if (pageStatusFilter !== 'all' && p.status !== pageStatusFilter) return false;
        if (!q) return true;
        return (
          p.title.toLowerCase().includes(q) ||
          p.slug.toLowerCase().includes(q) ||
          p.categories.some((c) => c.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (pageSort === 'newest') {
          const timeA = new Date(a.updatedAt || 0).getTime();
          const timeB = new Date(b.updatedAt || 0).getTime();
          return timeB - timeA || a.title.localeCompare(b.title, 'de', { sensitivity: 'base' });
        }
        return a.title.localeCompare(b.title, 'de', { sensitivity: 'base' });
      });
  }, [db.pages, pageSearch, pageStatusFilter, pageSort]);

  const handleSelectBatchFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    const valid: File[] = [];
    for (let i = 0; i < fileList.length; i += 1) {
      const f = fileList[i];
      const type = detectMediaType(f.type || f.name);
      if ((type === 'image' || type === 'video' || type === 'audio') && f.size <= 48 * 1024 * 1024) {
        valid.push(f);
      }
    }
    if (valid.length === 0) {
      flashStatus('Keine gültigen Medien-Dateien (Bild, Video, Audio bis 48 MB) ausgewählt.');
      return;
    }
    setPendingFiles(valid);
    if (valid.length === 1 && !uploadTitle.trim()) {
      setUploadTitle(valid[0].name.replace(/\.[^.]+$/, ''));
    }
  };

  const handleBatchUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pendingFiles.length === 0) {
      flashStatus('Bitte zuerst eine oder mehrere Medien-Dateien auswählen.');
      return;
    }
    setIsUploading(true);
    let serverSavedCount = 0;
    let totalSavedCount = 0;
    let firstServerError: string | undefined;

    for (let i = 0; i < pendingFiles.length; i += 1) {
      const file = pendingFiles[i];
      const mType = detectMediaType(file.type || file.name);
      setUploadProgressText(
        `Lade & speichere (${i + 1}/${pendingFiles.length}): ${file.name}`
      );
      try {
        let dataUrl = '';
        let finalFilename = file.name;
        let finalMime = file.type;

        if (mType === 'image' && file.type !== 'image/svg+xml' && file.type !== 'image/gif') {
          const converted = await convertImageFileOrUrlToWebp(
            file,
            file.name.replace(/\.[^.]+$/, '')
          );
          dataUrl = converted.dataUrl;
          finalFilename = converted.filename;
          finalMime = converted.mimeType;
        } else if (mType === 'image') {
          dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.onerror = reject;
            reader.readAsDataURL(file);
          });
          finalMime = file.type;
        } else {
          finalMime = file.type || (mType === 'video' ? 'video/mp4' : 'audio/mpeg');
        }

        const titleForFile =
          pendingFiles.length === 1 && uploadTitle.trim()
            ? uploadTitle.trim()
            : file.name.replace(/\.[^.]+$/, '');
        const res = await uploadMediaAsset({
          title: titleForFile,
          caption: uploadCaption.trim() || undefined,
          urlOrDataUrl: dataUrl || undefined,
          file: mType === 'image' ? undefined : file,
          filename: finalFilename,
          mimeType: finalMime,
          fileSizeBytes: file.size,
          category: uploadCategory,
          uploadedBy: user?.username || 'Admin',
          token,
          isAuthenticated: isLoggedIn,
        });
        if (res.asset) {
          totalSavedCount += 1;
        }
        if (res.storedOnServer) {
          serverSavedCount += 1;
        } else if (!firstServerError && res.error) {
          firstServerError = res.error;
        }
      } catch {
        // Continue batch cleanly
      }
    }

    await refreshMedia();
    setIsUploading(false);
    setUploadProgressText(null);
    setPendingFiles([]);
    setUploadTitle('');
    setUploadCaption('');
    if (imageFileInputRef.current) imageFileInputRef.current.value = '';
    flashStatus(
      firstServerError
        ? `${totalSavedCount} Datei(en) gespeichert (${serverSavedCount} auf Server). Hinweis: ${firstServerError}`
        : `${totalSavedCount} Datei(en) gespeichert (${serverSavedCount} physisch auf Server).`
    );
  };

  const handleRegisterExternalLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkUrl.trim()) return;
    setIsSavingLink(true);
    const res = await registerExternalMediaLinkOnServer({
      url: linkUrl.trim(),
      title: linkTitle.trim() || 'Verlinktes Bild',
      category: linkCategory,
      uploadedBy: user?.username || 'Admin',
      token,
      isAuthenticated: isLoggedIn,
    });
    setIsSavingLink(false);
    if (res.error) {
      flashStatus(res.error);
      return;
    }
    await refreshMedia();
    setLinkUrl('');
    setLinkTitle('');
    flashStatus(
      res.storedOnServer
        ? `Externer Bild-Link „${res.asset.title}“ serverseitig gespeichert.`
        : `Externer Bild-Link lokal hinzugefügt.`
    );
  };

  const replaceImageReferencesLocally = (oldUrl: string, newUrl: string): WikiDatabase => {
    const nextPages = db.pages.map((page) => ({
      ...page,
      featuredImage: page.featuredImage === oldUrl ? newUrl : page.featuredImage,
      background:
        page.background?.imageUrl === oldUrl
          ? { ...page.background, imageUrl: newUrl }
          : page.background,
      blocks: page.blocks.map((block) => {
        if (block.type === 'image' && block.url === oldUrl) {
          return { ...block, url: newUrl };
        }
        if (block.type === 'video' && (block.url === oldUrl || block.posterUrl === oldUrl)) {
          return {
            ...block,
            url: block.url === oldUrl ? newUrl : block.url,
            posterUrl: block.posterUrl === oldUrl ? newUrl : block.posterUrl,
          };
        }
        if (block.type === 'audio' && block.url === oldUrl) {
          return { ...block, url: newUrl };
        }
        if (block.type === 'infobox') {
          return {
            ...block,
            tabs: block.tabs.map((t) => (t.imageUrl === oldUrl ? { ...t, imageUrl: newUrl } : t)),
          };
        }
        if (block.type === 'gallery') {
          return {
            ...block,
            items: block.items.map((item) => (item.url === oldUrl ? { ...item, url: newUrl } : item)),
          };
        }
        if (block.type === 'hotspot_map' && block.customMap?.imageUrl === oldUrl) {
          return {
            ...block,
            customMap: { ...block.customMap, imageUrl: newUrl },
          };
        }
        if (block.type === 'timeline') {
          return {
            ...block,
            entries: block.entries.map((en) =>
              en.imageUrl === oldUrl ? { ...en, imageUrl: newUrl } : en
            ),
          };
        }
        return block;
      }),
    }));

    const nextMaps = db.hotspotMaps.map((m) =>
      m.imageUrl === oldUrl ? { ...m, imageUrl: newUrl, updatedAt: new Date().toISOString() } : m
    );

    const nextTimelines = db.timelines?.map((tl) => ({
      ...tl,
      entries: tl.entries.map((en) =>
        en.imageUrl === oldUrl ? { ...en, imageUrl: newUrl } : en
      ),
    }));

    const nextSiteConfig = db.siteConfig
      ? {
          ...db.siteConfig,
          heroBackdropUrl:
            db.siteConfig.heroBackdropUrl === oldUrl ? newUrl : db.siteConfig.heroBackdropUrl,
          ringWorks: db.siteConfig.ringWorks?.map((w) =>
            w.image === oldUrl ? { ...w, image: newUrl } : w
          ),
        }
      : undefined;

    return {
      ...db,
      pages: nextPages,
      hotspotMaps: nextMaps,
      timelines: nextTimelines,
      siteConfig: nextSiteConfig,
    };
  };

  const handleReplaceAssetFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetAsset = replacingAsset;
    e.target.value = '';
    if (!file || !targetAsset) return;

    try {
      const mType = detectMediaType(file.type || file.name);
      let dataUrl = '';
      let finalFilename = file.name;
      let finalMime = file.type;
      let finalSize = file.size;

      if (mType === 'image' && file.type !== 'image/svg+xml' && file.type !== 'image/gif') {
        setUploadProgressText(`Ersetze „${targetAsset.title}“ durch WebP...`);
        const converted = await convertImageFileOrUrlToWebp(
          file,
          targetAsset.filename.replace(/^temp-/, '').replace(/\.[^.]+$/, '') || targetAsset.title
        );
        dataUrl = converted.dataUrl;
        finalFilename = converted.filename;
        finalMime = converted.mimeType;
        finalSize = converted.fileSizeBytes;
      } else {
        setUploadProgressText(`Ersetze „${targetAsset.title}“...`);
        dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
        finalMime = file.type || (mType === 'video' ? 'video/mp4' : 'audio/mpeg');
      }

      if (serverStorageConnected && isLoggedIn) {
        const res = await replaceMediaOnServer({
          assetId: targetAsset.id,
          targetUrl: targetAsset.url,
          filename: finalFilename,
          mimeType: finalMime,
          base64Payload: dataUrl,
          title: targetAsset.title,
          caption: targetAsset.caption,
          category: targetAsset.category,
          token,
        });

        if (!res.ok) {
          flashStatus(res.error || 'Medium konnte nicht ersetzt werden.');
        } else {
          if (res.assets) setAssets(res.assets);
          else await refreshMedia();
          if (res.db && onReplaceDb) {
            onReplaceDb(
              res.db,
              `Medium „${targetAsset.title}“ überall im Wiki durch ${finalFilename} ersetzt.`
            );
          } else {
            flashStatus(`Medium „${targetAsset.title}“ ersetzt.`);
          }
        }
      } else {
        const uploaded = await uploadMediaAsset({
          title: targetAsset.title,
          caption: targetAsset.caption,
          urlOrDataUrl: dataUrl,
          filename: finalFilename,
          mimeType: finalMime,
          fileSizeBytes: finalSize,
          category: targetAsset.category,
          uploadedBy: user?.username || 'Admin',
          token,
          isAuthenticated: isLoggedIn,
        });
        if (!uploaded.asset) {
          flashStatus(uploaded.error || 'Medium konnte nicht gespeichert werden.');
          return;
        }
        if (!targetAsset.isPlaceholder && targetAsset.sourceType !== 'temp') {
          await removeMediaAsset(targetAsset.id, token, isLoggedIn);
        }
        await refreshMedia();
        const nextDb = replaceImageReferencesLocally(targetAsset.url, uploaded.asset.url);
        if (onReplaceDb) {
          onReplaceDb(
            nextDb,
            `Medium „${targetAsset.title}“ lokal durch ${finalFilename} ersetzt.`
          );
        } else {
          flashStatus(`Medium „${targetAsset.title}“ lokal ersetzt.`);
        }
      }
    } catch {
      flashStatus('Fehler beim Verarbeiten der Ersatz-Datei.');
    } finally {
      setReplacingAsset(null);
      setUploadProgressText(null);
    }
  };

  const handleAutoAssignTempImages = () => {
    if (!onReplaceDb) return;
    let updatedCount = 0;
    const nextPages = db.pages.map((p) => {
      const fallbackUrl = DEFAULT_TEMP_BY_TYPE[p.pageType] || '/temp/temp-aap-hero.svg';
      let changed = false;
      let nextFeatured = p.featuredImage;
      if (!nextFeatured) {
        nextFeatured = fallbackUrl;
        changed = true;
      }
      const nextBlocks = p.blocks.map((b) => {
        if (b.type === 'infobox') {
          const hasEmptyTab = b.tabs.some((t) => !t.imageUrl || !t.imageUrl.trim());
          if (hasEmptyTab) {
            changed = true;
            return {
              ...b,
              tabs: b.tabs.map((t) =>
                !t.imageUrl || !t.imageUrl.trim() ? { ...t, imageUrl: fallbackUrl } : t
              ),
            };
          }
        }
        return b;
      });
      if (!changed) return p;
      updatedCount += 1;
      return {
        ...p,
        featuredImage: nextFeatured,
        blocks: nextBlocks,
      };
    });

    if (updatedCount === 0) {
      flashStatus('Alle Seiten haben bereits ein Bild zugewiesen.');
      return;
    }

    onReplaceDb(
      { ...db, pages: nextPages },
      `${updatedCount} Artikel ohne Bild automatisch mit Temp-Artworks versehen.`
    );
  };

  const handleCopyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(url);
      setTimeout(() => setCopiedUrl(null), 1500);
    } catch {
      flashStatus('Kopieren fehlgeschlagen.');
    }
  };

  // Categories helpers
  const handleAddCategoryRow = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newCatName.trim();
    const slug = slugifyTitle(clean);
    if (!clean || !slug) return;
    if (catDrafts.some((c) => c.slug === slug || c.name.toLowerCase() === clean.toLowerCase())) {
      flashStatus('Diese Kategorie existiert bereits.');
      return;
    }
    const nextCategory: WikiCategory = {
      slug,
      name: clean,
      description: newCatDesc.trim() || `Kanonische Einträge in der Kategorie ${clean}.`,
      updatedAt: new Date().toISOString(),
    };
    const nextCats = [...catDrafts, nextCategory];
    setCatDrafts(nextCats);
    setNewCatName('');
    setNewCatDesc('');

    // Immediately persist newly added category so it is never lost on reload or concurrent edits
    setIsSavingConfig(true);
    try {
      const saved = onSaveCategories ? await onSaveCategories(nextCats, []) : true;
      if (saved === false) {
        flashStatus('Warnung: Kategorie lokal vorgemerkt, aber Server-Speicherung fehlgeschlagen.');
        return;
      }
      setCatDirty(false);
      flashStatus(`Kategorie „${clean}“ hinzugefügt & auf dem Server gespeichert.`);
    } finally {
      setIsSavingConfig(false);
    }
  };

  const moveCategoryRow = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= catDrafts.length) return;
    const copy = [...catDrafts];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    setCatDrafts(copy);
  };

  const handleSaveAllCategories = async () => {
    const renamedPairs: { oldName: string; newName: string }[] = [];
    const draftWithPending = [...catDrafts];
    const pendingName = newCatName.trim();
    const pendingSlug = slugifyTitle(pendingName);
    if (
      pendingName &&
      pendingSlug &&
      !draftWithPending.some(
        (c) => c.slug === pendingSlug || c.name.toLowerCase() === pendingName.toLowerCase()
      )
    ) {
      draftWithPending.push({
        slug: pendingSlug,
        name: pendingName,
        description: newCatDesc.trim() || `Kanonische Einträge in der Kategorie ${pendingName}.`,
        updatedAt: new Date().toISOString(),
      });
      setCatDrafts(draftWithPending);
      setNewCatName('');
      setNewCatDesc('');
    }

    const cleaned = draftWithPending.map((c) => {
      const origName = catRenameMap[c.slug];
      if (origName && origName !== c.name) {
        renamedPairs.push({ oldName: origName, newName: c.name.trim() || origName });
      }
      return {
        ...c,
        name: c.name.trim() || origName || c.slug,
        updatedAt: new Date().toISOString(),
      };
    });

    setIsSavingConfig(true);
    try {
      const saved = onSaveCategories ? await onSaveCategories(cleaned, renamedPairs) : true;
      if (saved === false) {
        flashStatus('Fehler: Wiki-Kategorien konnten nicht auf dem Server gespeichert werden.');
        return;
      }
      setCatRenameMap({});
      setCatDirty(false);
      flashStatus('Wiki-Kategorien gespeichert.');
    } finally {
      setIsSavingConfig(false);
    }
  };

  // Header nav helpers
  const moveHeaderItem = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= siteDraft.headerNav.length) return;
    setSiteDraft((prev) => {
      const copy = [...prev.headerNav];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return { ...prev, headerNav: copy };
    });
  };

  const updateHeaderMenu = (
    id: string,
    updater: (menu: HeaderNavDropdown) => HeaderNavDropdown
  ) => {
    setSiteDraft((prev) => ({
      ...prev,
      headerNav: prev.headerNav.map((m) => (m.id === id ? updater(m) : m)),
    }));
  };

  const addHeaderMenu = () => {
    setSiteDraft((prev) => ({
      ...prev,
      headerNav: [
        ...prev.headerNav,
        {
          id: uid('nav'),
          label: 'Neues Menü',
          icon: 'compass',
          source: 'custom',
          customItems: [
            {
              id: uid('link'),
              label: 'Alle Artikel',
              targetType: 'view',
              targetValue: 'articles',
            },
          ],
        },
      ],
    }));
  };

  // Crystal helpers
  const moveCrystal = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= siteDraft.crystals.length) return;
    setSiteDraft((prev) => {
      const copy = [...prev.crystals];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return { ...prev, crystals: copy };
    });
  };

  const updateCrystal = (
    id: string,
    updater: (c: CrystalPortalNode) => CrystalPortalNode
  ) => {
    setSiteDraft((prev) => ({
      ...prev,
      crystals: prev.crystals.map((c) => (c.id === id ? updater(c) : c)),
    }));
  };

  const addCrystal = () => {
    setSiteDraft((prev) => ({
      ...prev,
      crystals: [
        ...prev.crystals,
        {
          id: uid('crystal'),
          title: 'Neuer Kristall',
          subtitle: 'Kurzbeschreibung oder Pfad ins Universum',
          badge: 'Neu',
          tone: 'emerald',
          icon: 'sparkles',
          targetType: 'view',
          targetValue: 'articles',
        },
      ],
    }));
  };

  // 3D Ring Gallery helpers
  const moveRingWork = (idx: number, delta: -1 | 1) => {
    const list = siteDraft.ringWorks || [];
    const target = idx + delta;
    if (target < 0 || target >= list.length) return;
    setSiteDraft((prev) => {
      const copy = [...(prev.ringWorks || [])];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return { ...prev, ringWorks: copy };
    });
  };

  const updateRingWork = (
    id: string,
    updater: (w: SiteRingWorkItem) => SiteRingWorkItem
  ) => {
    setSiteDraft((prev) => ({
      ...prev,
      ringWorks: (prev.ringWorks || []).map((w) => (w.id === id ? updater(w) : w)),
    }));
  };

  const addRingWork = () => {
    const firstPage = db.pages[0];
    setSiteDraft((prev) => ({
      ...prev,
      ringWorks: [
        ...(prev.ringWorks || []),
        {
          id: uid('ring'),
          title: 'Neues Werk',
          subtitle: 'Kurzbeschreibung des Projekts...',
          category: 'Projekt',
          badge: 'WERK',
          image: firstPage?.featuredImage || '/temp/temp-der-flexer.svg',
          slug: firstPage?.slug || 'der-flexer',
        },
      ],
    }));
  };

  const handleSaveHeaderNavClick = async () => {
    setIsSavingConfig(true);
    try {
      const saved = onSaveHeaderNav
        ? await onSaveHeaderNav(siteDraft.headerNav)
        : await onUpdateSiteConfig(siteDraft);
      if (saved === false) {
        flashStatus('Fehler: Header-Navigation konnte nicht auf dem Server gespeichert werden.');
        return;
      }
      setHeaderNavDirty(false);
      flashStatus('Header-Navigation gespeichert.');
    } finally {
      setIsSavingConfig(false);
    }
  };

  const handleSaveSiteConfig = async () => {
    setIsSavingConfig(true);
    try {
      const saved = onSaveFrontpageConfig
        ? await onSaveFrontpageConfig(siteDraft)
        : await onUpdateSiteConfig(siteDraft);
      if (saved === false) {
        flashStatus('Fehler: Konfiguration konnte nicht auf dem Server gespeichert werden.');
        return;
      }
      setFrontpageDirty(false);
      flashStatus('Startseite, Kristalle & Layout gespeichert.');
    } finally {
      setIsSavingConfig(false);
    }
  };

  // PageType helpers
  const getPageTypesList = (cfg: SiteConfig): PageTypeDefinition[] =>
    cfg.pageTypes && cfg.pageTypes.length > 0 ? cfg.pageTypes : DEFAULT_PAGE_TYPES;

  const currentPageTypes = getPageTypesList(siteDraft);

  const hasUnsavedPageTypes = useMemo(() => {
    if (newTypeLabel.trim().length > 0) return true;
    const savedList = resolvePageTypes(db.siteConfig);
    return JSON.stringify(currentPageTypes) !== JSON.stringify(savedList);
  }, [currentPageTypes, db.siteConfig, newTypeLabel]);

  const buildNextPageTypeItem = (
    existing: PageTypeDefinition[],
    labelRaw: string,
    pluralRaw: string,
    colorRaw: string
  ): PageTypeDefinition => {
    const label = labelRaw.trim();
    const baseId = slugifyTitle(label) || `typ-${Date.now().toString(36)}`;
    let uniqueId = baseId;
    let suffix = 2;
    while (existing.some((t) => t.id === uniqueId)) {
      uniqueId = `${baseId}-${suffix}`;
      suffix += 1;
    }
    return {
      id: uniqueId,
      label,
      pluralLabel: pluralRaw.trim() || label,
      color: colorRaw || '#5CD62E',
    };
  };

  const movePageType = (idx: number, delta: -1 | 1) => {
    setSiteDraft((prev) => {
      const copy = [...getPageTypesList(prev)];
      const target = idx + delta;
      if (target < 0 || target >= copy.length) return prev;
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return { ...prev, pageTypes: copy };
    });
  };

  const handleAddPageType = async (e: React.FormEvent) => {
    e.preventDefault();
    const label = newTypeLabel.trim();
    if (!label) return;
    const nextItem = buildNextPageTypeItem(currentPageTypes, label, newTypePlural, newTypeColor);
    const nextTypes = [...currentPageTypes, nextItem];
    setPageTypesDirty(true);
    setPageTypesState(nextTypes);
    setNewTypeLabel('');
    setNewTypePlural('');

    // Immediately persist newly added article type to server
    setIsSavingConfig(true);
    try {
      const saved = onSavePageTypes
        ? await onSavePageTypes(nextTypes)
        : await onUpdateSiteConfig({ ...siteDraft, pageTypes: nextTypes });
      if (saved === false) {
        flashStatus('Warnung: Typ lokal vorgemerkt, aber Server-Speicherung fehlgeschlagen.');
        return;
      }
      setPageTypesDirty(false);
      flashStatus(`Artikel-Typ „${label}“ hinzugefügt & auf dem Server gespeichert.`);
    } finally {
      setIsSavingConfig(false);
    }
  };

  const handleSavePageTypes = async () => {
    let nextPageTypes: PageTypeDefinition[] = currentPageTypes.map((pt) => ({
      ...pt,
      label: pt.label.trim() || pt.id,
      pluralLabel: (pt.pluralLabel || '').trim() || pt.label.trim() || pt.id,
    }));

    const pendingLabel = newTypeLabel.trim();
    if (pendingLabel) {
      const nextItem = buildNextPageTypeItem(
        nextPageTypes,
        pendingLabel,
        newTypePlural,
        newTypeColor
      );
      nextPageTypes = [...nextPageTypes, nextItem];
      setNewTypeLabel('');
      setNewTypePlural('');
    }

    setPageTypesDirty(true);
    setPageTypesState(nextPageTypes);

    setIsSavingConfig(true);
    try {
      const saved = onSavePageTypes
        ? await onSavePageTypes(nextPageTypes)
        : await onUpdateSiteConfig({ ...siteDraft, pageTypes: nextPageTypes });
      if (saved === false) {
        flashStatus('Fehler: Artikel-Typen konnten nicht auf dem Server gespeichert werden.');
        return;
      }
      setPageTypesDirty(false);
      flashStatus('Artikel-Typen gespeichert.');
    } finally {
      setIsSavingConfig(false);
    }
  };

  const linkAssetsCount = assets.filter(
    (a) => a.sourceType === 'link' || a.url.startsWith('http://') || a.url.startsWith('https://')
  ).length;
  const uploadAssetsCount = assets.filter(
    (a) =>
      !a.isPlaceholder &&
      a.sourceType !== 'link' &&
      !a.url.startsWith('http://') &&
      !a.url.startsWith('https://')
  ).length;
  const tempAssetsCount = assets.filter((a) => a.isPlaceholder || a.sourceType === 'temp').length;

  return (
    <div className="space-y-6 pb-16">
      <input
        ref={replaceAssetFileRef}
        type="file"
        accept="image/*,video/*,audio/*"
        onChange={handleReplaceAssetFilePicked}
        className="hidden"
      />

      {/* Top Bar */}
      <div className="aap-top-accent aap-shadow-panel flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#131110]/95 p-6">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="block text-[11px] font-semibold tracking-[0.24em] uppercase text-[#5CD62E]">
              Admin-Kommandozentrale · {user?.username}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#5CD62E]/35 bg-[#5CD62E]/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold tracking-wide text-[#5CD62E] shadow-[0_0_12px_rgba(92,214,46,0.18)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#5CD62E] animate-pulse" />
              <span>{DEFAULT_APP_VERSION}</span>
            </span>
          </div>
          <h1 className="mt-1 font-display text-3xl font-semibold text-[#F2EDE8] sm:text-4xl">
            Lager, Kategorien, Seiten &amp; Startseite
          </h1>
          {activeCommandAdmins && activeCommandAdmins.filter((a) => !a.isOwnSession).length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-amber-200">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 font-semibold">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
                <span>
                  Ebenfalls in der Kommandozentrale:{' '}
                  {activeCommandAdmins
                    .filter((a) => !a.isOwnSession)
                    .map((a) => `${a.editorDisplayName} (${a.tab})`)
                    .join(', ')}
                </span>
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onRefreshFromServer && (
            <button
              type="button"
              onClick={() => {
                setCatDirty(false);
                setPageTypesDirty(false);
                setHeaderNavDirty(false);
                setFrontpageDirty(false);
                onRefreshFromServer();
                flashStatus('Aktueller Server-Stand geladen.');
              }}
              className="aap-shadow-control inline-flex items-center gap-1.5 rounded-full bg-[#0A0908] px-3.5 py-2 text-xs font-medium text-[#F2EDE8]/85 hover:border-[#4AB91E] hover:text-[#5CD62E] cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Sync</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenLoginModal}
            className="aap-shadow-control inline-flex items-center gap-1.5 rounded-full bg-[#0A0908] px-4 py-2 text-xs font-medium text-[#F2EDE8]/85 hover:border-[#4AB91E] hover:text-[#5CD62E] cursor-pointer"
          >
            <span>Accounts &amp; Passwörter</span>
          </button>

          <button
            type="button"
            onClick={() => onCreatePage()}
            className="aap-gradient-bg aap-shadow-control inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Neue Seite</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {(statusMessage || uploadProgressText) && (
        <div className="flex items-center justify-between rounded-xl border border-[#4AB91E]/50 bg-[#4AB91E]/15 px-4 py-3 text-xs font-semibold text-[#5CD62E]">
          <span>{uploadProgressText || statusMessage}</span>
          {!uploadProgressText && (
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              className="text-white/70 hover:text-white cursor-pointer"
            >
              OK
            </button>
          )}
        </div>
      )}

      {/* Workspace Tabs */}
      <div className="aap-shadow-inset flex flex-wrap items-center gap-2 rounded-2xl bg-[#131110]/90 p-2">
        <button
          type="button"
          onClick={() => setActiveTab('storage')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'storage'
              ? 'aap-gradient-bg text-white'
              : 'text-[#F2EDE8]/70 hover:bg-white/[0.04] hover:text-[#F2EDE8]'
          }`}
        >
          <HardDrive className="h-3.5 w-3.5" />
          <span>Lager &amp; Bilder ({assets.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('pages')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'pages'
              ? 'aap-gradient-bg text-white'
              : 'text-[#F2EDE8]/70 hover:bg-white/[0.04] hover:text-[#F2EDE8]'
          }`}
        >
          <FileText className="h-3.5 w-3.5" />
          <span>Seiten-Manager ({db.pages.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('categories')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'categories'
              ? 'aap-gradient-bg text-white'
              : 'text-[#F2EDE8]/70 hover:bg-white/[0.04] hover:text-[#F2EDE8]'
          }`}
        >
          <FolderTree className="h-3.5 w-3.5" />
          <span>Kategorien ({catDrafts.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('header')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'header'
              ? 'aap-gradient-bg text-white'
              : 'text-[#F2EDE8]/70 hover:bg-white/[0.04] hover:text-[#F2EDE8]'
          }`}
        >
          <Menu className="h-3.5 w-3.5" />
          <span>Header-Menüs ({siteDraft.headerNav.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('frontpage')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'frontpage'
              ? 'aap-gradient-bg text-white'
              : 'text-[#F2EDE8]/70 hover:bg-white/[0.04] hover:text-[#F2EDE8]'
          }`}
        >
          <Gem className="h-3.5 w-3.5" />
          <span>Startseite &amp; Kristalle ({siteDraft.crystals.length})</span>
        </button>
      </div>

      {/* TAB 1: PHYSICAL STORAGE, BATCH UPLOAD, LINK ASSETS & TEMP IMAGES */}
      {activeTab === 'storage' && (
        <div className="space-y-6">
          {/* Storage Info Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="aap-shadow-panel rounded-2xl bg-[#131110]/95 p-5">
              <div className="flex items-center justify-between text-xs text-[#F2EDE8]/55">
                <span>Speichermodus</span>
                <Database className="h-4 w-4 text-[#4AB91E]" />
              </div>
              <p className="mt-2 font-display text-xl font-semibold text-[#F2EDE8]">
                {serverStorageConnected ? 'Physisch (PC / Server)' : 'Browser-Lokal'}
              </p>
              <p className="mt-1 font-mono text-[11px] text-[#5CD62E]">
                {serverStats?.dataDirLabel || 'data/wiki-db.json'}
              </p>
            </div>

            <div className="aap-shadow-panel rounded-2xl bg-[#131110]/95 p-5">
              <div className="flex items-center justify-between text-xs text-[#F2EDE8]/55">
                <span>Seiten &amp; Bildabdeckung</span>
                <Sparkles className="h-4 w-4 text-[#F0715E]" />
              </div>
              <p className="mt-2 font-display text-xl font-semibold text-[#F2EDE8] tabular-nums">
                {db.pages.length} Seiten
              </p>
              <div className="mt-2">
                {pagesMissingImagesCount > 0 ? (
                  <button
                    type="button"
                    onClick={handleAutoAssignTempImages}
                    className="rounded-lg border border-[#4AB91E]/45 bg-[#4AB91E]/15 px-2.5 py-1 text-[11px] font-semibold text-[#5CD62E] hover:bg-[#4AB91E]/25 cursor-pointer"
                  >
                    {pagesMissingImagesCount} ohne Bild mit Temp füllen
                  </button>
                ) : (
                  <span className="text-[11px] text-[#5CD62E]">Alle Seiten bebildert</span>
                )}
              </div>
            </div>

            <div className="aap-shadow-panel rounded-2xl bg-[#131110]/95 p-5">
              <div className="flex items-center justify-between text-xs text-[#F2EDE8]/55">
                <span>Uploads &amp; Links</span>
                <FolderOpen className="h-4 w-4 text-[#4AB91E]" />
              </div>
              <p className="mt-2 font-display text-xl font-semibold text-[#F2EDE8] tabular-nums">
                {uploadAssetsCount} WebP · {linkAssetsCount} Links
              </p>
              <p className="mt-1 font-mono text-[11px] text-[#F2EDE8]/55">
                {serverStats?.uploadsDirLabel || 'data/uploads/'} ·{' '}
                {formatBytes(serverStats?.physicalMediaBytes || 0)}
              </p>
            </div>

            <div className="aap-shadow-panel rounded-2xl bg-[#131110]/95 p-5">
              <div className="flex items-center justify-between text-xs text-[#F2EDE8]/55">
                <span>Voll-Backup (DB, Bilder, Passwörter)</span>
                <Download className="h-4 w-4 text-[#F2EDE8]/65" />
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    setUploadProgressText('Erstelle Voll-Backup...');
                    await onExportArchive();
                    setUploadProgressText(null);
                    flashStatus('Backup exportiert (DB, Bilder & Admin-Passwörter).');
                  }}
                  className="aap-shadow-control inline-flex items-center gap-1 rounded-lg bg-[#0A0908] px-2.5 py-1.5 text-[11px] font-medium text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
                >
                  <Download className="h-3 w-3" /> Export
                </button>
                <input
                  ref={jsonImportRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = async () => {
                      if (typeof reader.result === 'string') {
                        setUploadProgressText('Importiere Backup & Mediendateien...');
                        const result = await onImportArchive(reader.result);
                        setUploadProgressText(null);
                        const ok = typeof result === 'boolean' ? result : result.ok;
                        const msg =
                          typeof result === 'object' && result.message
                            ? result.message
                            : ok
                            ? 'Backup importiert und gespeichert.'
                            : 'Ungültige JSON-Datei.';
                        if (ok) {
                          await refreshMedia();
                        }
                        flashStatus(msg);
                      }
                    };
                    reader.readAsText(file);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => jsonImportRef.current?.click()}
                  className="aap-shadow-control inline-flex items-center gap-1 rounded-lg bg-[#0A0908] px-2.5 py-1.5 text-[11px] font-medium text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
                >
                  <Upload className="h-3 w-3" /> Import
                </button>
                {confirmResetDb ? (
                  <button
                    type="button"
                    onClick={() => {
                      onResetArchive();
                      setConfirmResetDb(false);
                      flashStatus('Kanon auf Standardwerte zurückgesetzt.');
                    }}
                    className="rounded-lg bg-[#C4170A] px-2.5 py-1.5 text-[11px] font-semibold text-white cursor-pointer"
                  >
                    Bestätigen
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmResetDb(true)}
                    className="aap-shadow-control inline-flex items-center gap-1 rounded-lg bg-[#0A0908] px-2.5 py-1.5 text-[11px] text-[#F0715E] hover:border-[#C4170A] cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" /> Reset
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Batch Upload + External Link Registration */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Batch Multi-File WebP Upload */}
            <form
              onSubmit={handleBatchUploadSubmit}
              className="aap-shadow-panel rounded-2xl bg-[#131110]/95 p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-[#F2EDE8]">
                    Batch-Upload (Auto-WebP)
                  </h2>
                  <p className="text-xs text-[#F2EDE8]/60 mt-0.5">
                    Einzelne oder mehrere Bilder auf einmal wählen. Alles wird automatisch in WebP konvertiert.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={refreshMedia}
                  className="aap-shadow-control inline-flex items-center gap-1.5 rounded-lg bg-[#0A0908] px-3 py-1.5 text-xs text-[#F2EDE8]/75 hover:text-white cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#F2EDE8]/55">
                    Titel (bei Einzelbild)
                  </label>
                  <input
                    type="text"
                    value={uploadTitle}
                    onChange={(e) => setUploadTitle(e.target.value)}
                    placeholder="z. B. Dimitri Portrait"
                    className="aap-shadow-inset w-full rounded-xl bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8] focus:border-[#4AB91E] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#F2EDE8]/55">
                    Bereich
                  </label>
                  <select
                    value={uploadCategory}
                    onChange={(e) => setUploadCategory(e.target.value as MediaAssetCategory)}
                    className="aap-shadow-inset w-full rounded-xl bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8] focus:border-[#4AB91E] focus:outline-none"
                  >
                    <option value="character">Charaktere</option>
                    <option value="work">Werke</option>
                    <option value="location">Schauplätze</option>
                    <option value="map">Karten</option>
                    <option value="system">Systeme</option>
                    <option value="misc">Banner / Sonstiges</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#F2EDE8]/55">
                  Bildunterschrift (optional)
                </label>
                <input
                  type="text"
                  value={uploadCaption}
                  onChange={(e) => setUploadCaption(e.target.value)}
                  placeholder="Kurze Notiz..."
                  className="aap-shadow-inset w-full rounded-xl bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8] focus:border-[#4AB91E] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <input
                  ref={imageFileInputRef}
                  type="file"
                  accept="image/*,video/*,audio/*"
                  multiple
                  onChange={handleSelectBatchFiles}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => imageFileInputRef.current?.click()}
                  className="flex-1 rounded-xl border border-dashed border-[#4AB91E]/50 bg-[#0A0908] px-3 py-2 text-xs font-medium text-[#5CD62E] hover:bg-[#4AB91E]/10 truncate cursor-pointer"
                >
                  {pendingFiles.length > 0
                    ? `${pendingFiles.length} Datei(en) ausgewählt`
                    : 'Dateien wählen (Bilder, Videos, Audio)...'}
                </button>
                <button
                  type="submit"
                  disabled={isUploading || pendingFiles.length === 0}
                  className="aap-gradient-bg aap-shadow-control inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>{isUploading ? 'Lädt hoch...' : 'Medien hochladen'}</span>
                </button>
              </div>
            </form>

            {/* Register External Link Asset */}
            <form
              onSubmit={handleRegisterExternalLink}
              className="aap-shadow-panel rounded-2xl bg-[#131110]/95 p-6 space-y-4"
            >
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#F2EDE8]">
                  Verlinktes Bild (URL) hinterlegen
                </h2>
                <p className="text-xs text-[#F2EDE8]/60 mt-0.5">
                  Externe Bild-URLs werden zentral in der Abteilung „Verlinkte Bilder“ auf dem Server gelistet.
                </p>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#F2EDE8]/55">
                  Bild-URL (https://...)
                </label>
                <input
                  type="url"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://beispiel.at/bild.webp"
                  className="aap-shadow-inset w-full rounded-xl bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8] focus:border-[#4AB91E] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#F2EDE8]/55">
                    Bezeichnung
                  </label>
                  <input
                    type="text"
                    value={linkTitle}
                    onChange={(e) => setLinkTitle(e.target.value)}
                    placeholder="z. B. Lu Yeet Film-Still"
                    className="aap-shadow-inset w-full rounded-xl bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8] focus:border-[#4AB91E] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#F2EDE8]/55">
                    Bereich
                  </label>
                  <select
                    value={linkCategory}
                    onChange={(e) => setLinkCategory(e.target.value as MediaAssetCategory)}
                    className="aap-shadow-inset w-full rounded-xl bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8] focus:border-[#4AB91E] focus:outline-none"
                  >
                    <option value="character">Charaktere</option>
                    <option value="work">Werke</option>
                    <option value="location">Schauplätze</option>
                    <option value="map">Karten</option>
                    <option value="system">Systeme</option>
                    <option value="misc">Banner / Sonstiges</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={isSavingLink || !linkUrl.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#4AB91E]/50 bg-[#4AB91E]/20 px-4 py-2 text-xs font-semibold text-[#5CD62E] hover:bg-[#4AB91E]/30 disabled:opacity-40 cursor-pointer"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  <span>{isSavingLink ? 'Speichert...' : 'Bild-Link speichern'}</span>
                </button>
              </div>
            </form>
          </div>

          {/* Asset Inventory Grid */}
          <div className="aap-shadow-panel rounded-2xl bg-[#131110]/95 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="aap-shadow-inset flex items-center gap-1 rounded-xl bg-[#0A0908] p-1">
                  {(['all', 'image', 'video', 'audio'] as const).map((mKey) => (
                    <button
                      key={mKey}
                      type="button"
                      onClick={() => setMediaTypeFilter(mKey)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap cursor-pointer ${
                        mediaTypeFilter === mKey
                          ? 'aap-gradient-bg text-white'
                          : 'text-[#F2EDE8]/65 hover:text-[#F2EDE8]'
                      }`}
                    >
                      {mKey === 'all'
                        ? 'Alle Medien'
                        : mKey === 'image'
                        ? 'Bilder'
                        : mKey === 'video'
                        ? 'Videos'
                        : 'Audio'}
                    </button>
                  ))}
                </div>

                <div className="aap-shadow-inset hidden sm:flex items-center gap-1 rounded-xl bg-[#0A0908] p-1">
                  {(
                    [
                      ['all', `Alle (${assets.length})`],
                      ['physical', `Uploads (${uploadAssetsCount})`],
                      ['links', `Links (${linkAssetsCount})`],
                      ['temp', `Temp (${tempAssetsCount})`],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setMediaFilter(key)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium cursor-pointer ${
                        mediaFilter === key
                          ? 'aap-gradient-bg text-white'
                          : 'text-[#F2EDE8]/65 hover:text-[#F2EDE8]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#F2EDE8]/45" />
                <input
                  type="search"
                  value={mediaSearch}
                  onChange={(e) => setMediaSearch(e.target.value)}
                  placeholder="Dateiname oder Titel suchen..."
                  className="aap-shadow-inset w-full rounded-full bg-[#0A0908] py-1.5 pr-4 pl-8 text-xs text-[#F2EDE8] focus:border-[#4AB91E] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredAssets.map((asset) => {
                const usedIn = mediaUsageMap.get(asset.url) || [];
                const isLink =
                  asset.sourceType === 'link' ||
                  asset.url.startsWith('http://') ||
                  asset.url.startsWith('https://');
                const isTemp = asset.isPlaceholder || asset.sourceType === 'temp';

                const itemMediaType = asset.mediaType || detectMediaType(asset.filename || asset.url);

                return (
                  <div
                    key={asset.id}
                    className="aap-shadow-panel flex gap-3.5 rounded-xl bg-[#0A0908]/90 p-3"
                  >
                    <div className="aap-shadow-inset h-24 w-20 shrink-0 overflow-hidden rounded-lg bg-[#131110]">
                      {itemMediaType === 'video' ? (
                        <div className="relative h-full w-full bg-black">
                          <video
                            src={withBasePath(asset.url)}
                            preload="metadata"
                            muted
                            className="h-full w-full object-cover"
                          />
                          <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                            <VideoIcon className="h-4 w-4 text-[#5CD62E]" />
                          </div>
                        </div>
                      ) : itemMediaType === 'audio' ? (
                        <div className="flex h-full w-full flex-col items-center justify-center bg-[#1a1715] text-[#5CD62E]">
                          <Music className="h-5 w-5" />
                          <span className="mt-1 font-mono text-[9px] uppercase">Audio</span>
                        </div>
                      ) : (
                        <img
                          src={withBasePath(asset.url)}
                          alt={asset.title}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <p className="truncate text-xs font-semibold text-[#F2EDE8]">
                            {asset.title}
                          </p>
                          <span
                            className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                              isTemp
                                ? 'bg-[#C4170A]/20 text-[#F0715E]'
                                : isLink
                                  ? 'bg-sky-900/40 text-sky-300'
                                  : 'bg-[#4AB91E]/20 text-[#5CD62E]'
                            }`}
                          >
                            {isTemp ? 'TEMP' : isLink ? 'LINK' : 'WEBP'}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate font-mono text-[10px] text-[#F2EDE8]/45">
                          {isLink ? asset.url : asset.filename}
                          {asset.fileSizeBytes ? ` · ${formatBytes(asset.fileSizeBytes)}` : ''}
                        </p>
                        <p className="mt-1 truncate text-[11px] text-[#F2EDE8]/60">
                          {usedIn.length > 0
                            ? `Verwendet in: ${usedIn.join(', ')}`
                            : 'Noch nicht verknüpft'}
                        </p>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopyUrl(asset.url)}
                          className="aap-shadow-control inline-flex items-center gap-1 rounded-md bg-[#131110] px-2 py-1 text-[10px] text-[#F2EDE8]/80 hover:border-[#4AB91E] cursor-pointer"
                        >
                          {copiedUrl === asset.url ? (
                            <Check className="h-3 w-3 text-[#5CD62E]" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          <span>{copiedUrl === asset.url ? 'Kopiert' : 'Pfad'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setReplacingAsset(asset);
                            replaceAssetFileRef.current?.click();
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-[#4AB91E]/40 bg-[#4AB91E]/15 px-2 py-1 text-[10px] font-semibold text-[#5CD62E] hover:bg-[#4AB91E]/25 cursor-pointer"
                        >
                          <Upload className="h-3 w-3" />
                          <span>{isTemp ? 'Temp ersetzen' : 'Ersetzen'}</span>
                        </button>

                        {!isTemp && (
                          confirmDeleteAsset === asset.id ? (
                            <button
                              type="button"
                              onClick={async () => {
                                await removeMediaAsset(asset.id, token, isLoggedIn);
                                await refreshMedia();
                                setConfirmDeleteAsset(null);
                                flashStatus(`Eintrag ${asset.filename} gelöscht.`);
                              }}
                              className="rounded-md bg-[#C4170A] px-2 py-1 text-[10px] font-semibold text-white cursor-pointer"
                            >
                              Löschen bestätigen
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteAsset(asset.id)}
                              aria-label="Löschen"
                              className="aap-shadow-control rounded-md bg-[#131110] p-1 text-[#F0715E] hover:border-[#C4170A] cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PAGES MANAGER */}
      {activeTab === 'pages' && (
        <div className="aap-shadow-panel rounded-2xl bg-[#131110]/95 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="aap-shadow-inset flex items-center gap-1 rounded-xl bg-[#0A0908] p-1">
              {(
                [
                  ['all', 'Alle'],
                  ['published', 'Live'],
                  ['draft', 'Entwürfe'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPageStatusFilter(key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                    pageStatusFilter === key
                      ? 'aap-gradient-bg text-white'
                      : 'text-[#F2EDE8]/65 hover:text-[#F2EDE8]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Sortierung"
                className="aap-shadow-inset flex items-center gap-1 rounded-xl bg-[#0A0908] p-1"
              >
                {(
                  [
                    ['alpha', 'A–Z'],
                    ['newest', 'Neueste'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPageSort(key)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium cursor-pointer ${
                      pageSort === key
                        ? 'aap-gradient-bg text-white'
                        : 'text-[#F2EDE8]/65 hover:text-[#F2EDE8]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="relative w-64">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#F2EDE8]/45" />
                <input
                  type="search"
                  value={pageSearch}
                  onChange={(e) => setPageSearch(e.target.value)}
                  placeholder="Seite oder Slug suchen..."
                  className="aap-shadow-inset w-full rounded-full bg-[#0A0908] py-1.5 pr-4 pl-8 text-xs text-[#F2EDE8] focus:border-[#4AB91E] focus:outline-none"
                />
              </div>

              <button
                type="button"
                onClick={() => onCreatePage()}
                className="aap-gradient-bg aap-shadow-control inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Neue Seite</span>
              </button>
            </div>
          </div>

          <div className="aap-shadow-inset divide-y divide-black/80 rounded-xl bg-[#0A0908]">
            {filteredPages.map((p) => {
              const lockInfo = activePageLocks?.find(
                (l) => !l.isOwnSession && (l.pageId === p.id || l.slug === p.slug)
              );
              return (
              <div
                key={p.slug}
                className="flex flex-wrap items-center justify-between gap-4 p-4 hover:bg-white/[0.02]"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-lg font-semibold text-[#F2EDE8]">
                      {p.title}
                    </span>
                    <span className="text-[11px] text-[#F2EDE8]/50">
                      {getPageTypeLabel(p.pageType, resolvePageTypes(db.siteConfig))}
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                        p.status === 'published'
                          ? 'bg-[#4AB91E]/20 text-[#5CD62E]'
                          : 'bg-[#C4170A]/20 text-[#F0715E]'
                      }`}
                    >
                      {p.status === 'published' ? 'Live' : 'Entwurf'}
                    </span>
                    {lockInfo && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
                        In Bearbeitung · {lockInfo.editorDisplayName}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#F2EDE8]/50 truncate">
                    /{p.slug} · {p.blocks.length} Blöcke · {p.categories.join(', ') || 'Ohne Kategorie'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onOpenPage(p.slug)}
                    className="aap-shadow-control inline-flex items-center gap-1 rounded-lg bg-[#131110] px-2.5 py-1.5 text-[11px] text-[#F2EDE8]/85 hover:border-[#4AB91E] cursor-pointer"
                  >
                    <Eye className="h-3 w-3" /> Ansehen
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenEditor(p)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#4AB91E]/40 bg-[#4AB91E]/15 px-2.5 py-1.5 text-[11px] font-semibold text-[#5CD62E] hover:bg-[#4AB91E]/25 cursor-pointer"
                  >
                    <Pencil className="h-3 w-3" /> Live-Editor
                  </button>

                  <button
                    type="button"
                    onClick={() => onTogglePageStatus(p.slug)}
                    className="aap-shadow-control rounded-lg bg-[#131110] px-2.5 py-1.5 text-[11px] text-[#F2EDE8]/80 hover:border-[#4AB91E] cursor-pointer"
                  >
                    {p.status === 'published' ? 'Auf Entwurf' : 'Veröffentlichen'}
                  </button>

                  <button
                    type="button"
                    onClick={() => onDuplicatePage(p)}
                    className="aap-shadow-control inline-flex items-center gap-1 rounded-lg bg-[#131110] px-2.5 py-1.5 text-[11px] text-[#F2EDE8]/80 hover:border-[#4AB91E] cursor-pointer"
                  >
                    <Copy className="h-3 w-3" /> Duplizieren
                  </button>

                  {confirmDeleteSlug === p.slug ? (
                    <button
                      type="button"
                      onClick={() => {
                        onDeletePage(p.slug);
                        setConfirmDeleteSlug(null);
                        flashStatus(`Seite „${p.title}“ gelöscht.`);
                      }}
                      className="rounded-lg bg-[#C4170A] px-2.5 py-1.5 text-[11px] font-semibold text-white cursor-pointer"
                    >
                      Wirklich löschen
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteSlug(p.slug)}
                      aria-label="Seite löschen"
                      className="aap-shadow-control rounded-lg bg-[#131110] p-1.5 text-[#F0715E] hover:border-[#C4170A] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: CATEGORIES & PAGE TYPES MANAGEMENT */}
      {activeTab === 'categories' && (
        <div className="space-y-6">
        <div className="aap-shadow-panel rounded-2xl bg-[#131110]/95 p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/80 pb-4">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#F2EDE8]">
                Wiki-Kategorien definieren
              </h2>
              <p className="text-xs text-[#F2EDE8]/60 mt-0.5">
                Die Kommandozentrale bestimmt, welche Kategorien es im Wiki gibt. Neue Kategorien werden sofort auf dem Server gespeichert.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {(catDirty || newCatName.trim().length > 0) && (
                <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1 text-[11px] font-semibold text-amber-300">
                  Ungespeichert
                </span>
              )}
              <button
                type="button"
                disabled={isSavingConfig}
                onClick={handleSaveAllCategories}
                className="aap-gradient-bg aap-shadow-control inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" /> {isSavingConfig ? 'Speichert…' : 'Kategorien speichern'}
              </button>
            </div>
          </div>

          <form
            onSubmit={handleAddCategoryRow}
            className="aap-shadow-inset grid grid-cols-1 gap-3 rounded-xl bg-[#0A0908] p-4 sm:grid-cols-[1fr_1.5fr_auto]"
          >
            <input
              type="text"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="Neuer Kategoriename (z. B. Organisationen)"
              className="aap-shadow-inset rounded-xl bg-[#131110] px-3 py-2 text-xs text-[#F2EDE8]"
            />
            <input
              type="text"
              value={newCatDesc}
              onChange={(e) => setNewCatDesc(e.target.value)}
              placeholder="Beschreibung für die Kategorie-Übersicht..."
              className="aap-shadow-inset rounded-xl bg-[#131110] px-3 py-2 text-xs text-[#F2EDE8]"
            />
            <button
              type="submit"
              disabled={!newCatName.trim()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#4AB91E]/50 bg-[#4AB91E]/15 px-4 py-2 text-xs font-semibold text-[#5CD62E] hover:bg-[#4AB91E]/25 disabled:opacity-40 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Hinzufügen
            </button>
          </form>

          <div className="space-y-3">
            {catDrafts.map((cat, idx) => {
              const articleCount = db.pages.filter((p) =>
                p.categories.some((c) => slugifyTitle(c) === slugifyTitle(cat.name))
              ).length;
              return (
                <div
                  key={cat.slug}
                  className="aap-shadow-panel flex flex-wrap items-center gap-3 rounded-xl bg-[#0A0908]/90 p-4"
                >
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveCategoryRow(idx, -1)}
                      className="aap-shadow-control rounded bg-[#131110] p-1 text-[#F2EDE8]/70 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === catDrafts.length - 1}
                      onClick={() => moveCategoryRow(idx, 1)}
                      className="aap-shadow-control rounded bg-[#131110] p-1 text-[#F2EDE8]/70 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                  </div>

                  <input
                    type="text"
                    value={cat.name}
                    onChange={(e) => {
                      const nextName = e.target.value;
                      setCatRenameMap((prev) => ({
                        ...prev,
                        [cat.slug]: prev[cat.slug] ?? cat.name,
                      }));
                      setCatDrafts((prev) =>
                        prev.map((item) =>
                          item.slug === cat.slug ? { ...item, name: nextName } : item
                        )
                      );
                    }}
                    className="aap-shadow-inset w-48 rounded-lg bg-[#131110] px-3 py-1.5 text-xs font-semibold text-[#F2EDE8]"
                  />

                  <input
                    type="text"
                    value={cat.description}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCatDrafts((prev) =>
                        prev.map((item) =>
                          item.slug === cat.slug ? { ...item, description: val } : item
                        )
                      );
                    }}
                    className="aap-shadow-inset min-w-[200px] flex-1 rounded-lg bg-[#131110] px-3 py-1.5 text-xs text-[#F2EDE8]/85"
                  />

                  <span className="text-[11px] font-medium text-[#5CD62E] tabular-nums">
                    {articleCount} Seiten
                  </span>

                  <button
                    type="button"
                    onClick={() =>
                      setCatDrafts((prev) => prev.filter((item) => item.slug !== cat.slug))
                    }
                    className="aap-shadow-control rounded-lg bg-[#131110] p-1.5 text-[#F0715E] hover:border-[#C4170A] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* ARTICLE TYPES (TYP & SICHERHEIT / GROUPING) */}
        <div className="aap-shadow-panel rounded-2xl bg-[#131110]/95 p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/80 pb-4">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#F2EDE8]">
                Artikel-Typen definieren (Typ &amp; Gruppierung)
              </h2>
              <p className="text-xs text-[#F2EDE8]/60 mt-0.5">
                Steuert die Auswahl bei „Typ &amp; Sichtbarkeit“ im Editor sowie die Filter-Gruppen in „Alle Wiki-Artikel“ und dem Lore-Graph.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {hasUnsavedPageTypes && (
                <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1 text-[11px] font-semibold text-amber-300">
                  Ungespeichert
                </span>
              )}
              <button
                type="button"
                onClick={() =>
                  setSiteDraft((prev) => ({
                    ...prev,
                    pageTypes: structuredClone(DEFAULT_PAGE_TYPES),
                  }))
                }
                className="aap-shadow-control inline-flex items-center gap-1 rounded-full bg-[#0A0908] px-3 py-1.5 text-xs font-medium text-[#F2EDE8]/80 hover:border-[#4AB91E] hover:text-[#5CD62E] cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" /> Standard-Typen
              </button>
              <button
                type="button"
                disabled={isSavingConfig}
                onClick={handleSavePageTypes}
                className="aap-gradient-bg aap-shadow-control inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" /> {isSavingConfig ? 'Speichert…' : 'Typen speichern'}
              </button>
            </div>
          </div>

          <form
            onSubmit={handleAddPageType}
            className="aap-shadow-inset grid grid-cols-1 gap-3 rounded-xl bg-[#0A0908] p-4 sm:grid-cols-[1fr_1fr_auto_auto]"
          >
            <input
              type="text"
              value={newTypeLabel}
              onChange={(e) => setNewTypeLabel(e.target.value)}
              placeholder="Neuer Typ (z. B. Fraktion, Artefakt)"
              className="aap-shadow-inset rounded-xl bg-[#131110] px-3 py-2 text-xs text-[#F2EDE8]"
            />
            <input
              type="text"
              value={newTypePlural}
              onChange={(e) => setNewTypePlural(e.target.value)}
              placeholder="Plural für Filter (z. B. Fraktionen)"
              className="aap-shadow-inset rounded-xl bg-[#131110] px-3 py-2 text-xs text-[#F2EDE8]"
            />
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={newTypeColor}
                onChange={(e) => setNewTypeColor(e.target.value)}
                title="Farbe für Lore-Graph"
                className="aap-shadow-control h-9 w-10 rounded-lg bg-[#131110] p-0.5 cursor-pointer"
              />
            </div>
            <button
              type="submit"
              disabled={!newTypeLabel.trim()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#4AB91E]/50 bg-[#4AB91E]/15 px-4 py-2 text-xs font-semibold text-[#5CD62E] hover:bg-[#4AB91E]/25 disabled:opacity-40 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Hinzufügen
            </button>
          </form>

          <div className="space-y-3">
            {currentPageTypes.map((pt, idx) => {
              const pageCount = db.pages.filter((p) => p.pageType === pt.id).length;
              return (
                <div
                  key={pt.id}
                  className="aap-shadow-panel flex flex-wrap items-center gap-3 rounded-xl bg-[#0A0908]/90 p-4"
                >
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => movePageType(idx, -1)}
                      className="aap-shadow-control rounded bg-[#131110] p-1 text-[#F2EDE8]/70 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === currentPageTypes.length - 1}
                      onClick={() => movePageType(idx, 1)}
                      className="aap-shadow-control rounded bg-[#131110] p-1 text-[#F2EDE8]/70 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                  </div>

                  <input
                    type="color"
                    value={pt.color || '#5CD62E'}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSiteDraft((prev) => ({
                        ...prev,
                        pageTypes: getPageTypesList(prev).map((item) =>
                          item.id === pt.id ? { ...item, color: val } : item
                        ),
                      }));
                    }}
                    title="Farbe"
                    className="aap-shadow-control h-8 w-8 shrink-0 rounded bg-[#131110] p-0.5 cursor-pointer"
                  />

                  <input
                    type="text"
                    value={pt.label}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSiteDraft((prev) => ({
                        ...prev,
                        pageTypes: getPageTypesList(prev).map((item) =>
                          item.id === pt.id ? { ...item, label: val } : item
                        ),
                      }));
                    }}
                    placeholder="Bezeichnung..."
                    className="aap-shadow-inset w-44 rounded-lg bg-[#131110] px-3 py-1.5 text-xs font-semibold text-[#F2EDE8]"
                  />

                  <input
                    type="text"
                    value={pt.pluralLabel || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSiteDraft((prev) => ({
                        ...prev,
                        pageTypes: getPageTypesList(prev).map((item) =>
                          item.id === pt.id ? { ...item, pluralLabel: val } : item
                        ),
                      }));
                    }}
                    placeholder="Plural / Filter-Name..."
                    className="aap-shadow-inset min-w-[160px] flex-1 rounded-lg bg-[#131110] px-3 py-1.5 text-xs text-[#F2EDE8]/85"
                  />

                  <code className="rounded bg-[#131110] px-2 py-1 text-[10px] text-[#F2EDE8]/45">
                    {pt.id}
                  </code>

                  <span className="text-[11px] font-medium text-[#5CD62E] tabular-nums">
                    {pageCount} Seiten
                  </span>

                  <button
                    type="button"
                    disabled={currentPageTypes.length <= 1}
                    onClick={() =>
                      setSiteDraft((prev) => {
                        const list = getPageTypesList(prev);
                        if (list.length <= 1) return prev;
                        return {
                          ...prev,
                          pageTypes: list.filter((item) => item.id !== pt.id),
                        };
                      })
                    }
                    title={
                      currentPageTypes.length <= 1
                        ? 'Mindestens ein Artikel-Typ muss erhalten bleiben'
                        : 'Typ entfernen'
                    }
                    className="aap-shadow-control rounded-lg bg-[#131110] p-1.5 text-[#F0715E] hover:border-[#C4170A] disabled:opacity-30 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
        </div>
      )}

      {/* TAB 4: HEADER NAVIGATION MANAGEMENT */}
      {activeTab === 'header' && (
        <div className="aap-shadow-panel rounded-2xl bg-[#131110]/95 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/80 pb-4">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#F2EDE8]">
                Header-Navigationsleiste bearbeiten
              </h2>
              <p className="text-xs text-[#F2EDE8]/60 mt-0.5">
                Bestimme Menüs, Reihenfolge, Icons und Ziel-Links in der dünnen Sub-Header-Leiste.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setSiteDraft((prev) => ({
                    ...prev,
                    headerNav: structuredClone(DEFAULT_SITE_CONFIG.headerNav),
                  }));
                }}
                className="aap-shadow-control inline-flex items-center gap-1 rounded-full bg-[#0A0908] px-3.5 py-1.5 text-xs text-[#F2EDE8]/80 hover:border-[#4AB91E] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Standard
              </button>
              <button
                type="button"
                onClick={addHeaderMenu}
                className="inline-flex items-center gap-1 rounded-full border border-[#4AB91E]/50 bg-[#4AB91E]/15 px-3.5 py-1.5 text-xs font-semibold text-[#5CD62E] hover:bg-[#4AB91E]/25 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Menü hinzufügen
              </button>
              <button
                type="button"
                disabled={isSavingConfig}
                onClick={handleSaveHeaderNavClick}
                className="aap-gradient-bg aap-shadow-control inline-flex items-center gap-1.5 rounded-full px-5 py-1.5 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" /> {isSavingConfig ? 'Speichert…' : 'Speichern'}
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {siteDraft.headerNav.map((menu, idx) => (
              <div
                key={menu.id}
                className="aap-shadow-panel rounded-xl bg-[#0A0908]/90 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveHeaderItem(idx, -1)}
                      className="aap-shadow-control rounded bg-[#131110] p-1 text-[#F2EDE8]/70 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === siteDraft.headerNav.length - 1}
                      onClick={() => moveHeaderItem(idx, 1)}
                      className="aap-shadow-control rounded bg-[#131110] p-1 text-[#F2EDE8]/70 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                  </div>

                  <input
                    type="text"
                    value={menu.label}
                    onChange={(e) =>
                      updateHeaderMenu(menu.id, (m) => ({ ...m, label: e.target.value }))
                    }
                    placeholder="Menüname..."
                    className="aap-shadow-inset min-w-[180px] flex-1 rounded-lg bg-[#131110] px-3 py-1.5 text-xs font-semibold text-[#F2EDE8]"
                  />

                  <select
                    value={menu.icon}
                    onChange={(e) =>
                      updateHeaderMenu(menu.id, (m) => ({
                        ...m,
                        icon: e.target.value as HeaderNavIcon,
                      }))
                    }
                    className="aap-shadow-inset rounded-lg bg-[#131110] px-2.5 py-1.5 text-xs text-[#F2EDE8]"
                  >
                    {ICON_OPTIONS.filter((o) => o.value !== 'clock').map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        Icon: {opt.label}
                      </option>
                    ))}
                  </select>

                  <select
                    value={menu.source}
                    onChange={(e) => {
                      const nextSource = e.target.value as HeaderNavDropdown['source'];
                      const allCatNames = Array.from(
                        new Set([
                          ...db.categories.map((c) => c.name),
                          ...db.pages.flatMap((pg) => pg.categories),
                        ])
                      )
                        .filter(Boolean)
                        .sort((a, b) => a.localeCompare(b, 'de'));
                      const allTypeOpts = resolvePageTypes(siteDraft);
                      updateHeaderMenu(menu.id, (m) => ({
                        ...m,
                        source: nextSource,
                        autoCategory:
                          nextSource === 'auto-category'
                            ? m.autoCategory || allCatNames[0] || ''
                            : m.autoCategory,
                        autoPageType:
                          nextSource === 'auto-page-type'
                            ? m.autoPageType || allTypeOpts[0]?.id || 'character'
                            : m.autoPageType,
                        customItems:
                          nextSource === 'custom' && (!m.customItems || m.customItems.length === 0)
                            ? [
                                {
                                  id: uid('link'),
                                  label: 'Alle Artikel',
                                  targetType: 'view',
                                  targetValue: 'articles',
                                },
                              ]
                            : m.customItems,
                      }));
                    }}
                    className="aap-shadow-inset rounded-lg bg-[#131110] px-2.5 py-1.5 text-xs text-[#F2EDE8]"
                  >
                    <option value="auto-characters">Auto: Alle Charaktere</option>
                    <option value="auto-works">Auto: Alle Werke</option>
                    <option value="auto-locations">Auto: Orte</option>
                    <option value="auto-systems">Auto: Systeme</option>
                    {menu.source === 'auto-world' && (
                      <option value="auto-world">Auto: Welt &amp; Systeme (Alt)</option>
                    )}
                    <option value="auto-category">Auto: Kategorie (auch eigene)</option>
                    <option value="auto-page-type">Auto: Artikel-Typ (auch eigene)</option>
                    <option value="custom">Eigene Links festlegen</option>
                  </select>

                  <button
                    type="button"
                    onClick={() =>
                      setSiteDraft((prev) => ({
                        ...prev,
                        headerNav: prev.headerNav.filter((m) => m.id !== menu.id),
                      }))
                    }
                    className="aap-shadow-control rounded-lg bg-[#131110] p-1.5 text-[#F0715E] hover:border-[#C4170A] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                {menu.source === 'auto-category' && (
                  <div className="flex flex-wrap items-center gap-2.5 border-t border-black/80 pt-3 pl-4">
                    <span className="text-[11px] font-semibold text-[#5CD62E]">
                      Automatisch befüllen aus Kategorie:
                    </span>
                    <select
                      value={menu.autoCategory || ''}
                      onChange={(e) =>
                        updateHeaderMenu(menu.id, (m) => ({
                          ...m,
                          autoCategory: e.target.value,
                        }))
                      }
                      className="aap-shadow-inset rounded-lg bg-[#131110] px-3 py-1.5 text-xs font-medium text-[#F2EDE8]"
                    >
                      {(() => {
                        const allCats = Array.from(
                          new Set([
                            ...db.categories.map((c) => c.name),
                            ...db.pages.flatMap((pg) => pg.categories),
                            ...(menu.autoCategory ? [menu.autoCategory] : []),
                          ])
                        )
                          .filter(Boolean)
                          .sort((a, b) => a.localeCompare(b, 'de'));
                        return allCats.length > 0 ? (
                          allCats.map((catName) => (
                            <option key={catName} value={catName}>
                              {catName}
                            </option>
                          ))
                        ) : (
                          <option value="">Keine Kategorien vorhanden</option>
                        );
                      })()}
                    </select>
                    <span className="text-[11px] text-[#F2EDE8]/55">
                      Alle Artikel mit dieser Kategorie erscheinen automatisch in diesem Menü.
                    </span>
                  </div>
                )}

                {menu.source === 'auto-page-type' && (
                  <div className="flex flex-wrap items-center gap-2.5 border-t border-black/80 pt-3 pl-4">
                    <span className="text-[11px] font-semibold text-[#5CD62E]">
                      Automatisch befüllen aus Artikel-Typ:
                    </span>
                    <select
                      value={menu.autoPageType || ''}
                      onChange={(e) =>
                        updateHeaderMenu(menu.id, (m) => ({
                          ...m,
                          autoPageType: e.target.value,
                        }))
                      }
                      className="aap-shadow-inset rounded-lg bg-[#131110] px-3 py-1.5 text-xs font-medium text-[#F2EDE8]"
                    >
                      {resolvePageTypes(siteDraft).map((pt) => (
                        <option key={pt.id} value={pt.id}>
                          {pt.pluralLabel || pt.label}
                        </option>
                      ))}
                    </select>
                    <span className="text-[11px] text-[#F2EDE8]/55">
                      Alle Artikel dieses Typs erscheinen automatisch in diesem Menü.
                    </span>
                  </div>
                )}

                {menu.source === 'custom' && (
                  <div className="space-y-2 border-t border-black/80 pt-3 pl-4">
                    {(menu.customItems || []).map((item) => (
                      <div key={item.id} className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={item.label}
                          onChange={(e) =>
                            updateHeaderMenu(menu.id, (m) => ({
                              ...m,
                              customItems: (m.customItems || []).map((it) =>
                                it.id === item.id ? { ...it, label: e.target.value } : it
                              ),
                            }))
                          }
                          placeholder="Link-Text..."
                          className="aap-shadow-inset min-w-[160px] flex-1 rounded-lg bg-[#131110] px-2.5 py-1 text-xs text-[#F2EDE8]"
                        />

                        <select
                          value={item.targetType}
                          onChange={(e) => {
                            const nextType = e.target.value as HeaderNavLinkItem['targetType'];
                            const fallbackVal =
                              nextType === 'view'
                                ? 'articles'
                                : nextType === 'category'
                                ? db.categories[0]?.name || 'Hauptcharaktere'
                                : db.pages[0]?.slug || 'rodriguez-sanchez';
                            updateHeaderMenu(menu.id, (m) => ({
                              ...m,
                              customItems: (m.customItems || []).map((it) =>
                                it.id === item.id
                                  ? { ...it, targetType: nextType, targetValue: fallbackVal }
                                  : it
                              ),
                            }));
                          }}
                          className="aap-shadow-inset rounded-lg bg-[#131110] px-2 py-1 text-xs text-[#F2EDE8]"
                        >
                          <option value="view">Bereich / Ansicht</option>
                          <option value="page">Wiki-Seite</option>
                          <option value="category">Kategorie</option>
                        </select>

                        {item.targetType === 'view' ? (
                          <select
                            value={item.targetValue}
                            onChange={(e) =>
                              updateHeaderMenu(menu.id, (m) => ({
                                ...m,
                                customItems: (m.customItems || []).map((it) =>
                                  it.id === item.id
                                    ? { ...it, targetValue: e.target.value }
                                    : it
                                ),
                              }))
                            }
                            className="aap-shadow-inset rounded-lg bg-[#131110] px-2 py-1 text-xs text-[#F2EDE8]"
                          >
                            <option value="home">Startseite</option>
                            <option value="articles">Alle Artikel</option>
                            <option value="categories">Kategorien</option>
                            <option value="map">Interaktive Weltkarte</option>
                            <option value="timeline">Timeline &amp; Zeitstrahl</option>
                            <option value="graph">Lore-Graph</option>
                          </select>
                        ) : item.targetType === 'category' ? (
                          <select
                            value={item.targetValue}
                            onChange={(e) =>
                              updateHeaderMenu(menu.id, (m) => ({
                                ...m,
                                customItems: (m.customItems || []).map((it) =>
                                  it.id === item.id
                                    ? { ...it, targetValue: e.target.value }
                                    : it
                                ),
                              }))
                            }
                            className="aap-shadow-inset rounded-lg bg-[#131110] px-2 py-1 text-xs text-[#F2EDE8]"
                          >
                            {db.categories.map((c) => (
                              <option key={c.slug} value={c.name}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <select
                            value={item.targetValue}
                            onChange={(e) =>
                              updateHeaderMenu(menu.id, (m) => ({
                                ...m,
                                customItems: (m.customItems || []).map((it) =>
                                  it.id === item.id
                                    ? { ...it, targetValue: e.target.value }
                                    : it
                                ),
                              }))
                            }
                            className="aap-shadow-inset max-w-[200px] rounded-lg bg-[#131110] px-2 py-1 text-xs text-[#F2EDE8]"
                          >
                            {db.pages.map((p) => (
                              <option key={p.slug} value={p.slug}>
                                {p.title}
                              </option>
                            ))}
                          </select>
                        )}

                        <button
                          type="button"
                          onClick={() =>
                            updateHeaderMenu(menu.id, (m) => ({
                              ...m,
                              customItems: (m.customItems || []).filter(
                                (it) => it.id !== item.id
                              ),
                            }))
                          }
                          className="aap-shadow-control rounded bg-[#131110] p-1 text-[#F0715E] cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}

                    <button
                      type="button"
                      onClick={() =>
                        updateHeaderMenu(menu.id, (m) => ({
                          ...m,
                          customItems: [
                            ...(m.customItems || []),
                            {
                              id: uid('link'),
                              label: 'Neuer Eintrag',
                              targetType: 'page',
                              targetValue: db.pages[0]?.slug || 'rodriguez-sanchez',
                            },
                          ],
                        }))
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5CD62E] hover:underline cursor-pointer"
                    >
                      <Plus className="h-3 w-3" /> Link hinzufügen
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: FRONTPAGE FULL EDITOR & CRYSTALS */}
      {activeTab === 'frontpage' && (
        <div className="space-y-6">
          {/* Hero + Intro + Quote + Colors */}
          <div className="aap-shadow-panel rounded-2xl bg-[#131110]/95 p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/80 pb-4">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#F2EDE8]">
                  Startseite, Texte &amp; Theme-Verlauf
                </h2>
                <p className="text-xs text-[#F2EDE8]/60 mt-0.5">
                  Alle Abschnitte, Titel, Sagas, Zahlen, Fakten und Verlaufsfarben der Startseite bearbeiten.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSaveSiteConfig}
                className="aap-gradient-bg aap-shadow-control inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" /> Startseite speichern
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#F2EDE8]/55">
                  Dachzeile / Kicker
                </label>
                <input
                  type="text"
                  value={siteDraft.heroKicker}
                  onChange={(e) => setSiteDraft((p) => ({ ...p, heroKicker: e.target.value }))}
                  className="aap-shadow-inset w-full rounded-xl bg-[#0A0908] px-3.5 py-2 text-xs text-[#F2EDE8]"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#F2EDE8]/55">
                  Spotlight-Artikel auf Startseite
                </label>
                <select
                  value={siteDraft.spotlightSlug}
                  onChange={(e) => setSiteDraft((p) => ({ ...p, spotlightSlug: e.target.value }))}
                  className="aap-shadow-inset w-full rounded-xl bg-[#0A0908] px-3.5 py-2 text-xs text-[#F2EDE8]"
                >
                  {db.pages.map((pg) => (
                    <option key={pg.slug} value={pg.slug}>
                      {pg.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#F2EDE8]/55">
                  Hero Haupt-Überschrift
                </label>
                <input
                  type="text"
                  value={siteDraft.heroHeadline}
                  onChange={(e) => setSiteDraft((p) => ({ ...p, heroHeadline: e.target.value }))}
                  className="aap-shadow-inset w-full rounded-xl bg-[#0A0908] px-3.5 py-2 text-xs text-[#F2EDE8]"
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#F2EDE8]/55">
                  Hero Untertitel
                </label>
                <textarea
                  rows={2}
                  value={siteDraft.heroSubheadline}
                  onChange={(e) => setSiteDraft((p) => ({ ...p, heroSubheadline: e.target.value }))}
                  className="aap-shadow-inset w-full rounded-xl bg-[#0A0908] px-3.5 py-2 text-xs text-[#F2EDE8]"
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#F2EDE8]/55">
                  Intro-Leitsatz unter dem Hero
                </label>
                <input
                  type="text"
                  value={siteDraft.introStatement}
                  onChange={(e) => setSiteDraft((p) => ({ ...p, introStatement: e.target.value }))}
                  className="aap-shadow-inset w-full rounded-xl bg-[#0A0908] px-3.5 py-2 text-xs text-[#F2EDE8]"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#F2EDE8]/55">
                  Dunkelrot-Verlaufsfarbe
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={siteDraft.gradientPrimary}
                    onChange={(e) => setSiteDraft((p) => ({ ...p, gradientPrimary: e.target.value }))}
                    className="aap-shadow-control h-9 w-12 rounded bg-[#0A0908] p-0.5 cursor-pointer"
                  />
                  <input
                    type="text"
                    value={siteDraft.gradientPrimary}
                    onChange={(e) => setSiteDraft((p) => ({ ...p, gradientPrimary: e.target.value }))}
                    className="aap-shadow-inset flex-1 rounded-xl bg-[#0A0908] px-3 py-2 font-mono text-xs text-[#F2EDE8]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#F2EDE8]/55">
                  Dunkelgrün-Verlaufsfarbe
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={siteDraft.gradientSecondary}
                    onChange={(e) =>
                      setSiteDraft((p) => ({ ...p, gradientSecondary: e.target.value }))
                    }
                    className="aap-shadow-control h-9 w-12 rounded bg-[#0A0908] p-0.5 cursor-pointer"
                  />
                  <input
                    type="text"
                    value={siteDraft.gradientSecondary}
                    onChange={(e) =>
                      setSiteDraft((p) => ({ ...p, gradientSecondary: e.target.value }))
                    }
                    className="aap-shadow-inset flex-1 rounded-xl bg-[#0A0908] px-3 py-2 font-mono text-xs text-[#F2EDE8]"
                  />
                </div>
              </div>

              <div className="md:col-span-2 flex flex-wrap items-center gap-3">
                <span className="text-xs text-[#F2EDE8]/65">Hero-Hintergrundbild:</span>
                <code className="aap-shadow-inset rounded bg-[#0A0908] px-2.5 py-1 text-[11px] text-[#5CD62E]">
                  {siteDraft.heroBackdropUrl || 'Keines'}
                </code>
                <button
                  type="button"
                  onClick={() => setHeroMediaPickerOpen(true)}
                  className="aap-shadow-control inline-flex items-center gap-1 rounded-lg bg-[#0A0908] px-3 py-1.5 text-xs text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
                >
                  <ImageIcon className="h-3.5 w-3.5" /> Bild wählen
                </button>
              </div>
            </div>
          </div>

          {/* About + Universe Text & 4 Fact Tiles */}
          <div className="aap-shadow-panel rounded-2xl bg-[#131110]/95 p-6 space-y-5">
            <h3 className="font-display text-xl font-semibold text-[#F2EDE8] border-b border-black/80 pb-3">
              Sektionen „Was ist die AAP?“ &amp; „Das AAP-Universum“
            </h3>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#F2EDE8]/55">
                  Was ist die AAP - Überschrift
                </label>
                <input
                  type="text"
                  value={siteDraft.aboutHeadline || ''}
                  onChange={(e) => setSiteDraft((p) => ({ ...p, aboutHeadline: e.target.value }))}
                  className="aap-shadow-inset w-full rounded-xl bg-[#0A0908] px-3.5 py-2 text-xs text-[#F2EDE8]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#F2EDE8]/55">
                  Das AAP-Universum - Überschrift
                </label>
                <input
                  type="text"
                  value={siteDraft.universeHeadline || ''}
                  onChange={(e) => setSiteDraft((p) => ({ ...p, universeHeadline: e.target.value }))}
                  className="aap-shadow-inset w-full rounded-xl bg-[#0A0908] px-3.5 py-2 text-xs text-[#F2EDE8]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#F2EDE8]/55">
                  „Was ist die AAP“ Absätze (1 pro Zeile)
                </label>
                <textarea
                  rows={4}
                  value={(siteDraft.aboutParagraphs || []).join('\n\n')}
                  onChange={(e) =>
                    setSiteDraft((p) => ({
                      ...p,
                      aboutParagraphs: e.target.value.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean),
                    }))
                  }
                  className="aap-shadow-inset w-full rounded-xl bg-[#0A0908] px-3.5 py-2 text-xs text-[#F2EDE8]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#F2EDE8]/55">
                  „Das AAP-Universum“ Absätze (1 pro Doppel-Enter)
                </label>
                <textarea
                  rows={4}
                  value={(siteDraft.universeParagraphs || []).join('\n\n')}
                  onChange={(e) =>
                    setSiteDraft((p) => ({
                      ...p,
                      universeParagraphs: e.target.value.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean),
                    }))
                  }
                  className="aap-shadow-inset w-full rounded-xl bg-[#0A0908] px-3.5 py-2 text-xs text-[#F2EDE8]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {(siteDraft.universeStats || []).map((st, sIdx) => (
                <div key={st.id} className="aap-shadow-inset rounded-xl bg-[#0A0908] p-3 space-y-2">
                  <input
                    type="text"
                    value={st.label}
                    onChange={(e) =>
                      setSiteDraft((p) => ({
                        ...p,
                        universeStats: (p.universeStats || []).map((x, idx) =>
                          idx === sIdx ? { ...x, label: e.target.value } : x
                        ),
                      }))
                    }
                    placeholder="Fakt-Titel"
                    className="aap-shadow-inset w-full rounded bg-[#131110] px-2.5 py-1 text-[11px] text-[#F2EDE8]/75"
                  />
                  <input
                    type="text"
                    value={st.value}
                    onChange={(e) =>
                      setSiteDraft((p) => ({
                        ...p,
                        universeStats: (p.universeStats || []).map((x, idx) =>
                          idx === sIdx ? { ...x, value: e.target.value } : x
                        ),
                      }))
                    }
                    placeholder="Wert"
                    className="aap-shadow-inset w-full rounded bg-[#131110] px-2.5 py-1 text-xs font-semibold text-[#5CD62E]"
                  />
                </div>
              ))}
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#F2EDE8]/55">
                Zitat im Footer-Bereich der Startseite
              </label>
              <input
                type="text"
                value={siteDraft.quoteText || ''}
                onChange={(e) => setSiteDraft((p) => ({ ...p, quoteText: e.target.value }))}
                className="aap-shadow-inset w-full rounded-xl bg-[#0A0908] px-3.5 py-2 text-xs text-[#F2EDE8]"
              />
            </div>

            <div className="border-t border-black/80 pt-4 space-y-3">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#F2EDE8]/55">
                    Startseite: Überschrift „Neuste Artikel“
                  </label>
                  <input
                    type="text"
                    value={siteDraft.featuredHeadline || ''}
                    onChange={(e) =>
                      setSiteDraft((p) => ({ ...p, featuredHeadline: e.target.value }))
                    }
                    placeholder="Neuste Artikel"
                    className="aap-shadow-inset w-full rounded-xl bg-[#0A0908] px-3.5 py-2 text-xs text-[#F2EDE8]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#F2EDE8]/55">
                    Startseite: Kicker über „Neuste Artikel“
                  </label>
                  <input
                    type="text"
                    value={siteDraft.featuredKicker || ''}
                    onChange={(e) =>
                      setSiteDraft((p) => ({ ...p, featuredKicker: e.target.value }))
                    }
                    placeholder="Aktuell im Wiki"
                    className="aap-shadow-inset w-full rounded-xl bg-[#0A0908] px-3.5 py-2 text-xs text-[#F2EDE8]"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#F2EDE8]/55">
                      „Das könnte dich interessieren“ – Standard-Auswahl
                    </label>
                    <select
                      value={siteDraft.recommendedMode || 'interest_random'}
                      onChange={(e) =>
                        setSiteDraft((p) => ({
                          ...p,
                          recommendedMode: e.target.value as
                            | 'interest_random'
                            | 'random'
                            | 'interest',
                        }))
                      }
                      className="aap-shadow-inset w-full rounded-xl bg-[#0A0908] px-3.5 py-2 text-xs text-[#F2EDE8]"
                    >
                      <option value="interest_random">
                        Zufall &amp; Tatsächliches Interesse (Standard)
                      </option>
                      <option value="random">Reiner Zufall</option>
                      <option value="interest">
                        Tatsächliches Interesse (Flammen, Links &amp; Themen)
                      </option>
                    </select>
                  </div>
                  <div className="flex items-end">
                    <p className="text-[11px] text-[#F2EDE8]/55 pb-1.5">
                      Solange unten „Automatisch“ gewählt ist, werden die 4 Artikel dynamisch nach Zufall und Interesse bestimmt.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {[0, 1, 2, 3].map((slotIdx) => {
                    const currentVal = (siteDraft.recommendedSlugs || [])[slotIdx] || '';
                    return (
                      <div key={slotIdx} className="aap-shadow-inset rounded-xl bg-[#0A0908] p-2.5">
                        <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-[#5CD62E]">
                          Slot #{slotIdx + 1} (optional fix)
                        </span>
                        <select
                          value={currentVal}
                          onChange={(e) => {
                            const nextVal = e.target.value;
                            setSiteDraft((p) => {
                              const arr = [...(p.recommendedSlugs || ['', '', '', ''])];
                              while (arr.length < 4) arr.push('');
                              arr[slotIdx] = nextVal;
                              return { ...p, recommendedSlugs: arr.slice(0, 4) };
                            });
                          }}
                          className="w-full rounded-lg bg-[#131110] px-2.5 py-1.5 text-xs text-[#F2EDE8]"
                        >
                          <option value="">Automatisch (Zufall / Interesse)</option>
                          {db.pages.map((pg) => (
                            <option key={pg.slug} value={pg.slug}>
                              {pg.title}
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* 3D Ring Gallery Editor */}
          <div className="aap-shadow-panel rounded-2xl bg-[#131110]/95 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/80 pb-4">
              <div>
                <h3 className="font-display text-xl font-semibold text-[#F2EDE8]">
                  3D Ring-Galerie auf der Startseite ({(siteDraft.ringWorks || []).length})
                </h3>
                <p className="text-xs text-[#F2EDE8]/60 mt-0.5">
                  Karten, Titel, Cover-Bilder und Ziel-Artikel der interaktiven 3D-Galerie bearbeiten und sortieren.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setSiteDraft((p) => ({
                      ...p,
                      ringKicker: DEFAULT_SITE_CONFIG.ringKicker,
                      ringHeadline: DEFAULT_SITE_CONFIG.ringHeadline,
                      ringSubtitle: DEFAULT_SITE_CONFIG.ringSubtitle,
                      ringWorks: structuredClone(DEFAULT_SITE_CONFIG.ringWorks || []),
                    }))
                  }
                  className="aap-shadow-control inline-flex items-center gap-1 rounded-full bg-[#0A0908] px-3 py-1 text-xs font-medium text-[#F2EDE8]/80 hover:border-[#4AB91E] hover:text-[#5CD62E] cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" /> Original-Werke laden
                </button>
                <button
                  type="button"
                  onClick={addRingWork}
                  className="inline-flex items-center gap-1 rounded-full border border-[#4AB91E]/50 bg-[#4AB91E]/15 px-3 py-1 text-xs font-semibold text-[#5CD62E] hover:bg-[#4AB91E]/25 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Werk hinzufügen
                </button>
                <button
                  type="button"
                  onClick={handleSaveSiteConfig}
                  className="aap-gradient-bg aap-shadow-control inline-flex items-center gap-1.5 rounded-full px-4 py-1 text-xs font-semibold text-white cursor-pointer"
                >
                  <Save className="h-3.5 w-3.5" /> Speichern
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#F2EDE8]/55">
                  Galerie Dachzeile / Kicker
                </label>
                <input
                  type="text"
                  value={siteDraft.ringKicker || ''}
                  onChange={(e) => setSiteDraft((p) => ({ ...p, ringKicker: e.target.value }))}
                  placeholder="z. B. 3D Interaktive Galerie"
                  className="aap-shadow-inset w-full rounded-xl bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#F2EDE8]/55">
                  Galerie Überschrift
                </label>
                <input
                  type="text"
                  value={siteDraft.ringHeadline || ''}
                  onChange={(e) => setSiteDraft((p) => ({ ...p, ringHeadline: e.target.value }))}
                  placeholder="z. B. Die Werke"
                  className="aap-shadow-inset w-full rounded-xl bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {(siteDraft.ringWorks || []).map((work, idx) => (
                <div
                  key={work.id || `${work.slug}-${idx}`}
                  className="aap-shadow-inset rounded-xl bg-[#0A0908] p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveRingWork(idx, -1)}
                        className="aap-shadow-control rounded bg-[#131110] p-1 text-[#F2EDE8]/70 disabled:opacity-30 cursor-pointer"
                        title="Nach vorne"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === (siteDraft.ringWorks || []).length - 1}
                        onClick={() => moveRingWork(idx, 1)}
                        className="aap-shadow-control rounded bg-[#131110] p-1 text-[#F2EDE8]/70 disabled:opacity-30 cursor-pointer"
                        title="Nach hinten"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                      <span className="text-xs font-semibold text-[#F2EDE8]/70 ml-1">
                        Karte #{idx + 1}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setSiteDraft((p) => ({
                          ...p,
                          ringWorks: (p.ringWorks || []).filter((w) => w.id !== work.id),
                        }))
                      }
                      className="aap-shadow-control rounded bg-[#131110] p-1 text-[#F0715E] hover:border-[#C4170A] cursor-pointer"
                      title="Karte entfernen"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="flex gap-3">
                    <div className="relative h-24 w-18 shrink-0 overflow-hidden rounded-lg bg-[#131110]">
                      <img
                        src={withBasePath(work.image)}
                        alt={work.title}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={work.title}
                          onChange={(e) =>
                            updateRingWork(work.id, (w) => ({ ...w, title: e.target.value }))
                          }
                          placeholder="Titel..."
                          className="aap-shadow-inset rounded bg-[#131110] px-2.5 py-1 text-xs font-semibold text-[#F2EDE8]"
                        />
                        <input
                          type="text"
                          value={work.category}
                          onChange={(e) =>
                            updateRingWork(work.id, (w) => ({ ...w, category: e.target.value }))
                          }
                          placeholder="Kategorie (z. B. Film)..."
                          className="aap-shadow-inset rounded bg-[#131110] px-2.5 py-1 text-xs text-[#5CD62E]"
                        />
                      </div>
                      <input
                        type="text"
                        value={work.subtitle || ''}
                        onChange={(e) =>
                          updateRingWork(work.id, (w) => ({ ...w, subtitle: e.target.value }))
                        }
                        placeholder="Untertitel..."
                        className="aap-shadow-inset w-full rounded bg-[#131110] px-2.5 py-1 text-xs text-[#F2EDE8]/80"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <select
                      value={work.slug}
                      onChange={(e) =>
                        updateRingWork(work.id, (w) => ({ ...w, slug: e.target.value }))
                      }
                      className="aap-shadow-inset rounded bg-[#131110] px-2.5 py-1.5 text-xs text-[#F2EDE8]"
                    >
                      {!db.pages.some((pg) => pg.slug === work.slug) && (
                        <option value={work.slug}>Zielseite: {work.slug} (benutzerdefiniert)</option>
                      )}
                      {db.pages.map((pg) => (
                        <option key={pg.slug} value={pg.slug}>
                          Zielseite: {pg.title}
                        </option>
                      ))}
                    </select>

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={work.image}
                        onChange={(e) =>
                          updateRingWork(work.id, (w) => ({ ...w, image: e.target.value }))
                        }
                        placeholder="Bild-URL..."
                        className="aap-shadow-inset min-w-0 flex-1 rounded bg-[#131110] px-2.5 py-1.5 font-mono text-[11px] text-[#F2EDE8]/75"
                      />
                      <button
                        type="button"
                        onClick={() => setRingWorkPickerTargetId(work.id)}
                        className="aap-shadow-control inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#131110] px-2.5 py-1.5 text-xs text-[#F2EDE8] hover:border-[#4AB91E] hover:text-[#5CD62E] cursor-pointer"
                      >
                        <ImageIcon className="h-3.5 w-3.5" /> Bild
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Sagas Editor */}
          <div className="aap-shadow-panel rounded-2xl bg-[#131110]/95 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/80 pb-3">
              <h3 className="font-display text-xl font-semibold text-[#F2EDE8]">
                Saga-Karten auf der Startseite ({(siteDraft.sagas || []).length})
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setSiteDraft((p) => ({
                      ...p,
                      sagasHeadline: DEFAULT_SITE_CONFIG.sagasHeadline,
                      sagasSubtitle: DEFAULT_SITE_CONFIG.sagasSubtitle,
                      sagas: structuredClone(DEFAULT_SITE_CONFIG.sagas || []),
                    }))
                  }
                  className="aap-shadow-control inline-flex items-center gap-1 rounded-full bg-[#0A0908] px-3 py-1 text-xs font-medium text-[#F2EDE8]/80 hover:border-[#4AB91E] hover:text-[#5CD62E] cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" /> Original-Sagas laden
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSiteDraft((p) => ({
                      ...p,
                      sagas: [
                        ...(p.sagas || []),
                        {
                          id: uid('saga'),
                          number: String((p.sagas?.length || 0) + 1).padStart(2, '0'),
                          title: 'Neue Saga',
                          subtitle: 'Untertitel',
                          summary: 'Kurzbeschreibung...',
                          tags: ['Kanon'],
                          targetSlug: db.pages[0]?.slug || 'rodriguez-sanchez',
                        },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1 rounded-full border border-[#4AB91E]/50 bg-[#4AB91E]/15 px-3 py-1 text-xs font-semibold text-[#5CD62E] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Saga hinzufügen
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#F2EDE8]/55">
                  Sagas Überschrift
                </label>
                <input
                  type="text"
                  value={siteDraft.sagasHeadline || ''}
                  onChange={(e) => setSiteDraft((p) => ({ ...p, sagasHeadline: e.target.value }))}
                  className="aap-shadow-inset w-full rounded-xl bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#F2EDE8]/55">
                  Sagas Einleitungstext
                </label>
                <input
                  type="text"
                  value={siteDraft.sagasSubtitle || ''}
                  onChange={(e) => setSiteDraft((p) => ({ ...p, sagasSubtitle: e.target.value }))}
                  className="aap-shadow-inset w-full rounded-xl bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {(siteDraft.sagas || []).map((saga) => (
                <div key={saga.id} className="aap-shadow-inset rounded-xl bg-[#0A0908] p-4 space-y-2.5">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={saga.number}
                      onChange={(e) =>
                        setSiteDraft((p) => ({
                          ...p,
                          sagas: (p.sagas || []).map((s) =>
                            s.id === saga.id ? { ...s, number: e.target.value } : s
                          ),
                        }))
                      }
                      className="aap-shadow-inset w-14 rounded bg-[#131110] px-2 py-1 text-xs font-bold text-[#5CD62E]"
                    />
                    <input
                      type="text"
                      value={saga.title}
                      onChange={(e) =>
                        setSiteDraft((p) => ({
                          ...p,
                          sagas: (p.sagas || []).map((s) =>
                            s.id === saga.id ? { ...s, title: e.target.value } : s
                          ),
                        }))
                      }
                      className="aap-shadow-inset flex-1 rounded bg-[#131110] px-2.5 py-1 text-xs font-semibold text-[#F2EDE8]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setSiteDraft((p) => ({
                          ...p,
                          sagas: (p.sagas || []).filter((s) => s.id !== saga.id),
                        }))
                      }
                      className="rounded bg-[#131110] p-1 text-[#F0715E] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={saga.subtitle}
                    onChange={(e) =>
                      setSiteDraft((p) => ({
                        ...p,
                        sagas: (p.sagas || []).map((s) =>
                          s.id === saga.id ? { ...s, subtitle: e.target.value } : s
                        ),
                      }))
                    }
                    placeholder="Untertitel..."
                    className="aap-shadow-inset w-full rounded bg-[#131110] px-2.5 py-1 text-xs text-[#F2EDE8]/85"
                  />
                  <textarea
                    rows={2}
                    value={saga.summary}
                    onChange={(e) =>
                      setSiteDraft((p) => ({
                        ...p,
                        sagas: (p.sagas || []).map((s) =>
                          s.id === saga.id ? { ...s, summary: e.target.value } : s
                        ),
                      }))
                    }
                    className="aap-shadow-inset w-full rounded bg-[#131110] px-2.5 py-1 text-xs text-[#F2EDE8]/75"
                  />
                  <input
                    type="text"
                    value={saga.tags.join(', ')}
                    onChange={(e) =>
                      setSiteDraft((p) => ({
                        ...p,
                        sagas: (p.sagas || []).map((s) =>
                          s.id === saga.id
                            ? {
                                ...s,
                                tags: e.target.value
                                  .split(',')
                                  .map((t) => t.trim())
                                  .filter(Boolean),
                              }
                            : s
                        ),
                      }))
                    }
                    placeholder="Tags (kommagetrennt)..."
                    className="aap-shadow-inset w-full rounded bg-[#131110] px-2.5 py-1 text-[11px] text-[#5CD62E]"
                  />
                  <select
                    value={saga.targetSlug}
                    onChange={(e) =>
                      setSiteDraft((p) => ({
                        ...p,
                        sagas: (p.sagas || []).map((s) =>
                          s.id === saga.id ? { ...s, targetSlug: e.target.value } : s
                        ),
                      }))
                    }
                    className="aap-shadow-inset w-full rounded bg-[#131110] px-2.5 py-1 text-xs text-[#F2EDE8]"
                  >
                    {db.pages.map((pg) => (
                      <option key={pg.slug} value={pg.slug}>
                        Zielseite: {pg.title}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>

          {/* Official Social Media & Links Editor */}
          <div className="aap-shadow-panel rounded-2xl bg-[#131110]/95 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/80 pb-3">
              <div>
                <h3 className="font-display text-xl font-semibold text-[#F2EDE8]">
                  Offizielle Profile &amp; Social Media Links ({(siteDraft.officialChannels || []).length})
                </h3>
                <p className="text-xs text-[#F2EDE8]/60 mt-0.5">
                  YouTube, Instagram, Fandom-Ursprungswiki, GitHub oder eigene Links direkt bearbeiten.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setSiteDraft((p) => ({
                      ...p,
                      channelsKicker: DEFAULT_SITE_CONFIG.channelsKicker,
                      channelsHeadline: DEFAULT_SITE_CONFIG.channelsHeadline,
                      channelsSubtitle: DEFAULT_SITE_CONFIG.channelsSubtitle,
                      officialChannels: structuredClone(DEFAULT_SITE_CONFIG.officialChannels || []),
                    }))
                  }
                  className="aap-shadow-control inline-flex items-center gap-1 rounded-full bg-[#0A0908] px-3 py-1 text-xs font-medium text-[#F2EDE8]/80 hover:border-[#4AB91E] hover:text-[#5CD62E] cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" /> Original-Links laden
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSiteDraft((p) => ({
                      ...p,
                      officialChannels: [
                        ...(p.officialChannels || []),
                        {
                          id: uid('ch'),
                          platform: 'Neue Plattform',
                          handle: '@aap',
                          description: 'Beschreibung des Links...',
                          url: 'https://',
                          accent: 'text-emerald-400 border-emerald-900/40 bg-emerald-950/20',
                        },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1 rounded-full border border-[#4AB91E]/50 bg-[#4AB91E]/15 px-3 py-1 text-xs font-semibold text-[#5CD62E] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Link hinzufügen
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#F2EDE8]/55">
                  Block-Überschrift
                </label>
                <input
                  type="text"
                  value={siteDraft.channelsHeadline || ''}
                  onChange={(e) => setSiteDraft((p) => ({ ...p, channelsHeadline: e.target.value }))}
                  className="aap-shadow-inset w-full rounded-xl bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#F2EDE8]/55">
                  Untertitel
                </label>
                <input
                  type="text"
                  value={siteDraft.channelsSubtitle || ''}
                  onChange={(e) => setSiteDraft((p) => ({ ...p, channelsSubtitle: e.target.value }))}
                  className="aap-shadow-inset w-full rounded-xl bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              {(siteDraft.officialChannels || []).map((ch) => (
                <div key={ch.id} className="aap-shadow-inset rounded-xl bg-[#0A0908] p-3.5 space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={ch.platform}
                      onChange={(e) =>
                        setSiteDraft((p) => ({
                          ...p,
                          officialChannels: (p.officialChannels || []).map((item) =>
                            item.id === ch.id ? { ...item, platform: e.target.value } : item
                          ),
                        }))
                      }
                      placeholder="Plattform (z. B. YouTube)"
                      className="aap-shadow-inset w-36 rounded bg-[#131110] px-2.5 py-1 text-xs font-semibold text-[#F2EDE8]"
                    />
                    <input
                      type="text"
                      value={ch.handle}
                      onChange={(e) =>
                        setSiteDraft((p) => ({
                          ...p,
                          officialChannels: (p.officialChannels || []).map((item) =>
                            item.id === ch.id ? { ...item, handle: e.target.value } : item
                          ),
                        }))
                      }
                      placeholder="Handle / Anzeigename"
                      className="aap-shadow-inset flex-1 rounded bg-[#131110] px-2.5 py-1 text-xs text-[#5CD62E]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setSiteDraft((p) => ({
                          ...p,
                          officialChannels: (p.officialChannels || []).filter((item) => item.id !== ch.id),
                        }))
                      }
                      className="rounded bg-[#131110] p-1 text-[#F0715E] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={ch.url}
                    onChange={(e) =>
                      setSiteDraft((p) => ({
                        ...p,
                        officialChannels: (p.officialChannels || []).map((item) =>
                          item.id === ch.id ? { ...item, url: e.target.value } : item
                        ),
                      }))
                    }
                    placeholder="https://... oder mailto:..."
                    className="aap-shadow-inset w-full rounded bg-[#131110] px-2.5 py-1 font-mono text-[11px] text-[#F2EDE8]/90"
                  />
                  <input
                    type="text"
                    value={ch.description}
                    onChange={(e) =>
                      setSiteDraft((p) => ({
                        ...p,
                        officialChannels: (p.officialChannels || []).map((item) =>
                          item.id === ch.id ? { ...item, description: e.target.value } : item
                        ),
                      }))
                    }
                    placeholder="Kurzbeschreibung..."
                    className="aap-shadow-inset w-full rounded bg-[#131110] px-2.5 py-1 text-xs text-[#F2EDE8]/70"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Crystal Navigation Nodes Editor */}
          <div className="aap-shadow-panel rounded-2xl bg-[#131110]/95 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/80 pb-4">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#F2EDE8]">
                  Universum-Kristalle (Startseiten-Navigation)
                </h2>
                <p className="text-xs text-[#F2EDE8]/60 mt-0.5">
                  Jeder Kristall schwebt im Orbit um die Haupt-Info und verlinkt direkt in Artikel, Kategorien oder Ansichten.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={addCrystal}
                  className="inline-flex items-center gap-1 rounded-full border border-[#4AB91E]/50 bg-[#4AB91E]/15 px-3.5 py-1.5 text-xs font-semibold text-[#5CD62E] hover:bg-[#4AB91E]/25 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Kristall hinzufügen
                </button>
                <button
                  type="button"
                  onClick={handleSaveSiteConfig}
                  className="aap-gradient-bg aap-shadow-control inline-flex items-center gap-1.5 rounded-full px-5 py-1.5 text-xs font-semibold text-white cursor-pointer"
                >
                  <Save className="h-3.5 w-3.5" /> Speichern
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {siteDraft.crystals.map((crys, idx) => (
                <div
                  key={crys.id}
                  className="aap-shadow-panel rounded-xl bg-[#0A0908]/90 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveCrystal(idx, -1)}
                        className="aap-shadow-control rounded bg-[#131110] p-1 text-[#F2EDE8]/70 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === siteDraft.crystals.length - 1}
                        onClick={() => moveCrystal(idx, 1)}
                        className="aap-shadow-control rounded bg-[#131110] p-1 text-[#F2EDE8]/70 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                      <span className="text-xs font-semibold text-[#F2EDE8]/70 ml-1">
                        Kristall #{idx + 1}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setSiteDraft((prev) => ({
                          ...prev,
                          crystals: prev.crystals.filter((c) => c.id !== crys.id),
                        }))
                      }
                      className="aap-shadow-control rounded bg-[#131110] p-1 text-[#F0715E] hover:border-[#C4170A] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={crys.title}
                      onChange={(e) =>
                        updateCrystal(crys.id, (c) => ({ ...c, title: e.target.value }))
                      }
                      placeholder="Kristall-Titel..."
                      className="aap-shadow-inset rounded-lg bg-[#131110] px-2.5 py-1.5 text-xs font-semibold text-[#F2EDE8]"
                    />
                    <input
                      type="text"
                      value={crys.badge || ''}
                      onChange={(e) =>
                        updateCrystal(crys.id, (c) => ({ ...c, badge: e.target.value }))
                      }
                      placeholder="Label (z. B. Kanon)..."
                      className="aap-shadow-inset rounded-lg bg-[#131110] px-2.5 py-1.5 text-xs text-[#F2EDE8]"
                    />
                  </div>

                  <input
                    type="text"
                    value={crys.subtitle}
                    onChange={(e) =>
                      updateCrystal(crys.id, (c) => ({ ...c, subtitle: e.target.value }))
                    }
                    placeholder="Kurzer Beschreibungstext..."
                    className="aap-shadow-inset w-full rounded-lg bg-[#131110] px-2.5 py-1.5 text-xs text-[#F2EDE8]"
                  />

                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <select
                      value={crys.tone}
                      onChange={(e) =>
                        updateCrystal(crys.id, (c) => ({
                          ...c,
                          tone: e.target.value as CrystalTone,
                        }))
                      }
                      className="aap-shadow-inset rounded-lg bg-[#131110] px-2 py-1.5 text-xs text-[#F2EDE8]"
                    >
                      {CRYSTAL_TONE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>

                    <select
                      value={crys.icon}
                      onChange={(e) =>
                        updateCrystal(crys.id, (c) => ({
                          ...c,
                          icon: e.target.value as CrystalPortalNode['icon'],
                        }))
                      }
                      className="aap-shadow-inset rounded-lg bg-[#131110] px-2 py-1.5 text-xs text-[#F2EDE8]"
                    >
                      {ICON_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>

                    <select
                      value={crys.targetType}
                      onChange={(e) => {
                        const nextType = e.target.value as CrystalPortalNode['targetType'];
                        const fallbackVal =
                          nextType === 'view'
                            ? 'articles'
                            : nextType === 'category'
                            ? db.categories[0]?.name || 'Hauptcharaktere'
                            : db.pages[0]?.slug || 'rodriguez-sanchez';
                        updateCrystal(crys.id, (c) => ({
                          ...c,
                          targetType: nextType,
                          targetValue: fallbackVal,
                        }));
                      }}
                      className="aap-shadow-inset rounded-lg bg-[#131110] px-2 py-1.5 text-xs text-[#F2EDE8]"
                    >
                      <option value="page">Ziel: Seite</option>
                      <option value="view">Ziel: Bereich</option>
                      <option value="category">Ziel: Kategorie</option>
                    </select>

                    {crys.targetType === 'view' ? (
                      <select
                        value={crys.targetValue}
                        onChange={(e) =>
                          updateCrystal(crys.id, (c) => ({
                            ...c,
                            targetValue: e.target.value,
                          }))
                        }
                        className="aap-shadow-inset rounded-lg bg-[#131110] px-2 py-1.5 text-xs text-[#F2EDE8]"
                      >
                        <option value="articles">Alle Artikel</option>
                        <option value="categories">Kategorien</option>
                        <option value="map">Weltkarte</option>
                        <option value="timeline">Timeline &amp; Zeitstrahl</option>
                        <option value="graph">Lore-Graph</option>
                      </select>
                    ) : crys.targetType === 'category' ? (
                      <select
                        value={crys.targetValue}
                        onChange={(e) =>
                          updateCrystal(crys.id, (c) => ({
                            ...c,
                            targetValue: e.target.value,
                          }))
                        }
                        className="aap-shadow-inset rounded-lg bg-[#131110] px-2 py-1.5 text-xs text-[#F2EDE8]"
                      >
                        {db.categories.map((cat: WikiCategory) => (
                          <option key={cat.slug} value={cat.name}>
                            {cat.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <select
                        value={crys.targetValue}
                        onChange={(e) =>
                          updateCrystal(crys.id, (c) => ({
                            ...c,
                            targetValue: e.target.value,
                          }))
                        }
                        className="aap-shadow-inset rounded-lg bg-[#131110] px-2 py-1.5 text-xs text-[#F2EDE8]"
                      >
                        {db.pages.map((p) => (
                          <option key={p.slug} value={p.slug}>
                            {p.title}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <MediaPickerModal
        isOpen={heroMediaPickerOpen}
        initialCategory="misc"
        allowedMediaType="image"
        selectedUrl={siteDraft.heroBackdropUrl}
        onClose={() => setHeroMediaPickerOpen(false)}
        onSelect={(asset) => {
          setSiteDraft((prev) => ({ ...prev, heroBackdropUrl: asset.url }));
        }}
      />

      <MediaPickerModal
        isOpen={ringWorkPickerTargetId !== null}
        initialCategory="work"
        allowedMediaType="image"
        selectedUrl={
          (siteDraft.ringWorks || []).find((w) => w.id === ringWorkPickerTargetId)?.image
        }
        onClose={() => setRingWorkPickerTargetId(null)}
        onSelect={(asset) => {
          if (!ringWorkPickerTargetId) return;
          updateRingWork(ringWorkPickerTargetId, (w) => ({
            ...w,
            image: asset.url,
          }));
          setRingWorkPickerTargetId(null);
        }}
      />
    </div>
  );
}
