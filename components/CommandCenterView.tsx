'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CrystalPortalNode,
  CrystalTone,
  HeaderNavDropdown,
  HeaderNavIcon,
  HeaderNavLinkItem,
  SiteConfig,
  WikiCategory,
  WikiDatabase,
  WikiPage,
  WikiPageType,
} from '@/types/wiki';
import { MediaAsset, MediaAssetCategory } from '@/types/media';
import { DEFAULT_SITE_CONFIG, resolveSiteConfig } from '@/lib/site-config';
import { withBasePath } from '@/lib/assets';
import {
  fetchMediaAssetsFromServer,
  loadMediaAssets,
  removeMediaAsset,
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
  Gem,
  HardDrive,
  Image as ImageIcon,
  Menu,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';

export type CommandCenterTab = 'storage' | 'pages' | 'header' | 'frontpage';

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
  onUpdateSiteConfig: (config: SiteConfig) => void;
  onOpenEditor: (page: WikiPage) => void;
  onCreatePage: (presetTitle?: string) => void;
  onDuplicatePage: (page: WikiPage) => void;
  onTogglePageStatus: (slug: string) => void;
  onDeletePage: (slug: string) => void;
  onOpenPage: (slug: string) => void;
  onExportArchive: () => void;
  onImportArchive: (jsonText: string) => boolean;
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
  onUpdateSiteConfig,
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
  const { user, token } = useWikiAuth();
  const [internalTab, setInternalTab] = useState<CommandCenterTab>(initialTab);
  const activeTab = controlledTab ?? internalTab;
  const setActiveTab = (tab: CommandCenterTab) => {
    if (onTabChange) onTabChange(tab);
    else setInternalTab(tab);
  };

  // Media / Storage Ledger state
  const [assets, setAssets] = useState<MediaAsset[]>(() => loadMediaAssets());
  const [mediaFilter, setMediaFilter] = useState<'all' | 'physical' | 'temp'>('all');
  const [mediaSearch, setMediaSearch] = useState('');
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadCaption, setUploadCaption] = useState('');
  const [uploadCategory, setUploadCategory] = useState<MediaAssetCategory>('character');
  const [pendingDataUrl, setPendingDataUrl] = useState('');
  const [pendingFilename, setPendingFilename] = useState('');
  const [pendingMime, setPendingMime] = useState('');
  const [pendingSize, setPendingSize] = useState<number | undefined>(undefined);
  const [isUploading, setIsUploading] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [confirmDeleteAsset, setConfirmDeleteAsset] = useState<string | null>(null);

  // Pages Manager state
  const [pageSearch, setPageSearch] = useState('');
  const [pageStatusFilter, setPageStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [confirmDeleteSlug, setConfirmDeleteSlug] = useState<string | null>(null);

  // Editable SiteConfig (Header + FrontPage + Crystals)
  const [siteDraft, setSiteDraft] = useState<SiteConfig>(() =>
    structuredClone(resolveSiteConfig(db.siteConfig))
  );
  const [heroMediaPickerOpen, setHeroMediaPickerOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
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
    }, 3000);
  };

  const refreshMedia = async () => {
    const res = await fetchMediaAssetsFromServer();
    setAssets(res.assets);
  };

  // Determine which pages reference each media URL
  const mediaUsageMap = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const p of db.pages) {
      const addRef = (url?: string) => {
        if (!url) return;
        const list = map.get(url) || [];
        if (!list.includes(p.title)) list.push(p.title);
        map.set(url, list);
      };
      addRef(p.featuredImage);
      addRef(p.background?.imageUrl);
      for (const b of p.blocks) {
        if (b.type === 'image') addRef(b.url);
        else if (b.type === 'infobox') b.tabs.forEach((t) => addRef(t.imageUrl));
        else if (b.type === 'gallery') b.items.forEach((it) => addRef(it.url));
      }
    }
    return map;
  }, [db.pages]);

  const filteredAssets = useMemo(() => {
    const q = mediaSearch.trim().toLowerCase();
    return assets.filter((a) => {
      if (mediaFilter === 'physical' && a.isPlaceholder) return false;
      if (mediaFilter === 'temp' && !a.isPlaceholder) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.filename.toLowerCase().includes(q) ||
        a.url.toLowerCase().includes(q)
      );
    });
  }, [assets, mediaFilter, mediaSearch]);

  const filteredPages = useMemo(() => {
    const q = pageSearch.trim().toLowerCase();
    return db.pages.filter((p) => {
      if (pageStatusFilter !== 'all' && p.status !== pageStatusFilter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        p.categories.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [db.pages, pageSearch, pageStatusFilter]);

  const handleSelectUploadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      flashStatus('Bitte wähle eine gültige Bilddatei.');
      return;
    }
    if (file.size > 4_000_000) {
      flashStatus('Datei darf maximal 4 MB groß sein.');
      return;
    }
    setPendingFilename(file.name);
    setPendingMime(file.type);
    setPendingSize(file.size);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPendingDataUrl(reader.result);
        if (!uploadTitle.trim()) {
          setUploadTitle(file.name.replace(/\.[^.]+$/, ''));
        }
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePhysicalUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingDataUrl) {
      flashStatus('Bitte zuerst eine Bilddatei auswählen.');
      return;
    }
    setIsUploading(true);
    const res = await uploadMediaAsset({
      title: uploadTitle.trim() || 'Archiv-Upload',
      caption: uploadCaption.trim() || undefined,
      urlOrDataUrl: pendingDataUrl,
      filename: pendingFilename,
      mimeType: pendingMime,
      fileSizeBytes: pendingSize,
      category: uploadCategory,
      uploadedBy: user?.username || 'Admin',
      token,
    });
    await refreshMedia();
    setIsUploading(false);
    setPendingDataUrl('');
    setPendingFilename('');
    setUploadTitle('');
    setUploadCaption('');
    if (imageFileInputRef.current) imageFileInputRef.current.value = '';
    flashStatus(
      res.storedOnServer
        ? `Bild physisch im Server-/PC-Ordner (${res.asset.filename}) gespeichert.`
        : 'Bild lokal im Browser-Archiv gespeichert.'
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

  const handleSaveSiteConfig = () => {
    onUpdateSiteConfig(siteDraft);
    flashStatus('Startseite, Kristalle & Header-Navigation gespeichert.');
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Top Bar */}
      <div className="aap-top-accent aap-shadow-panel flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#131110]/95 p-6">
        <div>
          <span className="block text-[11px] font-semibold tracking-[0.24em] uppercase text-[#5CD62E]">
            Admin-Kommandozentrale · {user?.username}
          </span>
          <h1 className="mt-1 font-display italic text-3xl font-semibold text-[#F2EDE8] sm:text-4xl">
            Lager, Seiten &amp; Navigation verwalten
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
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
      {statusMessage && (
        <div className="flex items-center justify-between rounded-xl border border-[#4AB91E]/50 bg-[#4AB91E]/15 px-4 py-3 text-xs font-semibold text-[#5CD62E]">
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-white/70 hover:text-white cursor-pointer"
          >
            OK
          </button>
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

      {/* TAB 1: PHYSICAL STORAGE & MEDIA */}
      {activeTab === 'storage' && (
        <div className="space-y-6">
          {/* Physical Storage Telemetry Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="aap-shadow-panel rounded-2xl bg-[#131110]/95 p-5">
              <div className="flex items-center justify-between text-xs text-[#F2EDE8]/55">
                <span>Speichermodus</span>
                <Database className="h-4 w-4 text-[#4AB91E]" />
              </div>
              <p className="mt-2 font-display italic text-xl font-semibold text-[#F2EDE8]">
                {serverStorageConnected ? 'Physisch (PC / Server)' : 'Browser-Lokal'}
              </p>
              <p className="mt-1 font-mono text-[11px] text-[#5CD62E]">
                {serverStats?.dataDirLabel || 'data/wiki-db.json'}
              </p>
            </div>

            <div className="aap-shadow-panel rounded-2xl bg-[#131110]/95 p-5">
              <div className="flex items-center justify-between text-xs text-[#F2EDE8]/55">
                <span>Seiten-Datenbank</span>
                <FileText className="h-4 w-4 text-[#F0715E]" />
              </div>
              <p className="mt-2 font-display italic text-xl font-semibold text-[#F2EDE8] tabular-nums">
                {db.pages.length} Seiten
              </p>
              <p className="mt-1 text-[11px] text-[#F2EDE8]/55 tabular-nums">
                Dateigröße: {formatBytes(serverStats?.wikiFileBytes || 0)}
              </p>
            </div>

            <div className="aap-shadow-panel rounded-2xl bg-[#131110]/95 p-5">
              <div className="flex items-center justify-between text-xs text-[#F2EDE8]/55">
                <span>Eigene Bild-Dateien</span>
                <FolderOpen className="h-4 w-4 text-[#4AB91E]" />
              </div>
              <p className="mt-2 font-display italic text-xl font-semibold text-[#F2EDE8] tabular-nums">
                {assets.filter((a) => !a.isPlaceholder).length} Dateien
              </p>
              <p className="mt-1 font-mono text-[11px] text-[#F2EDE8]/55">
                {serverStats?.uploadsDirLabel || 'data/uploads/'} ·{' '}
                {formatBytes(serverStats?.physicalMediaBytes || 0)}
              </p>
            </div>

            <div className="aap-shadow-panel rounded-2xl bg-[#131110]/95 p-5">
              <div className="flex items-center justify-between text-xs text-[#F2EDE8]/55">
                <span>Backup &amp; Archiv</span>
                <Download className="h-4 w-4 text-[#F2EDE8]/65" />
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onExportArchive}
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
                    reader.onload = () => {
                      if (typeof reader.result === 'string') {
                        const ok = onImportArchive(reader.result);
                        flashStatus(
                          ok
                            ? 'JSON-Archiv importiert und gespeichert.'
                            : 'Ungültige JSON-Datei.'
                        );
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

          {/* Direct Physical Image Upload Form */}
          <form
            onSubmit={handlePhysicalUploadSubmit}
            className="aap-shadow-panel rounded-2xl bg-[#131110]/95 p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display italic text-2xl font-semibold text-[#F2EDE8]">
                  Neues Bild direkt im Ordner speichern
                </h2>
                <p className="text-xs text-[#F2EDE8]/60 mt-0.5">
                  Dateien bis 4 MB (PNG, JPG, WebP, GIF, SVG) werden physisch unter{' '}
                  <code className="text-[#5CD62E]">data/uploads/</code> abgelegt.
                </p>
              </div>
              <button
                type="button"
                onClick={refreshMedia}
                className="aap-shadow-control inline-flex items-center gap-1.5 rounded-lg bg-[#0A0908] px-3 py-1.5 text-xs text-[#F2EDE8]/75 hover:text-white cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Aktualisieren</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#F2EDE8]/55">
                  Titel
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
                  <option value="map">Karten</option>
                  <option value="misc">Banner / Sonstiges</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#F2EDE8]/55">
                  Bildunterschrift (optional)
                </label>
                <input
                  type="text"
                  value={uploadCaption}
                  onChange={(e) => setUploadCaption(e.target.value)}
                  placeholder="Kurze Notiz…"
                  className="aap-shadow-inset w-full rounded-xl bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8] focus:border-[#4AB91E] focus:outline-none"
                />
              </div>

              <div className="flex items-end gap-2">
                <input
                  ref={imageFileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleSelectUploadFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => imageFileInputRef.current?.click()}
                  className="flex-1 rounded-xl border border-dashed border-[#4AB91E]/50 bg-[#0A0908] px-3 py-2 text-xs font-medium text-[#5CD62E] hover:bg-[#4AB91E]/10 truncate cursor-pointer"
                >
                  {pendingFilename || 'Datei wählen…'}
                </button>
                <button
                  type="submit"
                  disabled={isUploading || !pendingDataUrl}
                  className="aap-gradient-bg aap-shadow-control inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>{isUploading ? 'Speichert…' : 'Ablage'}</span>
                </button>
              </div>
            </div>
          </form>

          {/* Asset Inventory Grid */}
          <div className="aap-shadow-panel rounded-2xl bg-[#131110]/95 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="aap-shadow-inset flex items-center gap-1 rounded-xl bg-[#0A0908] p-1">
                {(
                  [
                    ['all', 'Alle'],
                    ['physical', 'Eigene Dateien'],
                    ['temp', 'Temp-Artworks'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setMediaFilter(key)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                      mediaFilter === key
                        ? 'aap-gradient-bg text-white'
                        : 'text-[#F2EDE8]/65 hover:text-[#F2EDE8]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#F2EDE8]/45" />
                <input
                  type="search"
                  value={mediaSearch}
                  onChange={(e) => setMediaSearch(e.target.value)}
                  placeholder="Dateiname oder Titel suchen…"
                  className="aap-shadow-inset w-full rounded-full bg-[#0A0908] py-1.5 pr-4 pl-8 text-xs text-[#F2EDE8] focus:border-[#4AB91E] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredAssets.map((asset) => {
                const usedIn = mediaUsageMap.get(asset.url) || [];
                return (
                  <div
                    key={asset.id}
                    className="aap-shadow-panel flex gap-3.5 rounded-xl bg-[#0A0908]/90 p-3"
                  >
                    <div className="aap-shadow-inset h-24 w-20 shrink-0 overflow-hidden rounded-lg bg-[#131110]">
                      <img
                        src={withBasePath(asset.url)}
                        alt={asset.title}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    </div>

                    <div className="min-w-0 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <p className="truncate text-xs font-semibold text-[#F2EDE8]">
                            {asset.title}
                          </p>
                          <span
                            className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                              asset.isPlaceholder
                                ? 'bg-[#C4170A]/20 text-[#F0715E]'
                                : 'bg-[#4AB91E]/20 text-[#5CD62E]'
                            }`}
                          >
                            {asset.isPlaceholder ? 'TEMP' : 'LOKAL'}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate font-mono text-[10px] text-[#F2EDE8]/45">
                          {asset.filename}
                          {asset.fileSizeBytes ? ` · ${formatBytes(asset.fileSizeBytes)}` : ''}
                        </p>
                        <p className="mt-1 truncate text-[11px] text-[#F2EDE8]/60">
                          {usedIn.length > 0
                            ? `Verwendet in: ${usedIn.join(', ')}`
                            : 'Noch nicht verknüpft'}
                        </p>
                      </div>

                      <div className="mt-2 flex items-center gap-1.5">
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

                        {!asset.isPlaceholder && (
                          confirmDeleteAsset === asset.id ? (
                            <button
                              type="button"
                              onClick={async () => {
                                await removeMediaAsset(asset.id, token);
                                await refreshMedia();
                                setConfirmDeleteAsset(null);
                                flashStatus(`Datei ${asset.filename} gelöscht.`);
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
              <div className="relative w-64">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#F2EDE8]/45" />
                <input
                  type="search"
                  value={pageSearch}
                  onChange={(e) => setPageSearch(e.target.value)}
                  placeholder="Seite oder Slug suchen…"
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
            {filteredPages.map((p) => (
              <div
                key={p.slug}
                className="flex flex-wrap items-center justify-between gap-4 p-4 hover:bg-white/[0.02]"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display italic text-lg font-semibold text-[#F2EDE8]">
                      {p.title}
                    </span>
                    <span className="text-[11px] text-[#F2EDE8]/50">
                      {PAGE_TYPE_LABEL[p.pageType]}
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
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: HEADER NAVIGATION MANAGEMENT */}
      {activeTab === 'header' && (
        <div className="aap-shadow-panel rounded-2xl bg-[#131110]/95 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/80 pb-4">
            <div>
              <h2 className="font-display italic text-2xl font-semibold text-[#F2EDE8]">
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
                onClick={handleSaveSiteConfig}
                className="aap-gradient-bg aap-shadow-control inline-flex items-center gap-1.5 rounded-full px-5 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" /> Speichern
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
                    placeholder="Menüname…"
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
                    onChange={(e) =>
                      updateHeaderMenu(menu.id, (m) => ({
                        ...m,
                        source: e.target.value as HeaderNavDropdown['source'],
                        customItems:
                          e.target.value === 'custom' && (!m.customItems || m.customItems.length === 0)
                            ? [
                                {
                                  id: uid('link'),
                                  label: 'Alle Artikel',
                                  targetType: 'view',
                                  targetValue: 'articles',
                                },
                              ]
                            : m.customItems,
                      }))
                    }
                    className="aap-shadow-inset rounded-lg bg-[#131110] px-2.5 py-1.5 text-xs text-[#F2EDE8]"
                  >
                    <option value="auto-characters">Auto: Alle Charaktere</option>
                    <option value="auto-works">Auto: Alle Werke</option>
                    <option value="auto-world">Auto: Welt &amp; Systeme</option>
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
                          placeholder="Link-Text…"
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

      {/* TAB 4: FRONTPAGE & CRYSTAL NAVIGATION */}
      {activeTab === 'frontpage' && (
        <div className="space-y-6">
          <div className="aap-shadow-panel rounded-2xl bg-[#131110]/95 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/80 pb-4">
              <div>
                <h2 className="font-display italic text-2xl font-semibold text-[#F2EDE8]">
                  Startseite &amp; Theme-Verlauf
                </h2>
                <p className="text-xs text-[#F2EDE8]/60 mt-0.5">
                  Texte, Hintergrundbild und den dunklen Grün-Rot-Verlauf der Startseite anpassen.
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
                  onChange={(e) =>
                    setSiteDraft((p) => ({ ...p, heroKicker: e.target.value }))
                  }
                  className="aap-shadow-inset w-full rounded-xl bg-[#0A0908] px-3.5 py-2 text-xs text-[#F2EDE8]"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#F2EDE8]/55">
                  Spotlight-Artikel auf Startseite
                </label>
                <select
                  value={siteDraft.spotlightSlug}
                  onChange={(e) =>
                    setSiteDraft((p) => ({ ...p, spotlightSlug: e.target.value }))
                  }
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
                  onChange={(e) =>
                    setSiteDraft((p) => ({ ...p, heroHeadline: e.target.value }))
                  }
                  className="aap-shadow-inset w-full rounded-xl bg-[#0A0908] px-3.5 py-2 text-xs text-[#F2EDE8]"
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#F2EDE8]/55">
                  Untertitel
                </label>
                <textarea
                  rows={2}
                  value={siteDraft.heroSubheadline}
                  onChange={(e) =>
                    setSiteDraft((p) => ({ ...p, heroSubheadline: e.target.value }))
                  }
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
                    onChange={(e) =>
                      setSiteDraft((p) => ({ ...p, gradientPrimary: e.target.value }))
                    }
                    className="aap-shadow-control h-9 w-12 rounded bg-[#0A0908] p-0.5 cursor-pointer"
                  />
                  <input
                    type="text"
                    value={siteDraft.gradientPrimary}
                    onChange={(e) =>
                      setSiteDraft((p) => ({ ...p, gradientPrimary: e.target.value }))
                    }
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
                      setSiteDraft((p) => ({
                        ...p,
                        gradientSecondary: e.target.value,
                      }))
                    }
                    className="aap-shadow-control h-9 w-12 rounded bg-[#0A0908] p-0.5 cursor-pointer"
                  />
                  <input
                    type="text"
                    value={siteDraft.gradientSecondary}
                    onChange={(e) =>
                      setSiteDraft((p) => ({
                        ...p,
                        gradientSecondary: e.target.value,
                      }))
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

          {/* Crystal Navigation Nodes Editor */}
          <div className="aap-shadow-panel rounded-2xl bg-[#131110]/95 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/80 pb-4">
              <div>
                <h2 className="font-display italic text-2xl font-semibold text-[#F2EDE8]">
                  Universum-Kristalle (Startseiten-Navigation)
                </h2>
                <p className="text-xs text-[#F2EDE8]/60 mt-0.5">
                  Jeder Kristall führt direkt zu Handlung, Werken, Timeline, Charakteren oder neuen Seiten.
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
                      placeholder="Kristall-Titel…"
                      className="aap-shadow-inset rounded-lg bg-[#131110] px-2.5 py-1.5 text-xs font-semibold text-[#F2EDE8]"
                    />
                    <input
                      type="text"
                      value={crys.badge || ''}
                      onChange={(e) =>
                        updateCrystal(crys.id, (c) => ({ ...c, badge: e.target.value }))
                      }
                      placeholder="Label (z. B. Kanon / Im Aufbau)…"
                      className="aap-shadow-inset rounded-lg bg-[#131110] px-2.5 py-1.5 text-xs text-[#F2EDE8]"
                    />
                  </div>

                  <input
                    type="text"
                    value={crys.subtitle}
                    onChange={(e) =>
                      updateCrystal(crys.id, (c) => ({ ...c, subtitle: e.target.value }))
                    }
                    placeholder="Kurzer Beschreibungstext…"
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
        selectedUrl={siteDraft.heroBackdropUrl}
        onClose={() => setHeroMediaPickerOpen(false)}
        onSelect={(asset) => {
          setSiteDraft((prev) => ({ ...prev, heroBackdropUrl: asset.url }));
        }}
      />
    </div>
  );
}
