'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  CommandCenterPresence,
  CrystalPortalNode,
  HeaderNavDropdown,
  HeaderNavIcon,
  HeaderNavLinkItem,
  HotspotMap,
  LoreRelation,
  PageEditPresence,
  PageTypeDefinition,
  SiteConfig,
  WikiCategory,
  WikiDatabase,
  WikiPage,
  WikiPageBackground,
  WikiPageColorScheme,
  WikiPageType,
  WikiPatchOperation,
  WikiRevision,
  WikiTimeline,
} from '@/types/wiki';
import { withBasePath } from '@/lib/assets';
import { slugifyTitle } from '@/lib/slug';
import { SEED_WIKI_DATA } from '@/lib/seed-data';
import { LocalStorageAdapter } from '@/lib/storage/adapter';
import { loadMediaAssets } from '@/lib/storage/media-store';
import {
  DEFAULT_APP_VERSION,
  getPageTypeLabel,
  resolvePageTypes,
  resolveSiteConfig,
} from '@/lib/site-config';
import { FrontPageView } from './FrontPageView';
import { ArticleReader } from './ArticleReader';
import { BlockEditor } from './BlockEditor';
import { CategoriesView } from './CategoriesView';
import { HotspotMapView } from './HotspotMapView';
import { LoreGraphView } from './LoreGraphView';
import { TimelineView } from './TimelineView';
import { MemberLoginModal } from './MemberLoginModal';
import { CommandCenterTab, CommandCenterView } from './CommandCenterView';
import { useWikiAuth, WikiAuthProvider } from '@/lib/auth-context';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  Clock,
  Compass,
  ExternalLink,
  Film,
  FolderTree,
  Globe,
  HardDrive,
  MapPin,
  Menu,
  Network,
  Pencil,
  Plus,
  Search,
  Shield,
  Sparkles,
  User,
  Users,
  X,
} from 'lucide-react';

interface WikiShellProps {
  initialDb: WikiDatabase;
}

type ActiveView =
  | 'home'
  | 'articles'
  | 'article'
  | 'editor'
  | 'categories'
  | 'map'
  | 'graph'
  | 'timeline'
  | 'command';

const URL_NAVIGABLE_VIEWS: ReadonlySet<ActiveView> = new Set([
  'home',
  'articles',
  'article',
  'categories',
  'map',
  'graph',
  'timeline',
  'command',
]);

function findPageBySlugOrAlias(pages: WikiPage[], rawSlug?: string | null): WikiPage | undefined {
  if (!rawSlug) return undefined;
  const direct = pages.find((p) => p.slug === rawSlug);
  if (direct) return direct;
  const normalized = slugifyTitle(rawSlug);
  if (!normalized) return undefined;
  return pages.find(
    (p) => slugifyTitle(p.slug) === normalized || slugifyTitle(p.title) === normalized
  );
}

interface ServerStatsState {
  dataDirLabel: string;
  uploadsDirLabel: string;
  wikiFileExists: boolean;
  wikiFileBytes: number;
  physicalMediaCount: number;
  physicalMediaBytes: number;
  seedMediaCount: number;
  pageCount: number;
}

const storageAdapter = new LocalStorageAdapter();
const VISITOR_ID_STORAGE_KEY = 'aap_visitor_id_v1';

function getArticleCardImage(page: WikiPage): string | undefined {
  if (page.featuredImage) return page.featuredImage;
  for (const block of page.blocks) {
    if (block.type === 'infobox' && block.tabs?.[0]?.imageUrl) {
      return block.tabs[0].imageUrl;
    }
    if (block.type === 'image' && block.url) {
      return block.url;
    }
  }
  return undefined;
}

function getOrCreateVisitorId(): string {
  if (typeof window === 'undefined') return 'server-visitor';
  try {
    const existing = window.localStorage.getItem(VISITOR_ID_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9._-]{4,80}$/.test(existing)) {
      return existing;
    }
    const fresh = `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(VISITOR_ID_STORAGE_KEY, fresh);
    return fresh;
  } catch {
    return 'local-visitor';
  }
}

function getOrCreateClientSessionId(): string {
  if (typeof window === 'undefined') return 'server-tab';
  try {
    const key = 'aap_client_tab_id_v1';
    const existing = window.sessionStorage.getItem(key);
    if (existing && /^[a-zA-Z0-9._-]{4,80}$/.test(existing)) {
      return existing;
    }
    const fresh = `tab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    window.sessionStorage.setItem(key, fresh);
    return fresh;
  } catch {
    return `tab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }
}

function buildGradientCss(bg: WikiPageBackground): string {
  const c1 = bg.color || '#250D0B';
  const c2 = bg.secondaryColor || '#0E1A0D';
  switch (bg.gradientVariant) {
    case 'diagonal-split':
      return `linear-gradient(135deg, ${c1} 0%, ${c1} 38%, #0A0908 50%, ${c2} 62%, ${c2} 100%)`;
    case 'conic-vortex':
      return `conic-gradient(from 140deg at 50% 35%, ${c1} 0deg, #0A0908 95deg, ${c2} 195deg, #16100C 285deg, ${c1} 360deg)`;
    case 'mesh-duo':
      return `radial-gradient(circle at 12% 18%, ${c1}E6 0%, transparent 48%), radial-gradient(circle at 88% 22%, ${c2}E6 0%, transparent 48%), radial-gradient(circle at 74% 82%, ${c1}99 0%, transparent 52%), radial-gradient(circle at 22% 84%, ${c2}AA 0%, transparent 52%), #0A0908`;
    case 'aurora-waves':
      return `linear-gradient(125deg, ${c1}C8 0%, transparent 46%), linear-gradient(235deg, ${c2}D4 0%, transparent 52%), radial-gradient(ellipse at 50% 0%, ${c1}88 0%, transparent 72%), #0A0908`;
    case 'duotone-horizon':
      return `linear-gradient(180deg, ${c1} 0%, #110E0C 48%, ${c2} 100%)`;
    default:
      return `radial-gradient(ellipse at 20% 18%, ${c1} 0%, transparent 62%), radial-gradient(ellipse at 82% 28%, ${c2} 0%, transparent 60%), linear-gradient(180deg, ${c1}88 0%, #0A0908 78%)`;
  }
}

function buildPatternStyle(bg: WikiPageBackground): React.CSSProperties | undefined {
  if (!bg.pattern || bg.pattern === 'none') return undefined;
  const opacity = bg.patternOpacity ?? 0.14;
  const c = `rgba(255,255,255,${Math.min(0.45, Math.max(0.04, opacity))})`;
  switch (bg.pattern) {
    case 'dots':
      return {
        backgroundImage: `radial-gradient(${c} 1.25px, transparent 1.25px)`,
        backgroundSize: '20px 20px',
      };
    case 'grid':
      return {
        backgroundImage: `linear-gradient(to right, ${c} 1px, transparent 1px), linear-gradient(to bottom, ${c} 1px, transparent 1px)`,
        backgroundSize: '28px 28px',
      };
    case 'diagonal-stripes':
      return {
        backgroundImage: `repeating-linear-gradient(45deg, ${c} 0, ${c} 1px, transparent 1px, transparent 14px)`,
      };
    case 'hex':
      return {
        backgroundImage: `radial-gradient(${c} 1px, transparent 1px), radial-gradient(${c} 1px, transparent 1px)`,
        backgroundSize: '24px 42px',
        backgroundPosition: '0 0, 12px 21px',
      };
    default:
      return undefined;
  }
}

function pickRandomWikiPage(pages: WikiPage[], currentSlug: string): WikiPage | undefined {
  if (pages.length === 0) return undefined;
  const pool = pages.filter((p) => p.slug !== currentSlug);
  const candidates = pool.length > 0 ? pool : pages;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

function buildBlankWikiPage(presetTitle = '', presetCategory?: string): WikiPage {
  const cleanTitle = presetTitle.trim();
  const stamp = Date.now().toString(36);
  return {
    id: `page-${stamp}`,
    slug: cleanTitle ? slugifyTitle(cleanTitle) : '',
    title: cleanTitle,
    subtitle: '',
    summary: '',
    pageType: 'character',
    categories: presetCategory ? [presetCategory] : ['Eigen'],
    featuredImage: '/temp/temp-rodriguez-haupt.svg',
    status: 'published',
    background: { mode: 'default' },
    blocks: [
      {
        id: `h-${stamp}`,
        type: 'heading',
        level: 2,
        text: 'Allgemein',
      },
      {
        id: `p-${stamp}`,
        type: 'paragraph',
        text: '',
      },
    ],
    updatedAt: new Date().toISOString(),
    revisions: [],
  };
}

function NavMenuIcon({ icon, className }: { icon: HeaderNavIcon; className?: string }) {
  switch (icon) {
    case 'users':
      return <Users className={className} />;
    case 'film':
      return <Film className={className} />;
    case 'globe':
      return <Globe className={className} />;
    case 'map':
      return <MapPin className={className} />;
    case 'network':
      return <Network className={className} />;
    case 'book':
      return <BookOpen className={className} />;
    case 'sparkles':
      return <Sparkles className={className} />;
    default:
      return <Compass className={className} />;
  }
}

function WikiShellInner({ initialDb }: WikiShellProps) {
  const { user, token, isLoggedIn, sessionChecked, role, canEdit, canCreate } = useWikiAuth();
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [db, setDb] = useState<WikiDatabase>(initialDb);
  const dbRef = useRef<WikiDatabase>(initialDb);
  const persistQueueRef = useRef<Promise<void>>(Promise.resolve());
  const inFlightWritesRef = useRef(0);
  const [visitorId] = useState<string>(() => getOrCreateVisitorId());
  const [clientSessionId] = useState<string>(() => getOrCreateClientSessionId());
  const [pageLocks, setPageLocks] = useState<PageEditPresence[]>([]);
  const [commandAdmins, setCommandAdmins] = useState<CommandCenterPresence[]>([]);

  const [activeSlug, setActiveSlug] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const p = params.get('page');
      if (p) return p;
    }
    return initialDb.pages[0]?.slug || 'rodriguez-sanchez';
  });
  const [recommendationNonce, setRecommendationNonce] = useState(0);

  const [view, setView] = useState<ActiveView>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('page')) return 'article';
      const v = params.get('view') as ActiveView | null;
      if (v && URL_NAVIGABLE_VIEWS.has(v)) return v;
    }
    return 'home';
  });

  // Guests only see published articles; logged-in collective admins see drafts as well
  const visiblePages = useMemo(() => {
    if (isLoggedIn) return db.pages;
    return db.pages.filter((p) => p.status === 'published');
  }, [db.pages, isLoggedIn]);

  const activePage = useMemo(
    () => findPageBySlugOrAlias(visiblePages, activeSlug) || visiblePages[0],
    [visiblePages, activeSlug]
  );

  const [commandTab, setCommandTab] = useState<CommandCenterTab>('storage');
  const [serverStorageConnected, setServerStorageConnected] = useState(false);
  const [dbHydrated, setDbHydrated] = useState(false);
  const [serverStats, setServerStats] = useState<ServerStatsState | null>(null);

  const [editingDraft, setEditingDraft] = useState<{
    page: WikiPage;
    isNew: boolean;
  } | null>(null);
  const [previewBackground, setPreviewBackground] = useState<
    WikiPageBackground | undefined
  >(undefined);
  const [previewColorScheme, setPreviewColorScheme] = useState<
    WikiPageColorScheme | undefined
  >(undefined);
  const [noticeBanner, setNoticeBanner] = useState<string | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<string | undefined>(undefined);
  const [graphCategoryFilter, setGraphCategoryFilter] = useState<string>('all');
  const [articleFilter, setArticleFilter] = useState<'all' | WikiPageType>('all');
  const [articleSort, setArticleSort] = useState<'alpha' | 'newest'>('alpha');
  const [articleSearch, setArticleSearch] = useState('');
  const [globalQuery, setGlobalQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [openNavPopup, setOpenNavPopup] = useState<{
    menu: HeaderNavDropdown;
    top: number;
    left: number;
  } | null>(null);
  const [theaterMode, setTheaterMode] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [legalModal, setLegalModal] = useState<'impressum' | 'datenschutz' | null>(
    null
  );

  const navRef = useRef<HTMLDivElement>(null);
  const navPopupRef = useRef<HTMLDivElement>(null);
  const navPopupScrollYRef = useRef<number>(0);
  const searchRef = useRef<HTMLDivElement>(null);

  const showToast = useCallback((msg: string) => {
    setNoticeBanner(msg);
    setTimeout(() => {
      setNoticeBanner((cur) => (cur === msg ? null : cur));
    }, 3800);
  }, []);

  const resolvedSiteConfig = useMemo(
    () => resolveSiteConfig(db.siteConfig),
    [db.siteConfig]
  );

  const fetchLatestServerDb = useCallback(async (): Promise<boolean> => {
    if (inFlightWritesRef.current > 0) return false;
    try {
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(withBasePath('/api/wiki'), {
        headers,
        credentials: 'include',
        cache: 'no-store',
      });
      if (res.ok) {
        const data = (await res.json()) as {
          serverStorageAvailable?: boolean;
          db?: WikiDatabase;
          storageStats?: ServerStatsState;
        };
        if (
          inFlightWritesRef.current === 0 &&
          data.serverStorageAvailable &&
          data.db &&
          Array.isArray(data.db.pages)
        ) {
          dbRef.current = data.db;
          setDb(data.db);
          setServerStorageConnected(true);
          if (data.storageStats) setServerStats(data.storageStats);
          return true;
        }
      }
    } catch {
      // Static export or offline
    }
    return false;
  }, [token]);

  const refreshPresence = useCallback(async () => {
    try {
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(
        withBasePath(`/api/wiki/presence?sessionId=${encodeURIComponent(clientSessionId)}`),
        {
          headers,
          credentials: 'include',
          cache: 'no-store',
        }
      );
      if (!res.ok) return;
      const data = (await res.json()) as {
        available?: boolean;
        pageLocks?: PageEditPresence[];
        commandAdmins?: CommandCenterPresence[];
      };
      if (data.available) {
        setPageLocks(Array.isArray(data.pageLocks) ? data.pageLocks : []);
        setCommandAdmins(Array.isArray(data.commandAdmins) ? data.commandAdmins : []);
      }
    } catch {
      // Ignore in static export or offline mode
    }
  }, [token, clientSessionId]);

  // Hydrate from server storage (/api/wiki) immediately and again once session auth settles
  useEffect(() => {
    let active = true;
    const load = async () => {
      const loadedFromServer = await fetchLatestServerDb();
      if (!active) return;
      if (loadedFromServer) {
        if (sessionChecked) setDbHydrated(true);
        return;
      }

      const localLoaded = await storageAdapter.loadDatabase();
      if (active && localLoaded && Array.isArray(localLoaded.pages) && localLoaded.pages.length > 0) {
        dbRef.current = localLoaded;
        setDb(localLoaded);
      }
      if (active && sessionChecked) {
        setDbHydrated(true);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [fetchLatestServerDb, isLoggedIn, sessionChecked]);

  // Background multi-admin sync + presence polling
  useEffect(() => {
    let active = true;
    const pollPresence = async () => {
      try {
        const headers: Record<string, string> = {};
        if (token) headers.Authorization = `Bearer ${token}`;
        const res = await fetch(
          withBasePath(`/api/wiki/presence?sessionId=${encodeURIComponent(clientSessionId)}`),
          {
            headers,
            credentials: 'include',
            cache: 'no-store',
          }
        );
        if (!active || !res.ok) return;
        const data = (await res.json()) as {
          available?: boolean;
          pageLocks?: PageEditPresence[];
          commandAdmins?: CommandCenterPresence[];
        };
        if (active && data.available) {
          setPageLocks(Array.isArray(data.pageLocks) ? data.pageLocks : []);
          setCommandAdmins(Array.isArray(data.commandAdmins) ? data.commandAdmins : []);
        }
      } catch {
        // Ignore in static export or offline mode
      }
    };

    void pollPresence();
    if (!serverStorageConnected) {
      return () => {
        active = false;
      };
    }

    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      void pollPresence();
      if (view === 'command' || view === 'articles' || view === 'article' || view === 'categories') {
        void fetchLatestServerDb();
      }
    }, 10000);

    const handleFocus = () => {
      void pollPresence();
      void fetchLatestServerDb();
    };
    window.addEventListener('focus', handleFocus);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('focus', handleFocus);
    };
  }, [serverStorageConnected, view, token, clientSessionId, fetchLatestServerDb]);

  // Active editor page lock heartbeat + release on exit
  useEffect(() => {
    if (!serverStorageConnected || !isLoggedIn || !canEdit || view !== 'editor' || !editingDraft) {
      return;
    }
    const targetPageId = editingDraft.page.id;
    const targetSlug = editingDraft.page.slug || editingDraft.page.id;

    const sendPresence = (action: 'heartbeat' | 'release', keepalive = false) => {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'AAPWiki',
      };
      if (token) headers.Authorization = `Bearer ${token}`;
      void fetch(withBasePath('/api/wiki/presence'), {
        method: 'POST',
        credentials: 'include',
        headers,
        keepalive,
        body: JSON.stringify({
          action,
          kind: 'page',
          sessionId: clientSessionId,
          pageId: targetPageId,
          slug: targetSlug,
        }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { pageLocks?: PageEditPresence[]; commandAdmins?: CommandCenterPresence[] } | null) => {
          if (data && action === 'heartbeat') {
            if (Array.isArray(data.pageLocks)) setPageLocks(data.pageLocks);
            if (Array.isArray(data.commandAdmins)) setCommandAdmins(data.commandAdmins);
          }
        })
        .catch(() => {});
    };

    sendPresence('heartbeat');
    const hb = window.setInterval(() => sendPresence('heartbeat'), 15000);
    const onUnload = () => sendPresence('release', true);
    window.addEventListener('beforeunload', onUnload);

    return () => {
      window.clearInterval(hb);
      window.removeEventListener('beforeunload', onUnload);
      sendPresence('release', true);
    };
  }, [serverStorageConnected, isLoggedIn, canEdit, view, editingDraft, token, clientSessionId]);

  // Active Command Center admin presence heartbeat + release on exit
  useEffect(() => {
    if (!serverStorageConnected || !isLoggedIn || view !== 'command') {
      return;
    }

    const sendCommandPresence = (action: 'heartbeat' | 'release', keepalive = false) => {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'AAPWiki',
      };
      if (token) headers.Authorization = `Bearer ${token}`;
      void fetch(withBasePath('/api/wiki/presence'), {
        method: 'POST',
        credentials: 'include',
        headers,
        keepalive,
        body: JSON.stringify({
          action,
          kind: 'command',
          sessionId: clientSessionId,
          tab: commandTab,
        }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { pageLocks?: PageEditPresence[]; commandAdmins?: CommandCenterPresence[] } | null) => {
          if (data && action === 'heartbeat') {
            if (Array.isArray(data.pageLocks)) setPageLocks(data.pageLocks);
            if (Array.isArray(data.commandAdmins)) setCommandAdmins(data.commandAdmins);
          }
        })
        .catch(() => {});
    };

    sendCommandPresence('heartbeat');
    const hb = window.setInterval(() => sendCommandPresence('heartbeat'), 15000);
    const onUnload = () => sendCommandPresence('release', true);
    window.addEventListener('beforeunload', onUnload);

    return () => {
      window.clearInterval(hb);
      window.removeEventListener('beforeunload', onUnload);
      sendCommandPresence('release', true);
    };
  }, [serverStorageConnected, isLoggedIn, view, commandTab, token, clientSessionId]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const targetNode = e.target as Node;
      const inNav = navRef.current?.contains(targetNode);
      const inPopup = navPopupRef.current?.contains(targetNode);
      if (!inNav && !inPopup) {
        setOpenNavPopup(null);
      }
      if (searchRef.current && !searchRef.current.contains(targetNode)) {
        setSearchFocused(false);
      }
    };
    const handleDismissPopup = () => {
      if (Math.abs(window.scrollY - navPopupScrollYRef.current) > 18) {
        setOpenNavPopup(null);
      }
    };
    const handleResizeDismiss = () => setOpenNavPopup(null);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenNavPopup(null);
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleDismissPopup, { passive: true });
    window.addEventListener('resize', handleResizeDismiss);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleDismissPopup);
      window.removeEventListener('resize', handleResizeDismiss);
    };
  }, []);

  // Address Bar popstate listener
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      const urlPage = params.get('page');
      const urlView = params.get('view') as ActiveView | null;
      if (urlPage) {
        const found = findPageBySlugOrAlias(visiblePages, urlPage);
        if (found) {
          setActiveSlug(found.slug);
          setView('article');
        } else {
          setView('articles');
        }
      } else if (urlView && URL_NAVIGABLE_VIEWS.has(urlView)) {
        setView(urlView);
      } else {
        setView('home');
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [visiblePages]);

  // Sync address bar URL and title when view or activePage changes
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const baseTitle = 'AAP Kanon Wiki';

    if (view === 'article' && activePage) {
      // Wait for session & server DB hydration before replacing a deep-linked slug (e.g. drafts)
      const exactMatch = Boolean(findPageBySlugOrAlias(visiblePages, activeSlug));
      if (exactMatch || (dbHydrated && sessionChecked)) {
        const pageUrl = `?page=${encodeURIComponent(activePage.slug)}`;
        if (window.location.search !== pageUrl) {
          window.history.pushState({ view: 'article', slug: activePage.slug }, '', pageUrl);
        }
      }
      document.title = `${activePage.title} | ${baseTitle}`;
    } else if (view === 'home') {
      if (window.location.search) {
        window.history.pushState({ view: 'home' }, '', window.location.pathname);
      }
      document.title = `${baseTitle} - ${resolvedSiteConfig.heroSubheadline || 'Austrian Anime Productions Kanon Wiki'}`;
    } else if (view !== 'editor') {
      const viewUrl = `?view=${view}`;
      if (window.location.search !== viewUrl) {
        window.history.pushState({ view }, '', viewUrl);
      }
      const viewTitleMap: Record<string, string> = {
        articles: 'Alle Artikel',
        categories: 'Kategorien & Portale',
        map: 'Interaktive Weltkarte',
        graph: 'Lore-Netzwerk',
        timeline: 'Timeline & Zeitstrahl',
        command: 'Kollektiv-Kommandozentrale',
        editor: 'Artikel-Editor',
      };
      document.title = `${viewTitleMap[view] || view} | ${baseTitle}`;
    } else {
      document.title = `Artikel-Editor | ${baseTitle}`;
    }
  }, [view, activePage, activeSlug, visiblePages, dbHydrated, sessionChecked, resolvedSiteConfig]);

  // Serialized sequential persistence queue prevents stale state overwrites or lost images/revisions
  const persistDb = useCallback(
    async (nextDb: WikiDatabase): Promise<{ ok: boolean; error?: string }> => {
      dbRef.current = nextDb;
      setDb(nextDb);
      void storageAdapter.saveDatabase(nextDb);

      if (!isLoggedIn && !token) {
        if (serverStorageConnected) {
          const msg = 'Bitte zuerst anmelden, um Änderungen auf dem Server zu speichern.';
          showToast(msg);
          return { ok: false, error: msg };
        }
        return { ok: true };
      }

      inFlightWritesRef.current += 1;
      let outcome: { ok: boolean; error?: string } = { ok: true };
      const nextJob = persistQueueRef.current.then(async () => {
        try {
          const headers: Record<string, string> = {
            'Content-Type': 'application/json',
            'X-Requested-With': 'AAPWiki',
          };
          if (token) headers.Authorization = `Bearer ${token}`;

          const res = await fetch(withBasePath('/api/wiki'), {
            method: 'PUT',
            credentials: 'include',
            headers,
            body: JSON.stringify({ db: nextDb }),
          });

          if (!res.ok) {
            const errData = (await res.json().catch(() => null)) as { error?: string } | null;
            const errMsg =
              errData?.error || 'Warnung: Server-Speicherung fehlgeschlagen (Bitte Login prüfen).';
            showToast(errMsg);
            outcome = { ok: false, error: errMsg };
            return;
          }
          const data = (await res.json()) as {
            db?: WikiDatabase;
            storageStats?: ServerStatsState;
          };
          setServerStorageConnected(true);
          if (data.storageStats) setServerStats(data.storageStats);
          if (inFlightWritesRef.current <= 1 && data.db) {
            dbRef.current = data.db;
            setDb(data.db);
          }
          outcome = { ok: true };
        } catch {
          if (serverStorageConnected) {
            const errMsg = 'Server nicht erreichbar: Änderungen konnten nicht auf dem Server gespeichert werden.';
            showToast(errMsg);
            outcome = { ok: false, error: errMsg };
          } else {
            // Static export fallback
            outcome = { ok: true };
          }
        } finally {
          inFlightWritesRef.current = Math.max(0, inFlightWritesRef.current - 1);
        }
      });
      persistQueueRef.current = nextJob;
      await nextJob;
      return outcome;
    },
    [isLoggedIn, token, serverStorageConnected, showToast]
  );

  // Atomic section-level mutation: merges directly against the latest server state so multiple admins never overwrite each other
  const mutateServerDb = useCallback(
    async (
      op: WikiPatchOperation,
      optimisticDb: WikiDatabase
    ): Promise<{ ok: boolean; error?: string; db?: WikiDatabase }> => {
      dbRef.current = optimisticDb;
      setDb(optimisticDb);
      void storageAdapter.saveDatabase(optimisticDb);

      if (!isLoggedIn && !token) {
        if (serverStorageConnected) {
          const msg = 'Bitte zuerst anmelden, um Änderungen auf dem Server zu speichern.';
          showToast(msg);
          return { ok: false, error: msg };
        }
        return { ok: true, db: optimisticDb };
      }

      inFlightWritesRef.current += 1;
      let outcome: { ok: boolean; error?: string; db?: WikiDatabase } = {
        ok: true,
        db: optimisticDb,
      };

      const nextJob = persistQueueRef.current.then(async () => {
        try {
          const headers: Record<string, string> = {
            'Content-Type': 'application/json',
            'X-Requested-With': 'AAPWiki',
          };
          if (token) headers.Authorization = `Bearer ${token}`;

          const res = await fetch(withBasePath('/api/wiki'), {
            method: 'PATCH',
            credentials: 'include',
            headers,
            body: JSON.stringify({ op }),
          });

          if (!res.ok) {
            const errData = (await res.json().catch(() => null)) as { error?: string } | null;
            const errMsg =
              errData?.error || 'Warnung: Server-Speicherung fehlgeschlagen (Bitte Login prüfen).';
            showToast(errMsg);
            outcome = { ok: false, error: errMsg };
            return;
          }

          const data = (await res.json()) as {
            db?: WikiDatabase;
            storageStats?: ServerStatsState;
          };
          setServerStorageConnected(true);
          if (data.storageStats) setServerStats(data.storageStats);
          if (data.db) {
            if (inFlightWritesRef.current <= 1) {
              dbRef.current = data.db;
              setDb(data.db);
              void storageAdapter.saveDatabase(data.db);
            }
            outcome = { ok: true, db: data.db };
          } else {
            outcome = { ok: true, db: optimisticDb };
          }
        } catch {
          if (serverStorageConnected) {
            const errMsg = 'Server nicht erreichbar: Änderungen konnten nicht auf dem Server gespeichert werden.';
            showToast(errMsg);
            outcome = { ok: false, error: errMsg };
          } else {
            outcome = { ok: true, db: optimisticDb };
          }
        } finally {
          inFlightWritesRef.current = Math.max(0, inFlightWritesRef.current - 1);
        }
      });
      persistQueueRef.current = nextJob;
      await nextJob;
      return outcome;
    },
    [isLoggedIn, token, serverStorageConnected, showToast]
  );

  // Flame toggle: 1x per user or visitor per page
  const activeFlameVoterKey = useMemo(() => {
    if (isLoggedIn && user) {
      return `user:${user.username.toLowerCase()}`;
    }
    return `visitor:${visitorId}`;
  }, [isLoggedIn, user, visitorId]);

  const handleFlamePage = async (
    slug: string
  ): Promise<{ flames: number; hasFlamed: boolean }> => {
    const currentPage = dbRef.current.pages.find((p) => p.slug === slug);
    const currentList = Array.isArray(currentPage?.flamedBy) ? currentPage.flamedBy : [];
    const currentlyFlamed = currentList.includes(activeFlameVoterKey);
    const optimisticFlames = currentlyFlamed
      ? Math.max(0, (currentPage?.flames || 0) - 1)
      : (currentPage?.flames || 0) + 1;

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'AAPWiki',
      };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch(withBasePath('/api/wiki/flame'), {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({ slug, voterId: visitorId }),
      });

      if (res.ok) {
        const data = (await res.json()) as {
          flames: number;
          flamedBy: string[];
          hasFlamed: boolean;
        };
        const updatedDb: WikiDatabase = {
          ...dbRef.current,
          pages: dbRef.current.pages.map((p) =>
            p.slug === slug
              ? { ...p, flames: data.flames, flamedBy: data.flamedBy }
              : p
          ),
        };
        dbRef.current = updatedDb;
        setDb(updatedDb);
        void storageAdapter.saveDatabase(updatedDb);
        return { flames: data.flames, hasFlamed: data.hasFlamed };
      }
    } catch {
      // Static fallback
    }

    const nextFlamedBy = currentlyFlamed
      ? currentList.filter((k) => k !== activeFlameVoterKey)
      : [...currentList, activeFlameVoterKey];

    const fallbackDb: WikiDatabase = {
      ...dbRef.current,
      pages: dbRef.current.pages.map((p) =>
        p.slug === slug
          ? { ...p, flames: optimisticFlames, flamedBy: nextFlamedBy }
          : p
      ),
    };
    dbRef.current = fallbackDb;
    setDb(fallbackDb);
    void storageAdapter.saveDatabase(fallbackDb);
    return { flames: optimisticFlames, hasFlamed: !currentlyFlamed };
  };

  const knownSlugs = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of visiblePages) {
      map.set(p.slug, p.title);
      const titleAlias = slugifyTitle(p.title);
      if (titleAlias && !map.has(titleAlias)) map.set(titleAlias, p.title);
      const slugAlias = slugifyTitle(p.slug);
      if (slugAlias && !map.has(slugAlias)) map.set(slugAlias, p.title);
    }
    return map;
  }, [visiblePages]);

  const globalSearchResults = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q) return [];
    return visiblePages
      .filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.subtitle.toLowerCase().includes(q) ||
          p.categories.some((c) => c.toLowerCase().includes(q))
      )
      .slice(0, 7);
  }, [visiblePages, globalQuery]);

  const characterPages = useMemo(
    () =>
      visiblePages
        .filter((p) => p.pageType === 'character')
        .sort((a, b) => a.title.localeCompare(b.title, 'de', { sensitivity: 'base' })),
    [visiblePages]
  );
  const workPages = useMemo(
    () =>
      visiblePages
        .filter((p) => p.pageType === 'work')
        .sort((a, b) => a.title.localeCompare(b.title, 'de', { sensitivity: 'base' })),
    [visiblePages]
  );
  const locationPages = useMemo(
    () =>
      visiblePages
        .filter((p) => p.pageType === 'location')
        .sort((a, b) => a.title.localeCompare(b.title, 'de', { sensitivity: 'base' })),
    [visiblePages]
  );
  const systemPages = useMemo(
    () =>
      visiblePages
        .filter((p) => p.pageType === 'system')
        .sort((a, b) => a.title.localeCompare(b.title, 'de', { sensitivity: 'base' })),
    [visiblePages]
  );
  const worldPages = useMemo(
    () =>
      visiblePages
        .filter((p) => p.pageType === 'location' || p.pageType === 'system')
        .sort((a, b) => a.title.localeCompare(b.title, 'de', { sensitivity: 'base' })),
    [visiblePages]
  );

  const openCommandCenter = (tab: CommandCenterTab = 'storage') => {
    if (!isLoggedIn) {
      setLoginModalOpen(true);
      return;
    }
    setOpenNavPopup(null);
    setEditingDraft(null);
    setPreviewBackground(undefined);
    setPreviewColorScheme(undefined);
    setCommandTab(tab);
    setView('command');
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const startNewPage = (presetTitle = '', presetCategory?: string) => {
    if (!canCreate) {
      setLoginModalOpen(true);
      return;
    }
    const blankPage = buildBlankWikiPage(presetTitle, presetCategory);
    setEditingDraft({ page: blankPage, isNew: true });
    setOpenNavPopup(null);
    setSearchFocused(false);
    setGlobalQuery('');
    setMobileMenuOpen(false);
    setView('editor');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const startEditPage = (page: WikiPage) => {
    if (!canEdit) {
      setLoginModalOpen(true);
      return;
    }
    setEditingDraft({ page: structuredClone(page), isNew: false });
    setView('editor');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToPage = (slug: string, missingTitle?: string) => {
    setOpenNavPopup(null);
    setSearchFocused(false);
    setGlobalQuery('');
    const existing = findPageBySlugOrAlias(visiblePages, slug);
    if (existing) {
      setActiveSlug(existing.slug);
      setRecommendationNonce((n) => n + 1);
      setEditingDraft(null);
      setPreviewBackground(undefined);
      setPreviewColorScheme(undefined);
      setView('article');
      setMobileMenuOpen(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (missingTitle) {
      if (canCreate) {
        startNewPage(missingTitle);
      } else {
        showToast(
          `„${missingTitle}“ existiert noch nicht im Kanon. Mitglieder können diesen Artikel nach Login direkt anlegen.`
        );
      }
    }
  };

  const navigateToView = (target: ActiveView) => {
    setOpenNavPopup(null);
    if (target !== 'editor') {
      setEditingDraft(null);
      setPreviewBackground(undefined);
      setPreviewColorScheme(undefined);
    }
    setView(target);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const executeNavTarget = (
    targetType: 'view' | 'page' | 'category',
    targetValue: string,
    fallbackTitle?: string
  ) => {
    setOpenNavPopup(null);
    if (targetType === 'page') {
      navigateToPage(targetValue, fallbackTitle);
    } else if (targetType === 'category') {
      setSelectedCategory(targetValue);
      navigateToView('categories');
    } else if (
      targetValue === 'home' ||
      targetValue === 'articles' ||
      targetValue === 'categories' ||
      targetValue === 'map' ||
      targetValue === 'graph' ||
      targetValue === 'timeline'
    ) {
      if (targetValue === 'categories') setSelectedCategory(undefined);
      if (targetValue === 'graph') setGraphCategoryFilter('all');
      navigateToView(targetValue);
    }
  };

  const handleNavigateCrystal = (crystal: CrystalPortalNode) => {
    executeNavTarget(crystal.targetType, crystal.targetValue, crystal.title);
  };

  const openRandomPage = () => {
    const chosen = pickRandomWikiPage(visiblePages, activeSlug);
    if (chosen) {
      navigateToPage(chosen.slug);
    }
  };

  const handleSavePage = async (updatedPage: WikiPage) => {
    const curDb = dbRef.current;
    let targetSlug = updatedPage.slug;
    const isExisting = curDb.pages.some((p) => p.id === updatedPage.id);
    if (curDb.pages.some((p) => p.id !== updatedPage.id && p.slug === targetSlug)) {
      targetSlug = `${targetSlug}-${Date.now().toString(36).slice(-4)}`;
    }
    const finalPage: WikiPage = { ...updatedPage, slug: targetSlug };

    const nextPages = isExisting
      ? curDb.pages.map((p) => (p.id === finalPage.id ? finalPage : p))
      : [finalPage, ...curDb.pages];

    const nextCategories = [...curDb.categories];
    for (const catName of finalPage.categories) {
      const catSlug = slugifyTitle(catName);
      if (
        catSlug &&
        !nextCategories.some(
          (c) => c.slug === catSlug || c.name.toLowerCase() === catName.toLowerCase()
        )
      ) {
        nextCategories.push({
          slug: catSlug,
          name: catName,
          description: `Kanonische Einträge in der Kategorie ${catName}.`,
          updatedAt: new Date().toISOString(),
        });
      }
    }

    const res = await mutateServerDb(
      { action: 'save_page', page: finalPage, sessionId: clientSessionId },
      { ...curDb, pages: nextPages, categories: nextCategories }
    );
    const savedSlug = res.db?.pages.find((p) => p.id === finalPage.id)?.slug || finalPage.slug;
    setEditingDraft(null);
    setPreviewBackground(undefined);
    setPreviewColorScheme(undefined);
    setActiveSlug(savedSlug);
    setView('article');
    void refreshPresence();
    if (res.ok) {
      showToast(`„${finalPage.title}“ gespeichert.`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeletePage = (slug: string) => {
    const curDb = dbRef.current;
    const nextPages = curDb.pages.filter((p) => p.slug !== slug);
    const nextRelations = curDb.relations.filter(
      (r) => r.sourceSlug !== slug && r.targetSlug !== slug
    );
    void mutateServerDb(
      { action: 'delete_page', slug },
      { ...curDb, pages: nextPages, relations: nextRelations }
    );
    setEditingDraft(null);
    setPreviewBackground(undefined);
    setPreviewColorScheme(undefined);
    if (view !== 'command') {
      setView('articles');
    }
    showToast('Artikel entfernt.');
  };

  const handleDuplicatePage = (page: WikiPage) => {
    const curDb = dbRef.current;
    const stamp = Date.now().toString(36).slice(-4);
    const copyTitle = `${page.title} (Kopie)`;
    let copySlug = `${page.slug}-kopie-${stamp}`;
    let suffix = 2;
    while (curDb.pages.some((p) => p.slug === copySlug)) {
      copySlug = `${page.slug}-kopie-${stamp}-${suffix}`;
      suffix += 1;
    }
    const copyPage: WikiPage = {
      ...structuredClone(page),
      id: `page-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      slug: copySlug,
      title: copyTitle,
      status: 'draft',
      flames: 0,
      flamedBy: [],
      revisions: [],
      updatedAt: new Date().toISOString(),
    };
    void mutateServerDb(
      { action: 'duplicate_page', page: copyPage },
      { ...curDb, pages: [copyPage, ...curDb.pages] }
    );
    showToast(`„${copyTitle}“ als Entwurf dupliziert.`);
  };

  const handleTogglePageStatus = (slug: string) => {
    const curDb = dbRef.current;
    const nextPages = curDb.pages.map((p) =>
      p.slug === slug
        ? {
            ...p,
            status: (p.status === 'published' ? 'draft' : 'published') as 'published' | 'draft',
            updatedAt: new Date().toISOString(),
          }
        : p
    );
    void mutateServerDb(
      { action: 'toggle_page_status', slug },
      { ...curDb, pages: nextPages }
    );
    showToast('Seitenstatus aktualisiert.');
  };

  const handleUpdateSiteConfig = async (nextConfig: SiteConfig): Promise<boolean> => {
    const curDb = dbRef.current;
    const res = await mutateServerDb(
      { action: 'save_site_config', siteConfig: nextConfig },
      { ...curDb, siteConfig: nextConfig }
    );
    if (res.ok) {
      showToast('Konfiguration auf dem Server gespeichert.');
      return true;
    }
    return false;
  };

  const handleSavePageTypes = async (pageTypes: PageTypeDefinition[]): Promise<boolean> => {
    const curDb = dbRef.current;
    const nextSiteConfig: SiteConfig = {
      ...resolveSiteConfig(curDb.siteConfig),
      pageTypes,
    };
    const res = await mutateServerDb(
      { action: 'save_page_types', pageTypes },
      { ...curDb, siteConfig: nextSiteConfig }
    );
    if (res.ok) {
      showToast('Artikel-Typen auf dem Server gespeichert.');
      return true;
    }
    return false;
  };

  const handleSaveHeaderNav = async (headerNav: HeaderNavDropdown[]): Promise<boolean> => {
    const curDb = dbRef.current;
    const nextSiteConfig: SiteConfig = {
      ...resolveSiteConfig(curDb.siteConfig),
      headerNav,
    };
    const res = await mutateServerDb(
      { action: 'save_header_nav', headerNav },
      { ...curDb, siteConfig: nextSiteConfig }
    );
    if (res.ok) {
      showToast('Header-Navigation auf dem Server gespeichert.');
      return true;
    }
    return false;
  };

  const handleSaveFrontpageConfig = async (siteConfig: SiteConfig): Promise<boolean> => {
    const curDb = dbRef.current;
    const latestSite = resolveSiteConfig(curDb.siteConfig);
    const mergedSite: SiteConfig = {
      ...latestSite,
      ...siteConfig,
      pageTypes: latestSite.pageTypes,
      headerNav: latestSite.headerNav,
    };
    const res = await mutateServerDb(
      { action: 'save_frontpage_config', siteConfig },
      { ...curDb, siteConfig: mergedSite }
    );
    if (res.ok) {
      showToast('Startseite & Kristalle auf dem Server gespeichert.');
      return true;
    }
    return false;
  };

  const handleRestoreRevision = (rev: WikiRevision) => {
    if (!activePage) return;
    const restored: WikiPage = {
      ...activePage,
      title: rev.title,
      subtitle: rev.subtitle,
      summary: rev.summary,
      categories: rev.categories,
      background: rev.background,
      colorScheme: rev.colorScheme,
      tocPosition: rev.tocPosition ?? activePage.tocPosition,
      blocks: structuredClone(rev.blocks),
      updatedAt: new Date().toISOString(),
      revisions: [
        {
          id: `rev-${Date.now().toString(36)}`,
          createdAt: new Date().toISOString(),
          note: `${user?.displayName || 'Mitglied'}: Wiederhergestellt aus Stand ${new Date(
            rev.createdAt
          ).toLocaleDateString('de-AT')}`,
          title: activePage.title,
          subtitle: activePage.subtitle,
          summary: activePage.summary,
          categories: activePage.categories,
          background: activePage.background,
          colorScheme: activePage.colorScheme,
          tocPosition: activePage.tocPosition,
          blocks: structuredClone(activePage.blocks),
        },
        ...activePage.revisions.slice(0, 14),
      ],
    };
    void handleSavePage(restored);
  };

  const handleSaveMap = (updatedMap: HotspotMap) => {
    const curDb = dbRef.current;
    const exists = curDb.hotspotMaps.some((m) => m.id === updatedMap.id);
    const nextMaps = exists
      ? curDb.hotspotMaps.map((m) => (m.id === updatedMap.id ? updatedMap : m))
      : [...curDb.hotspotMaps, updatedMap];
    void mutateServerDb(
      { action: 'save_map', map: updatedMap },
      { ...curDb, hotspotMaps: nextMaps }
    );
    showToast(`Karte „${updatedMap.title}“ gespeichert.`);
  };

  const handleSaveTimelines = (nextTimelines: WikiTimeline[]) => {
    const curDb = dbRef.current;
    void mutateServerDb(
      { action: 'save_timelines', timelines: nextTimelines },
      { ...curDb, timelines: nextTimelines }
    );
    showToast('Timeline gespeichert.');
  };

  const handleAddRelation = (rel: LoreRelation) => {
    const curDb = dbRef.current;
    void mutateServerDb(
      { action: 'add_relation', relation: rel },
      { ...curDb, relations: [...curDb.relations, rel] }
    );
    showToast('Relation verknüpft.');
  };

  const handleUpdateRelation = (updated: LoreRelation) => {
    const curDb = dbRef.current;
    void mutateServerDb(
      { action: 'update_relation', relation: updated },
      {
        ...curDb,
        relations: curDb.relations.map((r) => (r.id === updated.id ? updated : r)),
      }
    );
    showToast('Verbindungslinie aktualisiert.');
  };

  const handleDeleteRelation = (id: string) => {
    const curDb = dbRef.current;
    void mutateServerDb(
      { action: 'delete_relation', id },
      { ...curDb, relations: curDb.relations.filter((r) => r.id !== id) }
    );
    showToast('Relation entfernt.');
  };

  const handleSaveCategory = (cat: WikiCategory) => {
    const curDb = dbRef.current;
    const exists = curDb.categories.some((c) => c.slug === cat.slug);
    const nextCategories = exists
      ? curDb.categories.map((c) => (c.slug === cat.slug ? cat : c))
      : [...curDb.categories, cat];
    void mutateServerDb(
      { action: 'save_category', category: cat },
      { ...curDb, categories: nextCategories }
    );
    showToast(`Kategorie „${cat.name}“ gespeichert.`);
  };

  const handleSaveCategoriesBulk = async (
    nextCategories: WikiCategory[],
    renamedPairs?: { oldName: string; newName: string }[]
  ): Promise<boolean> => {
    const curDb = dbRef.current;
    const validNames = new Set(nextCategories.map((c) => c.name.toLowerCase()));
    const renameLookup = new Map<string, string>();
    (renamedPairs || []).forEach((p) => {
      renameLookup.set(p.oldName.toLowerCase(), p.newName);
    });

    const nextPages = curDb.pages.map((pg) => {
      const updatedCats = pg.categories
        .map((c) => renameLookup.get(c.toLowerCase()) || c)
        .filter((c) => validNames.has(c.toLowerCase()));
      return {
        ...pg,
        categories: Array.from(new Set(updatedCats)),
      };
    });

    const res = await mutateServerDb(
      { action: 'save_categories', categories: nextCategories, renamedPairs },
      { ...curDb, categories: nextCategories, pages: nextPages }
    );
    return res.ok;
  };

  const handleExportArchive = async (): Promise<void> => {
    const dateStamp = new Date().toISOString().slice(0, 10);
    if (isLoggedIn && serverStorageConnected) {
      try {
        const headers: Record<string, string> = {};
        if (token) headers.Authorization = `Bearer ${token}`;
        const res = await fetch(withBasePath('/api/backup'), {
          credentials: 'include',
          cache: 'no-store',
          headers,
        });
        if (res.ok) {
          const bundleText = await res.text();
          const blob = new Blob([bundleText], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `aap-wiki-vollbackup-${dateStamp}.json`;
          a.click();
          URL.revokeObjectURL(url);
          showToast('Voll-Backup (Datenbank, Bilder & Admin-Passwörter) exportiert.');
          return;
        }
      } catch {
        // Fallback below if /api/backup fails
      }
    }

    const localBundle = {
      format: 'aap-wiki-local-backup-v1',
      exportedAt: new Date().toISOString(),
      db: dbRef.current,
      mediaIndex: loadMediaAssets().filter((m) => !m.isPlaceholder),
    };
    const blob = new Blob([JSON.stringify(localBundle, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aap-wiki-archiv-${dateStamp}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Lokales Wiki-Backup exportiert.');
  };

  const handleImportArchive = async (
    jsonText: string
  ): Promise<{ ok: boolean; message: string }> => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonText);
    } catch {
      return { ok: false, message: 'Ungültige JSON-Datei.' };
    }

    if (isLoggedIn && serverStorageConnected) {
      try {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
          'X-Requested-With': 'AAPWiki',
        };
        if (token) headers.Authorization = `Bearer ${token}`;
        const res = await fetch(withBasePath('/api/backup'), {
          method: 'POST',
          credentials: 'include',
          headers,
          body: jsonText,
        });
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          db?: WikiDatabase;
          importedMediaCount?: number;
          importedAccountsCount?: number;
          format?: 'full' | 'legacy-db';
          storageStats?: ServerStatsState;
          error?: string;
        } | null;

        if (res.ok && data?.ok && data.db) {
          dbRef.current = data.db;
          setDb(data.db);
          void storageAdapter.saveDatabase(data.db);
          if (data.storageStats) {
            setServerStats(data.storageStats);
          }
          const summaryMsg =
            data.format === 'full'
              ? `Voll-Backup importiert (${data.db.pages.length} Seiten, ${data.importedMediaCount || 0} Bilder, ${data.importedAccountsCount || 0} Admin-Zugangsdaten).`
              : `Wiki-Datenbank importiert (${data.db.pages.length} Seiten).`;
          showToast(summaryMsg);
          return { ok: true, message: summaryMsg };
        }
        if (data?.error) {
          return { ok: false, message: data.error };
        }
      } catch {
        return { ok: false, message: 'Backup-Import auf Server fehlgeschlagen.' };
      }
    }

    const candidate = parsed as { db?: WikiDatabase; pages?: unknown; categories?: unknown };
    const candidateDb =
      candidate?.db && Array.isArray(candidate.db.pages)
        ? candidate.db
        : Array.isArray(candidate?.pages) && Array.isArray(candidate?.categories)
        ? (candidate as unknown as WikiDatabase)
        : null;

    if (!candidateDb) {
      return { ok: false, message: 'Keine gültigen Wiki-Daten in der JSON-Datei gefunden.' };
    }
    persistDb(candidateDb);
    const localMsg = `Wiki-Archiv lokal importiert (${candidateDb.pages.length} Seiten).`;
    showToast(localMsg);
    return { ok: true, message: localMsg };
  };

  const handleResetArchive = () => {
    storageAdapter.resetToDefaults().then((fresh) => {
      persistDb(fresh);
      setEditingDraft(null);
      setPreviewBackground(undefined);
      setPreviewColorScheme(undefined);
      setView('home');
    });
  };

  const filteredArticles = useMemo(() => {
    const q = articleSearch.trim().toLowerCase();
    return visiblePages
      .filter((p) => {
        if (articleFilter !== 'all' && p.pageType !== articleFilter) return false;
        if (!q) return true;
        return (
          p.title.toLowerCase().includes(q) ||
          p.subtitle.toLowerCase().includes(q) ||
          p.categories.some((c) => c.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (articleSort === 'newest') {
          const timeA = new Date(a.updatedAt || 0).getTime();
          const timeB = new Date(b.updatedAt || 0).getTime();
          return timeB - timeA || a.title.localeCompare(b.title, 'de', { sensitivity: 'base' });
        }
        return a.title.localeCompare(b.title, 'de', { sensitivity: 'base' });
      });
  }, [visiblePages, articleFilter, articleSearch, articleSort]);

  const currentYear = new Date().getFullYear();

  const pageBg =
    view === 'editor'
      ? previewBackground
      : view === 'article'
      ? activePage?.background
      : undefined;

  const activeColorScheme =
    view === 'editor'
      ? previewColorScheme
      : view === 'article'
      ? activePage?.colorScheme
      : undefined;

  // Background and panel styling are split cleanly so cards/TOC/summaries can carry distinct panel colors
  const belowHeadersStyle:
    | (React.CSSProperties & Record<`--${string}`, string>)
    | undefined = activeColorScheme?.enabled
    ? {
        ...(!pageBg || pageBg.mode === 'default'
          ? { backgroundColor: activeColorScheme.canvasColor }
          : {}),
        '--page-canvas': activeColorScheme.canvasColor,
        '--page-surface': activeColorScheme.surfaceColor,
        '--page-panel-border': activeColorScheme.panelBorderColor || 'rgba(0,0,0,0.85)',
        '--page-text': activeColorScheme.textColor || '#F2EDE8',
        '--page-link': activeColorScheme.linkColor || '#5CD62E',
        '--page-missing-link': activeColorScheme.missingLinkColor || '#F0715E',
        '--page-accent-1': activeColorScheme.accentPrimary,
        '--page-accent-2': activeColorScheme.accentSecondary,
        '--aap-red': activeColorScheme.accentPrimary,
        '--aap-green': activeColorScheme.accentSecondary,
        '--aap-green-bright': activeColorScheme.accentSecondary,
        '--aap-gradient': `linear-gradient(135deg, ${activeColorScheme.accentPrimary} 0%, ${activeColorScheme.accentSecondary} 100%)`,
      }
    : undefined;

  const patternOverlayStyle = pageBg ? buildPatternStyle(pageBg) : undefined;

  const renderDropdownContent = (menu: HeaderNavDropdown) => {
    if (menu.source === 'auto-characters') {
      return (
        <>
          {characterPages.map((p) => (
            <button
              key={p.slug}
              type="button"
              onClick={() => navigateToPage(p.slug)}
              className="flex w-full items-center justify-between px-4 py-2 text-left text-xs font-medium text-[#F2EDE8] hover:bg-white/[0.05] cursor-pointer"
            >
              <span className="truncate">{p.title}</span>
              <ArrowRight className="h-3 w-3 shrink-0 text-[#5CD62E]" />
            </button>
          ))}
          <div className="mt-1 border-t border-black/80 pt-1">
            <button
              type="button"
              onClick={() => {
                setArticleFilter('character');
                navigateToView('articles');
              }}
              className="w-full px-4 py-2 text-left text-[11px] font-semibold text-[#F0715E] hover:bg-white/[0.05] cursor-pointer"
            >
              Alle Charaktere anzeigen →
            </button>
          </div>
        </>
      );
    }

    if (menu.source === 'auto-works') {
      return (
        <>
          {workPages.map((p) => (
            <button
              key={p.slug}
              type="button"
              onClick={() => navigateToPage(p.slug)}
              className="flex w-full items-center justify-between px-4 py-2 text-left text-xs font-medium text-[#F2EDE8] hover:bg-white/[0.05] cursor-pointer"
            >
              <span className="truncate">{p.title}</span>
              <ArrowRight className="h-3 w-3 shrink-0 text-[#5CD62E]" />
            </button>
          ))}
          <div className="mt-1 border-t border-black/80 pt-1">
            <button
              type="button"
              onClick={() => {
                setArticleFilter('work');
                navigateToView('articles');
              }}
              className="w-full px-4 py-2 text-left text-[11px] font-semibold text-[#F0715E] hover:bg-white/[0.05] cursor-pointer"
            >
              Alle Werke anzeigen →
            </button>
          </div>
        </>
      );
    }

    if (menu.source === 'auto-locations') {
      return (
        <>
          {locationPages.length > 0 ? (
            locationPages.map((p) => (
              <button
                key={p.slug}
                type="button"
                onClick={() => navigateToPage(p.slug)}
                className="flex w-full items-center justify-between px-4 py-2 text-left text-xs font-medium text-[#F2EDE8] hover:bg-white/[0.05] cursor-pointer"
              >
                <span className="truncate">{p.title}</span>
                <ArrowRight className="h-3 w-3 shrink-0 text-[#5CD62E]" />
              </button>
            ))
          ) : (
            <div className="px-4 py-2.5 text-xs text-[#F2EDE8]/55">
              Noch keine Orte hinterlegt.
            </div>
          )}
          <div className="mt-1 border-t border-black/80 pt-1">
            <button
              type="button"
              onClick={() => {
                setArticleFilter('location');
                navigateToView('articles');
              }}
              className="w-full px-4 py-2 text-left text-[11px] font-semibold text-[#F0715E] hover:bg-white/[0.05] cursor-pointer"
            >
              Alle Orte anzeigen →
            </button>
            <button
              type="button"
              onClick={() => navigateToView('map')}
              className="w-full px-4 py-2 text-left text-[11px] font-semibold text-[#5CD62E] hover:bg-white/[0.05] cursor-pointer"
            >
              Interaktive Weltkarte öffnen →
            </button>
          </div>
        </>
      );
    }

    if (menu.source === 'auto-systems') {
      return (
        <>
          {systemPages.length > 0 ? (
            systemPages.map((p) => (
              <button
                key={p.slug}
                type="button"
                onClick={() => navigateToPage(p.slug)}
                className="flex w-full items-center justify-between px-4 py-2 text-left text-xs font-medium text-[#F2EDE8] hover:bg-white/[0.05] cursor-pointer"
              >
                <span className="truncate">{p.title}</span>
                <ArrowRight className="h-3 w-3 shrink-0 text-[#5CD62E]" />
              </button>
            ))
          ) : (
            <div className="px-4 py-2.5 text-xs text-[#F2EDE8]/55">
              Noch keine Systeme hinterlegt.
            </div>
          )}
          <div className="mt-1 border-t border-black/80 pt-1">
            <button
              type="button"
              onClick={() => {
                setArticleFilter('system');
                navigateToView('articles');
              }}
              className="w-full px-4 py-2 text-left text-[11px] font-semibold text-[#F0715E] hover:bg-white/[0.05] cursor-pointer"
            >
              Alle Systeme anzeigen →
            </button>
          </div>
        </>
      );
    }

    if (menu.source === 'auto-world') {
      return (
        <>
          {worldPages.map((p) => (
            <button
              key={p.slug}
              type="button"
              onClick={() => navigateToPage(p.slug)}
              className="flex w-full items-center justify-between px-4 py-2 text-left text-xs font-medium text-[#F2EDE8] hover:bg-white/[0.05] cursor-pointer"
            >
              <span className="truncate">{p.title}</span>
              <ArrowRight className="h-3 w-3 shrink-0 text-[#5CD62E]" />
            </button>
          ))}
          <div className="mt-1 border-t border-black/80 pt-1">
            <button
              type="button"
              onClick={() => navigateToView('map')}
              className="w-full px-4 py-2 text-left text-[11px] font-semibold text-[#5CD62E] hover:bg-white/[0.05] cursor-pointer"
            >
              Interaktive Weltkarte öffnen →
            </button>
          </div>
        </>
      );
    }

    if (menu.source === 'auto-category') {
      const targetCategory = (menu.autoCategory || '').trim();
      const catPages = visiblePages
        .filter((p) =>
          p.categories.some(
            (c) => c.trim().toLowerCase() === targetCategory.toLowerCase()
          )
        )
        .sort((a, b) => a.title.localeCompare(b.title, 'de', { sensitivity: 'base' }));

      return (
        <>
          {catPages.length > 0 ? (
            catPages.map((p) => (
              <button
                key={p.slug}
                type="button"
                onClick={() => navigateToPage(p.slug)}
                className="flex w-full items-center justify-between px-4 py-2 text-left text-xs font-medium text-[#F2EDE8] hover:bg-white/[0.05] cursor-pointer"
              >
                <span className="truncate">{p.title}</span>
                <ArrowRight className="h-3 w-3 shrink-0 text-[#5CD62E]" />
              </button>
            ))
          ) : (
            <div className="px-4 py-2.5 text-xs text-[#F2EDE8]/55">
              Noch keine Artikel in „{targetCategory || 'Kategorie'}“.
            </div>
          )}
          {targetCategory && (
            <div className="mt-1 border-t border-black/80 pt-1">
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory(targetCategory);
                  navigateToView('categories');
                }}
                className="w-full px-4 py-2 text-left text-[11px] font-semibold text-[#F0715E] hover:bg-white/[0.05] cursor-pointer"
              >
                Alle in „{targetCategory}“ anzeigen →
              </button>
            </div>
          )}
        </>
      );
    }

    if (menu.source === 'auto-page-type') {
      const targetType = (menu.autoPageType || '').trim();
      const typePages = visiblePages
        .filter((p) => p.pageType === targetType)
        .sort((a, b) => a.title.localeCompare(b.title, 'de', { sensitivity: 'base' }));
      const typeLabel = getPageTypeLabel(targetType, resolvePageTypes(resolvedSiteConfig));

      return (
        <>
          {typePages.length > 0 ? (
            typePages.map((p) => (
              <button
                key={p.slug}
                type="button"
                onClick={() => navigateToPage(p.slug)}
                className="flex w-full items-center justify-between px-4 py-2 text-left text-xs font-medium text-[#F2EDE8] hover:bg-white/[0.05] cursor-pointer"
              >
                <span className="truncate">{p.title}</span>
                <ArrowRight className="h-3 w-3 shrink-0 text-[#5CD62E]" />
              </button>
            ))
          ) : (
            <div className="px-4 py-2.5 text-xs text-[#F2EDE8]/55">
              Noch keine Artikel vom Typ „{typeLabel}“.
            </div>
          )}
          {targetType && (
            <div className="mt-1 border-t border-black/80 pt-1">
              <button
                type="button"
                onClick={() => {
                  setArticleFilter(targetType);
                  navigateToView('articles');
                }}
                className="w-full px-4 py-2 text-left text-[11px] font-semibold text-[#F0715E] hover:bg-white/[0.05] cursor-pointer"
              >
                Alle „{typeLabel}“ anzeigen →
              </button>
            </div>
          )}
        </>
      );
    }

    const customList: HeaderNavLinkItem[] = menu.customItems || [];
    if (customList.length === 0) {
      return (
        <div className="px-4 py-2.5 text-xs text-[#F2EDE8]/55">
          Keine Einträge in diesem Menü hinterlegt.
        </div>
      );
    }
    return (
      <>
        {customList.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => executeNavTarget(item.targetType, item.targetValue, item.label)}
            className="flex w-full items-center justify-between px-4 py-2 text-left text-xs font-medium text-[#F2EDE8] hover:bg-white/[0.05] cursor-pointer"
          >
            <span className="truncate">{item.label}</span>
            <ArrowRight className="h-3 w-3 shrink-0 text-[#5CD62E]" />
          </button>
        ))}
      </>
    );
  };

  return (
    <div className="relative min-h-screen flex flex-col bg-[#0A0908] text-[#F2EDE8]">
      {/* Custom Page Background Layer (independent from Panel colors) */}
      {pageBg && pageBg.mode === 'gradient' && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 transition-opacity duration-500"
          style={{
            background: buildGradientCss(pageBg),
          }}
        />
      )}

      {pageBg && pageBg.mode === 'image' && pageBg.imageUrl && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
        >
          <img
            src={withBasePath(pageBg.imageUrl)}
            alt=""
            referrerPolicy="no-referrer"
            className={`h-full w-full object-cover ${
              pageBg.blur ? 'scale-105 blur-sm' : ''
            }`}
          />
          <div
            className="absolute inset-0"
            style={{
              background: `linear-gradient(to bottom, rgba(10,9,8,${
                pageBg.overlayOpacity ?? 0.68
              }) 0%, rgba(10,9,8,${Math.min(
                0.96,
                (pageBg.overlayOpacity ?? 0.68) + 0.2
              )}) 100%)`,
            }}
          />
        </div>
      )}

      {/* Optional Background Overlay Pattern (Dots, Grid, Diagonal Stripes, Hex) */}
      {patternOverlayStyle && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0"
          style={patternOverlayStyle}
        />
      )}

      {/* 1. HAUPTHEADERLEISTE */}
      <header className="sticky top-0 z-40 border-b border-black/90 bg-[#0A0908]/95 shadow-[0_8px_28px_rgba(0,0,0,0.72)] backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          {/* Brand with replaceable local AAP Logo */}
          <button
            type="button"
            onClick={() => navigateToView('home')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <img
              src={withBasePath('/images/aap-logo.svg')}
              alt="AAP Logo"
              className="h-9 w-9 shrink-0 rounded-lg object-contain drop-shadow-[0_4px_14px_rgba(0,0,0,0.65)]"
            />
            <span className="grad-text font-display text-lg font-bold tracking-tight sm:text-xl">
              Das AAP Wiki
            </span>
          </button>

          {/* Global Search Bar */}
          <div ref={searchRef} className="relative hidden max-w-sm flex-1 md:block">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-[#F2EDE8]/45" />
            <input
              type="search"
              value={globalQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setGlobalQuery(e.target.value);
                setSearchFocused(true);
              }}
              placeholder="Suche im AAP Wiki..."
              className="aap-shadow-inset w-full rounded-full bg-[#131110] py-1.5 pr-4 pl-9 text-xs text-[#F2EDE8] placeholder:text-[#F2EDE8]/40 focus:border-[#4AB91E] focus:outline-none"
            />

            {searchFocused && globalQuery.trim() && (
              <div className="aap-shadow-panel absolute right-0 left-0 top-full z-50 mt-2 max-h-72 overflow-y-auto rounded-2xl bg-[#131110]">
                {globalSearchResults.length > 0 ? (
                  globalSearchResults.map((res) => (
                    <button
                      key={res.slug}
                      type="button"
                      onClick={() => navigateToPage(res.slug)}
                      className="flex w-full items-center justify-between border-b border-black/80 px-4 py-2.5 text-left text-xs hover:bg-white/[0.05] cursor-pointer"
                    >
                      <div className="min-w-0 pr-3">
                        <p className="truncate font-semibold text-[#F2EDE8]">
                          {res.title}
                        </p>
                        <p className="truncate text-[11px] text-[#F2EDE8]/50">
                          {getPageTypeLabel(res.pageType, resolvePageTypes(resolvedSiteConfig))} · {res.subtitle || res.categories.join(', ')}
                        </p>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#4AB91E]" />
                    </button>
                  ))
                ) : (
                  <div className="p-4 text-xs text-[#F2EDE8]/65 space-y-2">
                    <p>Kein Artikel zu „{globalQuery}“ im Kanon gefunden.</p>
                    {canCreate && (
                      <button
                        type="button"
                        onClick={() => startNewPage(globalQuery)}
                        className="font-semibold text-[#5CD62E] hover:underline cursor-pointer"
                      >
                        + Artikel „{globalQuery.trim()}“ direkt anlegen
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Quick Icons, Counter & Admin/Member Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="aap-shadow-control hidden lg:flex items-center overflow-hidden rounded-full bg-[#131110]">
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory(undefined);
                  navigateToView('categories');
                }}
                title="Kategorien"
                className={`px-2.5 py-1.5 transition-colors cursor-pointer ${
                  view === 'categories'
                    ? 'bg-[#4AB91E]/20 text-[#5CD62E]'
                    : 'text-[#F2EDE8]/70 hover:text-[#F2EDE8]'
                }`}
              >
                <FolderTree className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => navigateToView('map')}
                title="Weltkarte"
                className={`border-l border-black/80 px-2.5 py-1.5 transition-colors cursor-pointer ${
                  view === 'map'
                    ? 'bg-[#4AB91E]/20 text-[#5CD62E]'
                    : 'text-[#F2EDE8]/70 hover:text-[#F2EDE8]'
                }`}
              >
                <MapPin className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => navigateToView('timeline')}
                title="Timeline & Zeitstrahl"
                className={`border-l border-black/80 px-2.5 py-1.5 transition-colors cursor-pointer ${
                  view === 'timeline'
                    ? 'bg-[#4AB91E]/20 text-[#5CD62E]'
                    : 'text-[#F2EDE8]/70 hover:text-[#F2EDE8]'
                }`}
              >
                <Clock className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setGraphCategoryFilter('all');
                  navigateToView('graph');
                }}
                title="Lore-Graph"
                className={`border-l border-black/80 px-2.5 py-1.5 transition-colors cursor-pointer ${
                  view === 'graph'
                    ? 'bg-[#4AB91E]/20 text-[#5CD62E]'
                    : 'text-[#F2EDE8]/70 hover:text-[#F2EDE8]'
                }`}
              >
                <Network className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={openRandomPage}
              title="Zufälligen Artikel öffnen"
              className="aap-shadow-control inline-flex items-center gap-1.5 rounded-full bg-[#131110] px-3 py-1.5 text-xs font-medium text-[#F2EDE8]/80 hover:border-[#4AB91E]/60 hover:text-[#F2EDE8] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#4AB91E]" />
              <span className="hidden sm:inline">Zufällig</span>
            </button>

            <button
              type="button"
              onClick={() => navigateToView('articles')}
              title="Alle Seiten im Wiki"
              className="aap-shadow-control hidden xl:inline-flex items-center gap-1.5 rounded-full bg-[#131110] px-3 py-1.5 text-xs text-[#F2EDE8]/75 hover:border-[#4AB91E]/50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="font-display font-bold text-[#5CD62E] tabular-nums">
                {visiblePages.length}
              </span>
              <span className="text-[10px] uppercase tracking-wider text-[#F2EDE8]/55">
                Seiten
              </span>
            </button>

            {canCreate && (
              <button
                type="button"
                onClick={() => startNewPage()}
                className="aap-gradient-bg hidden sm:inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-white shadow-[0_6px_18px_rgba(0,0,0,0.65)] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Neue Seite</span>
              </button>
            )}

            {isLoggedIn && (
              <button
                type="button"
                onClick={() => openCommandCenter('storage')}
                className={`aap-shadow-control inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  view === 'command'
                    ? 'border-[#4AB91E] bg-[#4AB91E]/25 text-[#5CD62E]'
                    : 'border-[#C4170A]/45 bg-[#240908]/60 text-[#F2EDE8] hover:border-[#4AB91E]/60 hover:text-[#5CD62E]'
                }`}
              >
                <HardDrive className="h-3.5 w-3.5 text-[#5CD62E]" />
                <span className="hidden sm:inline">Kommandozentrale</span>
              </button>
            )}

            {/* Member Login / Status Button */}
            <button
              type="button"
              onClick={() => setLoginModalOpen(true)}
              title={
                isLoggedIn
                  ? `Angemeldet als ${user?.displayName} (${role})`
                  : 'Kollektiv-Mitgliederbereich öffnen'
              }
              className={`aap-shadow-control inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isLoggedIn
                  ? 'border-[#4AB91E]/60 bg-[#4AB91E]/20 text-[#5CD62E] hover:bg-[#4AB91E]/30'
                  : 'bg-[#131110] text-[#F2EDE8]/80 hover:border-[#4AB91E]/60 hover:text-[#5CD62E]'
              }`}
            >
              {isLoggedIn ? (
                <Shield className="h-3.5 w-3.5 text-[#5CD62E]" />
              ) : (
                <User className="h-3.5 w-3.5 text-[#F2EDE8]/60" />
              )}
              <span className="max-w-[110px] truncate">
                {isLoggedIn ? user?.displayName : 'Mitglieder'}
              </span>
            </button>

            <a
              href="https://github.com/vantechstudios-git/Das-AAP-Wiki-Projekt"
              target="_blank"
              rel="noopener noreferrer"
              title="Offizielles AAP Wiki Repository auf GitHub öffnen"
              className="aap-shadow-control hidden 2xl:inline-flex items-center gap-1.5 rounded-full bg-[#131110] px-3 py-1.5 text-xs font-medium text-[#F2EDE8]/80 hover:border-[#4AB91E]/60 hover:text-[#5CD62E] transition-colors whitespace-nowrap shrink-0"
            >
              <ExternalLink className="h-3 w-3 text-[#4AB91E]" />
              <span>GitHub</span>
            </a>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Menü"
              className="aap-shadow-control inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#131110] text-[#F2EDE8] md:hidden cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-black/85 bg-[#0A0908] px-4 py-3 md:hidden space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#F2EDE8]/45" />
              <input
                type="search"
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
                placeholder="Wiki durchsuchen..."
                className="aap-shadow-inset w-full rounded-full bg-[#131110] py-1.5 pr-4 pl-9 text-xs text-[#F2EDE8] focus:outline-none"
              />
            </div>
            {globalQuery.trim().length > 0 && (
              <div className="aap-shadow-control max-h-60 overflow-y-auto rounded-xl bg-[#131110] p-1.5">
                {globalSearchResults.length === 0 ? (
                  <div className="space-y-2 p-2.5 text-center">
                    <p className="text-xs text-[#F2EDE8]/65">
                      Kein Eintrag für „{globalQuery.trim()}“.
                    </p>
                    {canCreate && (
                      <button
                        type="button"
                        onClick={() => startNewPage(globalQuery.trim())}
                        className="aap-gradient-bg inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>„{globalQuery.trim()}“ anlegen</span>
                      </button>
                    )}
                  </div>
                ) : (
                  globalSearchResults.map((p) => (
                    <button
                      key={p.slug}
                      type="button"
                      onClick={() => navigateToPage(p.slug)}
                      className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs hover:bg-[#1A1613] cursor-pointer"
                    >
                      <div className="min-w-0 pr-2">
                        <div className="truncate font-semibold text-[#F2EDE8]">{p.title}</div>
                        <div className="truncate text-[11px] text-[#F2EDE8]/55">
                          {p.subtitle || p.categories.join(' · ')}
                        </div>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#5CD62E]" />
                    </button>
                  ))
                )}
              </div>
            )}
            <nav className="flex flex-wrap gap-4 text-xs font-medium">
              <button type="button" onClick={() => navigateToView('home')} className="text-[#F2EDE8] cursor-pointer">
                Startseite
              </button>
              <button type="button" onClick={() => navigateToView('articles')} className="text-[#F2EDE8] cursor-pointer">
                Artikel ({visiblePages.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory(undefined);
                  navigateToView('categories');
                }}
                className="text-[#F2EDE8] cursor-pointer"
              >
                Kategorien
              </button>
              <button type="button" onClick={() => navigateToView('map')} className="text-[#F2EDE8] cursor-pointer">
                Weltkarte
              </button>
              <button type="button" onClick={() => navigateToView('timeline')} className="text-[#F2EDE8] cursor-pointer">
                Timeline
              </button>
              <button
                type="button"
                onClick={() => {
                  setGraphCategoryFilter('all');
                  navigateToView('graph');
                }}
                className="text-[#F2EDE8] cursor-pointer"
              >
                Lore-Graph
              </button>
              {isLoggedIn && (
                <button
                  type="button"
                  onClick={() => openCommandCenter('storage')}
                  className="font-semibold text-[#5CD62E] cursor-pointer"
                >
                  Kommandozentrale
                </button>
              )}
            </nav>
          </div>
        )}
      </header>

      {/* 2. DÜNNE EDITIERBARE NAVIGATIONSLEISTE */}
      <div
        ref={navRef}
        className="relative z-30 border-b border-black/90 bg-[#131110]/88 shadow-[0_6px_22px_rgba(0,0,0,0.65)] backdrop-blur-md"
        style={{
          backgroundImage:
            'linear-gradient(90deg, rgba(196,23,10,0.16) 0%, rgba(16,14,13,0.4) 50%, rgba(74,139,58,0.16) 100%)',
        }}
      >
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-1.5 sm:px-6">
          <nav
            aria-label="Editierbare Wiki-Navigation"
            className="no-scrollbar flex items-center gap-1 overflow-x-auto sm:gap-1.5 text-[11px] font-semibold tracking-wider uppercase"
          >
            {resolvedSiteConfig.headerNav.map((menu) => {
              const isOpen = openNavPopup?.menu.id === menu.id;
              return (
                <button
                  key={menu.id}
                  type="button"
                  aria-expanded={isOpen}
                  aria-haspopup="menu"
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const clampedLeft = Math.max(
                      12,
                      Math.min(window.innerWidth - 280, rect.left)
                    );
                    navPopupScrollYRef.current = window.scrollY;
                    setOpenNavPopup((cur) =>
                      cur?.menu.id === menu.id
                        ? null
                        : { menu, top: rect.bottom + 8, left: clampedLeft }
                    );
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isOpen
                      ? 'bg-[#0A0908]/90 text-[#5CD62E] aap-shadow-control'
                      : 'text-[#F2EDE8]/85 hover:bg-black/35 hover:text-[#F2EDE8]'
                  }`}
                >
                  <NavMenuIcon icon={menu.icon} className="h-3.5 w-3.5 text-[#5CD62E]" />
                  <span>{menu.label}</span>
                  <ChevronDown
                    className={`h-3 w-3 opacity-65 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              );
            })}
          </nav>

          {isLoggedIn && (
            <button
              type="button"
              onClick={() => openCommandCenter('header')}
              className="hidden sm:inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-semibold tracking-wide uppercase text-[#5CD62E]/85 hover:bg-black/35 hover:text-[#5CD62E] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Pencil className="h-3 w-3" />
              <span>Header anpassen</span>
            </button>
          )}
        </div>
      </div>

      {/* ALLES UNTER DEN ZWEI HEADERN */}
      <div
        style={belowHeadersStyle}
        className={`relative z-10 flex flex-1 flex-col transition-colors duration-300 ${
          activeColorScheme?.enabled ? 'aap-page-themed' : ''
        }`}
      >
        <main
          className={`relative z-10 mx-auto w-full flex-1 px-4 sm:px-6 ${
            view === 'home'
              ? 'max-w-[1280px] pt-0'
              : view === 'map'
              ? 'max-w-[1720px] pt-5 pb-12'
              : view === 'graph'
              ? 'max-w-[1680px] pt-6 pb-12'
              : theaterMode || view === 'editor' || view === 'command'
              ? 'max-w-[1440px] pt-8 pb-16'
              : 'max-w-[1240px] pt-8 pb-16'
          }`}
        >
          <motion.div
            key={`${view}-${activeSlug}`}
            initial={{ opacity: 0, y: 10, scale: 0.994 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          >
            {view === 'home' && (
              <FrontPageView
                pages={visiblePages}
                categories={db.categories}
                hotspotMap={db.hotspotMaps[0]}
                siteConfig={resolvedSiteConfig}
                isAdmin={isLoggedIn}
                onEditFrontPage={() => openCommandCenter('frontpage')}
                onNavigateCrystal={handleNavigateCrystal}
                onNavigatePage={navigateToPage}
                onNavigateView={(v) => navigateToView(v)}
                onSelectCategory={(catName) => {
                  setSelectedCategory(catName);
                  navigateToView('categories');
                }}
              />
            )}

            {view === 'command' && !isLoggedIn && (
              <div className="aap-shadow-panel mx-auto max-w-lg space-y-4 rounded-2xl bg-[#131110]/95 p-8 text-center">
                <h2 className="font-display text-2xl font-semibold text-[#F2EDE8]">
                  {sessionChecked ? 'Anmeldung erforderlich' : 'Prüfe Sitzung…'}
                </h2>
                <p className="text-sm text-[#F2EDE8]/70">
                  {sessionChecked
                    ? 'Die Kollektiv-Kommandozentrale steht angemeldeten Mitgliedern zur Verfügung.'
                    : 'Aktueller Anmeldestatus wird geladen…'}
                </p>
                {sessionChecked && (
                  <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => setLoginModalOpen(true)}
                      className="aap-gradient-bg rounded-full px-5 py-2 text-xs font-semibold text-white cursor-pointer"
                    >
                      Anmelden
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateToView('home')}
                      className="aap-shadow-control rounded-full bg-[#0A0908] px-4 py-2 text-xs font-medium text-[#F2EDE8]/80 hover:text-[#F2EDE8] cursor-pointer"
                    >
                      Zur Startseite
                    </button>
                  </div>
                )}
              </div>
            )}

            {view === 'command' && isLoggedIn && !dbHydrated && (
              <div className="aap-shadow-panel rounded-2xl bg-[#131110]/95 p-8 text-center text-sm text-[#F2EDE8]/75">
                Lade aktuelle Wiki-Datenbank vom Server…
              </div>
            )}

            {view === 'command' && isLoggedIn && dbHydrated && (
              <CommandCenterView
                key="command-hydrated"
                db={db}
                activeTab={commandTab}
                onTabChange={setCommandTab}
                serverStorageConnected={serverStorageConnected}
                serverStats={serverStats}
                activePageLocks={pageLocks}
                activeCommandAdmins={commandAdmins}
                onRefreshFromServer={() => {
                  void fetchLatestServerDb();
                  void refreshPresence();
                }}
                onUpdateSiteConfig={handleUpdateSiteConfig}
                onSavePageTypes={handleSavePageTypes}
                onSaveHeaderNav={handleSaveHeaderNav}
                onSaveFrontpageConfig={handleSaveFrontpageConfig}
                onReplaceDb={(nextDb, toast) => {
                  void persistDb(nextDb).then((res) => {
                    if (res.ok && toast) showToast(toast);
                  });
                }}
                onSaveCategories={handleSaveCategoriesBulk}
                onOpenEditor={(p) => startEditPage(p)}
                onCreatePage={(preset) => startNewPage(preset)}
                onDuplicatePage={handleDuplicatePage}
                onTogglePageStatus={handleTogglePageStatus}
                onDeletePage={handleDeletePage}
                onOpenPage={(slug) => navigateToPage(slug)}
                onExportArchive={handleExportArchive}
                onImportArchive={handleImportArchive}
                onResetArchive={handleResetArchive}
                onOpenLoginModal={() => setLoginModalOpen(true)}
              />
            )}

            {view === 'articles' && (
              <div className="aap-shadow-panel aap-themed-sheet space-y-8 rounded-2xl bg-[#131110]/94 p-6 backdrop-blur-md sm:p-9">
                <div className="flex flex-wrap items-end justify-between gap-4 border-b border-black/80 pb-5">
                  <div>
                    <p className="grad-text inline-block text-xs font-semibold tracking-[0.2em] uppercase">
                      Vollständiges Verzeichnis ·{' '}
                      <span className="tabular-nums">{visiblePages.length} Einträge</span>
                    </p>
                    <h1 className="mt-1 font-display text-4xl font-semibold text-[#F2EDE8] sm:text-5xl">
                      Alle Wiki-Artikel
                    </h1>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    {canCreate && (
                      <button
                        type="button"
                        onClick={() => startNewPage()}
                        className="aap-gradient-bg inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white shadow-[0_6px_18px_rgba(0,0,0,0.65)] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Neue Seite</span>
                      </button>
                    )}

                    <div className="relative">
                      <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#F2EDE8]/45" />
                      <input
                        type="search"
                        value={articleSearch}
                        onChange={(e) => setArticleSearch(e.target.value)}
                        placeholder="Liste filtern..."
                        className="aap-shadow-inset rounded-full bg-[#0A0908] py-1.5 pr-4 pl-8 text-xs text-[#F2EDE8] placeholder:text-[#F2EDE8]/40 focus:border-[#C4170A] focus:outline-none"
                      />
                    </div>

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
                          onClick={() => setArticleSort(key)}
                          className={`rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                            articleSort === key
                              ? 'aap-gradient-bg text-white'
                              : 'text-[#F2EDE8]/65 hover:text-[#F2EDE8]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    <div className="aap-shadow-inset flex flex-wrap items-center gap-1 rounded-xl bg-[#0A0908] p-1">
                      {[
                        ['all', 'Alle'] as const,
                        ...resolvePageTypes(resolvedSiteConfig).map(
                          (pt) => [pt.id, pt.pluralLabel || pt.label] as const
                        ),
                      ].map(([key, label]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setArticleFilter(key)}
                          className={`rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                            articleFilter === key
                              ? 'aap-gradient-bg text-white'
                              : 'text-[#F2EDE8]/65 hover:text-[#F2EDE8]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                  {filteredArticles.map((page) => {
                    const cardImage = getArticleCardImage(page);
                    const typeLabel = getPageTypeLabel(
                      page.pageType,
                      resolvePageTypes(resolvedSiteConfig)
                    );
                    const activeEditor = pageLocks.find(
                      (l) => !l.isOwnSession && (l.pageId === page.id || l.slug === page.slug)
                    );
                    return (
                      <button
                        key={page.slug}
                        type="button"
                        onClick={() => navigateToPage(page.slug)}
                        className="aap-top-accent aap-shadow-control aap-themed-card group flex flex-col justify-between overflow-hidden rounded-2xl bg-[#0A0908] p-5 text-left transition-all hover:-translate-y-0.5 hover:border-[#C4170A]/65 cursor-pointer"
                      >
                        <div className="flex items-start gap-4">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2 text-xs text-[#F2EDE8]/55">
                              <span className="font-semibold text-[#F0715E]">
                                {typeLabel}
                                {page.status === 'draft' ? ' · Entwurf' : ''}
                              </span>
                              <span className="truncate">
                                {page.categories.join(' · ')}
                              </span>
                            </div>
                            {activeEditor && (
                              <div className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-amber-200">
                                <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
                                <span>In Bearbeitung · {activeEditor.editorDisplayName}</span>
                              </div>
                            )}
                            <h2 className="mt-2 font-display text-2xl font-semibold text-[#F2EDE8] group-hover:text-[#5CD62E]">
                              {page.title}
                            </h2>
                            <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#F2EDE8]/68">
                              {page.summary || page.subtitle}
                            </p>
                          </div>

                          {cardImage && (
                            <div className="relative h-28 w-20 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-[#131110] sm:h-32 sm:w-24">
                              <img
                                src={withBasePath(cardImage)}
                                alt={page.title}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                              />
                            </div>
                          )}
                        </div>
                        <div className="mt-4 flex items-center justify-between border-t border-black/80 pt-3 text-xs">
                          <span className="text-[#F2EDE8]/45 tabular-nums">
                            {new Date(page.updatedAt).toLocaleDateString('de-AT')}
                          </span>
                          <span className="inline-flex items-center gap-1 font-semibold text-[#5CD62E]">
                            Lesen <ArrowRight className="h-3 w-3" />
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {view === 'article' && activePage && (
              <ArticleReader
                key={activePage.slug}
                page={activePage}
                allPages={visiblePages}
                categories={db.categories}
                pageTypes={resolvePageTypes(resolvedSiteConfig)}
                hotspotMaps={db.hotspotMaps}
                knownSlugs={knownSlugs}
                recommendedMode={resolvedSiteConfig.recommendedMode}
                recommendedSlugs={resolvedSiteConfig.recommendedSlugs}
                recommendationNonce={recommendationNonce}
                activeFlameVoterKey={activeFlameVoterKey}
                activeEditors={pageLocks.filter(
                  (l) => l.pageId === activePage.id || l.slug === activePage.slug
                )}
                onRefreshPage={() => {
                  void fetchLatestServerDb();
                  void refreshPresence();
                  showToast('Artikel-Stand vom Server aktualisiert.');
                }}
                theaterMode={theaterMode}
                onToggleTheaterMode={() => setTheaterMode((v) => !v)}
                onEditPage={canEdit ? () => startEditPage(activePage) : undefined}
                onRestoreRevision={canEdit ? handleRestoreRevision : undefined}
                onNavigatePage={navigateToPage}
                onFlamePage={handleFlamePage}
                onNavigateCategory={(catName) => {
                  setSelectedCategory(catName);
                  navigateToView('categories');
                }}
              />
            )}

            {view === 'editor' && editingDraft && canEdit && (
              <BlockEditor
                key={editingDraft.isNew ? `new-${editingDraft.page.id}` : editingDraft.page.id}
                initialPage={editingDraft.page}
                isNewPage={editingDraft.isNew}
                allPages={db.pages}
                categories={db.categories}
                pageTypes={resolvePageTypes(resolvedSiteConfig)}
                templates={db.templates}
                hotspotMaps={db.hotspotMaps}
                canDelete={!editingDraft.isNew && db.pages.length > 1}
                activeOtherEditors={pageLocks.filter(
                  (l) =>
                    !l.isOwnSession &&
                    (l.pageId === editingDraft.page.id || l.slug === editingDraft.page.slug)
                )}
                onSave={handleSavePage}
                onDelete={handleDeletePage}
                onCancel={() => {
                  setEditingDraft(null);
                  setPreviewBackground(undefined);
                  setPreviewColorScheme(undefined);
                  setView(editingDraft.isNew ? 'articles' : 'article');
                }}
                onPreviewBackground={setPreviewBackground}
                onPreviewColorScheme={setPreviewColorScheme}
              />
            )}

            {view === 'editor' && (!editingDraft || !canEdit) && (
              <div className="aap-shadow-panel mx-auto max-w-lg space-y-4 rounded-2xl bg-[#131110]/95 p-8 text-center">
                <h2 className="font-display text-2xl font-semibold text-[#F2EDE8]">
                  Kein aktiver Entwurf geöffnet
                </h2>
                <p className="text-sm text-[#F2EDE8]/70">
                  Wähle einen Artikel aus, um ihn zu bearbeiten, oder kehre zur Übersicht zurück.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => navigateToView('articles')}
                    className="aap-gradient-bg rounded-full px-5 py-2 text-xs font-semibold text-white cursor-pointer"
                  >
                    Zu allen Artikeln
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateToView('home')}
                    className="aap-shadow-control rounded-full bg-[#0A0908] px-4 py-2 text-xs font-medium text-[#F2EDE8]/80 hover:text-[#F2EDE8] cursor-pointer"
                  >
                    Zur Startseite
                  </button>
                </div>
              </div>
            )}

            {view === 'categories' && (
              <div className="aap-shadow-panel aap-themed-sheet rounded-2xl bg-[#131110]/94 p-6 backdrop-blur-md sm:p-9">
                <CategoriesView
                  categories={db.categories}
                  pages={visiblePages}
                  pageTypes={resolvePageTypes(resolvedSiteConfig)}
                  selectedCategoryName={selectedCategory}
                  onSelectCategory={setSelectedCategory}
                  onNavigatePage={(slug) => navigateToPage(slug)}
                  onOpenCategoryGraph={(catName) => {
                    setGraphCategoryFilter(catName);
                    navigateToView('graph');
                  }}
                  onCreatePageInCategory={(catName) => startNewPage('', catName)}
                  onSaveCategory={handleSaveCategory}
                />
              </div>
            )}

            {view === 'map' && db.hotspotMaps.length > 0 && (
              <div className="aap-shadow-panel aap-themed-sheet space-y-4 rounded-2xl bg-[#131110]/94 p-3.5 backdrop-blur-md sm:p-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-black/80 pb-3">
                  <div>
                    <p className="grad-text inline-block text-[11px] font-semibold tracking-[0.2em] uppercase">
                      Interaktive Weltkarte
                    </p>
                    <h1 className="mt-0.5 font-display text-3xl font-semibold text-[#F2EDE8] sm:text-4xl">
                      Oberwelt &amp; Unterwelt
                    </h1>
                  </div>
                </div>
                <HotspotMapView
                  hotspotMaps={db.hotspotMaps}
                  hotspotMap={db.hotspotMaps[0]}
                  pages={visiblePages}
                  onNavigatePage={(slug) => navigateToPage(slug)}
                  onSaveMap={handleSaveMap}
                />
              </div>
            )}

            {view === 'graph' && (
              <div className="aap-shadow-panel aap-themed-sheet rounded-2xl bg-[#131110]/94 p-6 backdrop-blur-md sm:p-9">
                <LoreGraphView
                  pages={visiblePages}
                  categories={db.categories}
                  pageTypes={resolvePageTypes(resolvedSiteConfig)}
                  relations={db.relations}
                  selectedCategoryFilter={graphCategoryFilter}
                  onChangeCategoryFilter={setGraphCategoryFilter}
                  onNavigatePage={(slug) => navigateToPage(slug)}
                  onAddRelation={handleAddRelation}
                  onUpdateRelation={handleUpdateRelation}
                  onDeleteRelation={handleDeleteRelation}
                />
              </div>
            )}

            {view === 'timeline' && (
              <div className="aap-shadow-panel aap-themed-sheet rounded-2xl bg-[#131110]/94 p-6 backdrop-blur-md sm:p-9">
                <TimelineView
                  timelines={
                    db.timelines && db.timelines.length > 0
                      ? db.timelines
                      : SEED_WIKI_DATA.timelines || []
                  }
                  pages={visiblePages}
                  knownSlugs={knownSlugs}
                  onNavigatePage={(slug, missing) => navigateToPage(slug, missing)}
                  onSaveTimelines={canEdit ? handleSaveTimelines : undefined}
                />
              </div>
            )}
          </motion.div>
        </main>

        {/* AAP Footer */}
        <footer
          style={
            activeColorScheme?.enabled
              ? {
                  backgroundColor:
                    'color-mix(in srgb, var(--page-canvas) 92%, black)',
                }
              : undefined
          }
          className="relative z-10 border-t border-black/90 bg-[#0A0908]/95"
        >
          <div className="mx-auto max-w-[1280px] space-y-8 px-4 py-12 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-6">
              <div className="flex items-center gap-3">
                <img
                  src={withBasePath('/images/aap-logo.svg')}
                  alt="AAP Logo"
                  className="h-9 w-9 object-contain"
                />
                <span className="grad-text font-display text-3xl font-bold tracking-tight">
                  AAP
                </span>
              </div>
              <span className="grad-text font-display text-xl font-medium">
                Eine Welt. Viele Geschichten. Ein Universum.
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-black/80 pt-8 text-xs text-[#F2EDE8]/45">
              <span>
                © {currentYear} Austrian Anime Productions · In Zusammenarbeit mit Vantech Studios · {DEFAULT_APP_VERSION}
              </span>
              <div className="flex flex-wrap gap-6 text-[#F2EDE8]/70">
                <button
                  type="button"
                  onClick={() => navigateToView('articles')}
                  className="hover:text-[#E62310] cursor-pointer"
                >
                  Wiki-Archiv
                </button>
                <a
                  href="https://github.com/vantechstudios-git/Das-AAP-Wiki-Projekt"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#5CD62E] inline-flex items-center gap-1 transition-colors"
                >
                  <span>GitHub</span>
                  <ExternalLink className="h-3 w-3 text-[#4AB91E]" />
                </a>
                <button
                  type="button"
                  onClick={() => setLegalModal('impressum')}
                  className="hover:text-[#E62310] cursor-pointer"
                >
                  Impressum
                </button>
                <button
                  type="button"
                  onClick={() => setLegalModal('datenschutz')}
                  className="hover:text-[#E62310] cursor-pointer"
                >
                  Datenschutz
                </button>
              </div>
            </div>
          </div>
        </footer>
      </div>

      {/* Detached Header Navigation Popup */}
      {openNavPopup && (
        <div
          ref={navPopupRef}
          role="menu"
          style={{ top: openNavPopup.top, left: openNavPopup.left }}
          className="aap-top-accent aap-shadow-panel fixed z-50 max-h-[70vh] min-w-[235px] max-w-[300px] overflow-y-auto rounded-xl bg-[#131110]/95 py-1.5 backdrop-blur-md"
        >
          {renderDropdownContent(openNavPopup.menu)}
        </div>
      )}

      {/* Legal Modals */}
      {legalModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLegalModal(null)}
          className="fixed inset-0 z-50 flex items-end justify-end bg-[#050403]/75 p-4 backdrop-blur-sm sm:p-8"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="aap-top-accent aap-shadow-panel flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-gradient-to-b from-[#17140F] to-[#0F0C0A]"
          >
            <div className="flex items-start justify-between gap-4 border-b border-black/80 px-6 py-5">
              <div>
                <span className="block text-[11px] font-semibold tracking-[0.26em] uppercase text-[#4AB91E]">
                  {legalModal === 'impressum'
                    ? 'Rechtliche Informationen'
                    : 'Informationen nach DSGVO'}
                </span>
                <h2 className="mt-1 font-display text-3xl font-semibold text-[#F2EDE8]">
                  {legalModal === 'impressum' ? 'Impressum' : 'Datenschutz'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                aria-label="Schließen"
                className="aap-shadow-control flex h-10 w-10 items-center justify-center rounded-full bg-[#0A0908] text-[#F2EDE8] transition-colors hover:bg-[#C4170A] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 overflow-y-auto px-6 py-6 text-sm leading-relaxed text-[#F2EDE8]/78">
              {legalModal === 'impressum' ? (
                <>
                  <h3 className="font-display text-xl font-semibold text-[#F2EDE8]">
                    Medieninhaber &amp; Entwickler
                  </h3>
                  <p>
                    <strong className="font-semibold text-[#F2EDE8]">Lukas Forstner</strong>
                    <br />
                    Markenname: Vantech Studios
                    <br />
                    Wiener Neustädter Straße 24, Tür 2
                    <br />
                    2823 Pitten
                    <br />
                    Österreich
                  </p>
                  <p>
                    Gewerbeberechtigung seit{' '}
                    <strong className="font-semibold text-[#F2EDE8]">14.06.2026</strong>
                    <br />
                    Gewerbeart: Freies Gewerbe
                    <br />
                    Gewerbewortlaut: Dienstleistungen in der automatischen Datenverarbeitung und Informationstechnik
                    <br />
                    GISA-Zahl: 39837868
                    <br />
                    Behörde gemäß ECG: Bezirkshauptmannschaft Neunkirchen
                  </p>

                  <h3 className="pt-2 font-display text-xl font-semibold text-[#F2EDE8]">
                    Publisher im Google Play Store
                  </h3>
                  <p>
                    Vantech Studios tritt im Google Play Store unter dem Namen{' '}
                    <strong className="font-semibold text-[#F2EDE8]">
                      „Vantech Studios Publishing“
                    </strong>{' '}
                    als Publisher auf. Dabei handelt es sich um denselben Rechtsträger (Lukas Forstner). Es besteht keine separate rechtliche Einheit.
                  </p>

                  <h3 className="pt-2 font-display text-xl font-semibold text-[#F2EDE8]">
                    Kontakt
                  </h3>
                  <p>
                    E-Mail:{' '}
                    <a
                      href="mailto:vantechstudios@protonmail.com"
                      className="text-[#4AB91E] hover:underline"
                    >
                      vantechstudios@protonmail.com
                    </a>
                    <br />
                    Antwortzeit: innerhalb von 7 Werktagen
                  </p>

                  <h3 className="pt-2 font-display text-xl font-semibold text-[#F2EDE8]">
                    Rechtliche Hinweise
                  </h3>

                  <h4 className="font-display text-base font-semibold text-[#F2EDE8]">
                    Vertriebsweg
                  </h4>
                  <p>
                    Die Apps von Vantech Studios werden ausschließlich über den Google Play Store vertrieben und unterliegen dessen Nutzungsbedingungen. Es erfolgt kein direkter Vertrieb an Endkunden. „Simple Plane“ und „Skyfall“ sind kostenlos verfügbar. „Untergrund Raceways - Arena“ ist kostenpflichtig erhältlich.
                  </p>

                  <h4 className="font-display text-base font-semibold text-[#F2EDE8]">
                    Finanzierung
                  </h4>
                  <p>
                    Die Apps „Simple Plane“ und „Skyfall“ werden kostenlos angeboten und finanzieren sich über Werbeeinblendungen (Google AdMob). „Untergrund Raceways - Arena“ wird kostenpflichtig angeboten. Die Einnahmen dienen zur Deckung der Entwicklungskosten (Google Play Developer Fee, Asset-Käufe, etc.). Diese Website finanziert sich{' '}
                    <strong className="font-semibold text-[#F2EDE8]">nicht</strong> durch Werbung oder Datenverarbeitung.
                  </p>

                  <h4 className="font-display text-base font-semibold text-[#F2EDE8]">
                    Umsatzsteuer
                  </h4>
                  <p>
                    Keine Umsatzsteuer-ID gemäß §6 Abs. 1 Z 27 UStG (Kleinunternehmerregelung Österreich) — derzeitiger Umsatz unter der Kleinunternehmergrenze von €35.000/Jahr.
                  </p>

                  <h4 className="font-display text-base font-semibold text-[#F2EDE8]">
                    EU-Streitschlichtung
                  </h4>
                  <p>
                    Gemäß Verordnung über Online-Streitbeilegung in Verbraucherangelegenheiten (ODR-Verordnung) informieren wir über die Online-Streitbeilegungsplattform (OS-Plattform). Verbraucher haben die Möglichkeit, Beschwerden an die Online-Streitbeilegungsplattform der Europäischen Kommission unter{' '}
                    <a
                      href="http://ec.europa.eu/odr"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#4AB91E] hover:underline"
                    >
                      ec.europa.eu/odr
                    </a>{' '}
                    zu richten.
                  </p>

                  <h4 className="font-display text-base font-semibold text-[#F2EDE8]">
                    Urheberrecht
                  </h4>
                  <p>
                    Die Inhalte dieser Website (Datenschutzerklärung, Impressum) unterliegen dem österreichischen Urheberrecht. Die Apps „Simple Plane“, „Skyfall“, „Untergrund Raceways - Arena“ und alle dazugehörigen Assets (sofern nicht von Drittanbietern) sind geistiges Eigentum von Vantech Studios.
                  </p>

                  <h4 className="font-display text-base font-semibold text-[#F2EDE8]">
                    Haftungsausschluss
                  </h4>
                  <p>
                    Die Inhalte dieser Website und unserer Apps wurden mit größter Sorgfalt erstellt. Für die Richtigkeit, Vollständigkeit und Aktualität der Inhalte kann jedoch keine Gewähr übernommen werden. Als Diensteanbieter sind wir gemäß § 17 ECG für eigene Inhalte auf dieser Website verantwortlich.
                  </p>

                  <div className="my-4 border-t border-black/80" />

                  <h3 className="font-display text-xl font-semibold text-[#F2EDE8]">
                    Über die AAP
                  </h3>
                  <p>
                    <strong className="font-semibold text-[#F2EDE8]">
                      AAP – Austrian Anime Productions
                    </strong>{' '}
                    ist ein unabhängiges Kreativkollektiv, das unter dem Dach von Vantech Studios präsentiert wird. Die Inhalte, Werke und das AAP-Universum werden von den Mitgliedern des Kollektivs in Eigenverantwortung erstellt.
                  </p>

                  <p className="pt-2 text-xs text-[#F2EDE8]/45">
                    Stand: {new Date().toLocaleDateString('de-AT')}
                  </p>
                </>
              ) : (
                <>
                  <h3 className="font-display text-xl font-semibold text-[#F2EDE8]">
                    1. Allgemeines
                  </h3>
                  <p>
                    Der Schutz deiner persönlichen Daten ist uns ein Anliegen. Diese Website wurde so gestaltet, dass sie so wenig Daten wie möglich verarbeitet. Nachfolgend informieren wir dich darüber, welche Daten beim Besuch dieser Website verarbeitet werden — und, was wichtiger ist, welche nicht.
                  </p>

                  <h3 className="pt-2 font-display text-xl font-semibold text-[#F2EDE8]">
                    2. Verantwortlicher
                  </h3>
                  <p>
                    Verantwortlich für die Datenverarbeitung im Sinne der DSGVO ist:
                  </p>
                  <p>
                    <strong className="font-semibold text-[#F2EDE8]">Lukas Forstner</strong>
                    <br />
                    Markenname: Vantech Studios
                    <br />
                    Wiener Neustädter Straße 24, Tür 2
                    <br />
                    2823 Pitten
                    <br />
                    Österreich
                    <br />
                    E-Mail:{' '}
                    <a
                      href="mailto:vantechstudios@protonmail.com"
                      className="text-[#4AB91E] hover:underline"
                    >
                      vantechstudios@protonmail.com
                    </a>
                  </p>

                  <h3 className="pt-2 font-display text-xl font-semibold text-[#F2EDE8]">
                    3. Keine Verarbeitung personenbezogener Daten
                  </h3>
                  <p>
                    Diese Website ist so gestaltet, dass sie{' '}
                    <strong className="font-semibold text-[#F2EDE8]">
                      keine personenbezogenen Daten aktiv erhebt, speichert oder auswertet
                    </strong>
                    . Insbesondere:
                  </p>
                  <ul className="list-disc space-y-1.5 pl-5">
                    <li>Es werden keine Cookies gesetzt.</li>
                    <li>Es werden keine Analyse- oder Tracking-Dienste eingesetzt.</li>
                    <li>Es werden keine Kontaktformulare, Newsletter oder Kommentarfunktionen angeboten.</li>
                    <li>Es werden keine personenbezogenen Daten an Dritte übermittelt.</li>
                    <li>Es findet keine Profilbildung und kein Tracking über mehrere Websites hinweg statt.</li>
                  </ul>

                  <h3 className="pt-2 font-display text-xl font-semibold text-[#F2EDE8]">
                    4. Keine Speicherung von IP-Adressen
                  </h3>
                  <p>
                    Diese Website speichert keine IP-Adressen. Es findet keine Auswertung des Nutzerverhaltens statt. Die Website dient ausschließlich der Präsentation von Inhalten (Portfolio, Informationen zu Projekten und Werken des AAP-Universums).
                  </p>

                  <h3 className="pt-2 font-display text-xl font-semibold text-[#F2EDE8]">
                    5. Externe Inhalte
                  </h3>
                  <p>
                    Diese Website lädt Schriftarten von{' '}
                    <strong className="font-semibold text-[#F2EDE8]">Google Fonts</strong> (ein Dienst der Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Irland). Beim Aufruf der Seite wird deine IP-Adresse an Google übermittelt, damit die Schriftarten an deinen Browser ausgeliefert werden können. Dabei können auch Verbindungsdaten wie Browsertyp, Betriebssystem und Uhrzeit an Google übertragen werden.
                  </p>
                  <p>
                    Rechtsgrundlage für diese Verarbeitung ist Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse an einer einheitlichen und ansprechenden Darstellung der Website). Weitere Informationen findest du in der Datenschutzerklärung von Google:{' '}
                    <a
                      href="https://policies.google.com/privacy"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#4AB91E] hover:underline"
                    >
                      policies.google.com/privacy
                    </a>
                    .
                  </p>
                  <p>
                    Verlinkungen zu externen Websites (z. B. dem AAP-Wiki auf Fandom) erfolgen ausschließlich auf Grundlage eines Klicks durch die Nutzerin oder den Nutzer. Für die Datenverarbeitung auf verlinkten Seiten sind ausschließlich deren Betreiber verantwortlich.
                  </p>

                  <h3 className="pt-2 font-display text-xl font-semibold text-[#F2EDE8]">
                    6. Deine Rechte
                  </h3>
                  <p>
                    Da keine personenbezogenen Daten verarbeitet werden, entstehen dir durch den Besuch dieser Website keine datenschutzrechtlichen Risiken. Solltest du dennoch Fragen zum Datenschutz haben, kannst du dich jederzeit unter der oben angegebenen E-Mail-Adresse an uns wenden.
                  </p>
                  <p>
                    Grundsätzlich stehen dir – sofern personenbezogene Daten verarbeitet würden – die Rechte auf Auskunft, Berichtigung, Löschung, Einschränkung, Datenübertragbarkeit und Widerspruch zu. Da wir keine Daten verarbeiten, laufen diese Rechte ins Leere — das ist beabsichtigt.
                  </p>

                  <h3 className="pt-2 font-display text-xl font-semibold text-[#F2EDE8]">
                    7. Beschwerderecht
                  </h3>
                  <p>
                    Wenn du der Ansicht bist, dass die Verarbeitung deiner Daten gegen Datenschutzrecht verstößt, kannst du dich bei der zuständigen Aufsichtsbehörde beschweren:
                    <br />
                    Österreichische Datenschutzbehörde, Barichgasse 40–42, 1030 Wien, E-Mail:{' '}
                    <a
                      href="mailto:dsb@dsb.gv.at"
                      className="text-[#4AB91E] hover:underline"
                    >
                      dsb@dsb.gv.at
                    </a>
                  </p>

                  <h3 className="pt-2 font-display text-xl font-semibold text-[#F2EDE8]">
                    8. Änderungen
                  </h3>
                  <p>
                    Diese Datenschutzerklärung kann bei Bedarf angepasst werden, falls sich die Website oder die rechtlichen Rahmenbedingungen ändern.
                  </p>

                  <p className="pt-2 text-xs text-[#F2EDE8]/45">
                    Stand: {new Date().toLocaleDateString('de-AT')}
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Subtle Action Toast Banner */}
      {noticeBanner && (
        <div className="fixed right-4 bottom-4 z-50 flex items-center gap-3 rounded-xl border border-[#4AB91E]/40 bg-[#131110]/95 px-4 py-3 text-xs font-medium text-[#F2EDE8] shadow-2xl backdrop-blur-md">
          <span className="text-[#5CD62E]">{noticeBanner}</span>
          <button
            type="button"
            onClick={() => setNoticeBanner(null)}
            className="text-[#F2EDE8]/50 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Member Login Modal */}
      <MemberLoginModal
        isOpen={loginModalOpen}
        onClose={() => setLoginModalOpen(false)}
        onExportArchive={handleExportArchive}
        onImportArchive={handleImportArchive}
        onResetArchive={handleResetArchive}
      />
    </div>
  );
}

export function WikiShell(props: WikiShellProps) {
  return (
    <WikiAuthProvider>
      <WikiShellInner {...props} />
    </WikiAuthProvider>
  );
}
