'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  CrystalPortalNode,
  HeaderNavDropdown,
  HeaderNavIcon,
  HeaderNavLinkItem,
  HotspotMap,
  LoreRelation,
  SiteConfig,
  WikiCategory,
  WikiDatabase,
  WikiPage,
  WikiPageBackground,
  WikiPageColorScheme,
  WikiPageType,
  WikiRevision,
} from '@/types/wiki';
import { withBasePath } from '@/lib/assets';
import { slugifyTitle } from '@/lib/slug';
import { LocalStorageAdapter } from '@/lib/storage/adapter';
import { resolveSiteConfig } from '@/lib/site-config';
import { FrontPageView } from './FrontPageView';
import { ArticleReader } from './ArticleReader';
import { BlockEditor } from './BlockEditor';
import { CategoriesView } from './CategoriesView';
import { HotspotMapView } from './HotspotMapView';
import { LoreGraphView } from './LoreGraphView';
import { MemberLoginModal } from './MemberLoginModal';
import { CommandCenterTab, CommandCenterView } from './CommandCenterView';
import { useWikiAuth, WikiAuthProvider } from '@/lib/auth-context';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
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
  | 'command';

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

const PAGE_TYPE_LABEL: Record<WikiPageType, string> = {
  character: 'Charakter',
  work: 'Werk',
  location: 'Schauplatz',
  system: 'System',
  hub: 'Portal',
};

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
  const { user, token, isLoggedIn, role, canEdit, canCreate } = useWikiAuth();
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [db, setDb] = useState<WikiDatabase>(initialDb);
  const [activeSlug, setActiveSlug] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const p = params.get('page');
      if (p) return p;
    }
    return initialDb.pages[0]?.slug || 'rodriguez-sanchez';
  });

  const [view, setView] = useState<ActiveView>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('page')) return 'article';
      const v = params.get('view') as ActiveView | null;
      if (v) return v;
    }
    return 'home';
  });

  // Guests only see published articles; logged-in collective admins see drafts as well
  const visiblePages = useMemo(() => {
    if (isLoggedIn) return db.pages;
    return db.pages.filter((p) => p.status === 'published');
  }, [db.pages, isLoggedIn]);

  const activePage = useMemo(
    () => visiblePages.find((p) => p.slug === activeSlug) || visiblePages[0],
    [visiblePages, activeSlug]
  );

  const [commandTab, setCommandTab] = useState<CommandCenterTab>('storage');
  const [serverStorageConnected, setServerStorageConnected] = useState(false);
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
  const [articleFilter, setArticleFilter] = useState<'all' | WikiPageType>('all');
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

  const resolvedSiteConfig = useMemo(
    () => resolveSiteConfig(db.siteConfig),
    [db.siteConfig]
  );

  // Hydrate from physical server storage (/api/wiki) on Node.js, or fallback to LocalStorage on static export
  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const headers: Record<string, string> = {};
        if (token) headers.Authorization = `Bearer ${token}`;
        const res = await fetch(withBasePath('/api/wiki'), {
          headers,
          cache: 'no-store',
        });
        if (res.ok) {
          const data = (await res.json()) as {
            serverStorageAvailable?: boolean;
            db?: WikiDatabase;
            storageStats?: ServerStatsState;
          };
          if (active && data.serverStorageAvailable && data.db && Array.isArray(data.db.pages)) {
            setDb(data.db);
            setServerStorageConnected(true);
            if (data.storageStats) setServerStats(data.storageStats);
            return;
          }
        }
      } catch {
        // Static GitHub Pages fallback
      }

      const localLoaded = await storageAdapter.loadDatabase();
      if (active && localLoaded && Array.isArray(localLoaded.pages) && localLoaded.pages.length > 0) {
        setDb(localLoaded);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [token]);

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

  // Address Bar popstate listener for back/forward browser navigation
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      const urlPage = params.get('page');
      const urlView = params.get('view') as ActiveView | null;
      if (urlPage) {
        const found = db.pages.find((p) => p.slug === urlPage);
        if (found) {
          setActiveSlug(found.slug);
          setView('article');
        }
      } else if (urlView) {
        setView(urlView);
      } else {
        setView('home');
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [db.pages]);

  // Sync address bar URL and title when view or activePage changes
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const baseTitle = 'AAP Kanon Wiki';

    if (view === 'article' && activePage) {
      const pageUrl = `?page=${encodeURIComponent(activePage.slug)}`;
      if (window.location.search !== pageUrl) {
        window.history.pushState({ view: 'article', slug: activePage.slug }, '', pageUrl);
      }
      document.title = `${activePage.title} | ${baseTitle}`;
    } else if (view === 'home') {
      if (window.location.search) {
        window.history.pushState({ view: 'home' }, '', window.location.pathname);
      }
      document.title = `${baseTitle} - ${resolvedSiteConfig.heroSubheadline || 'Austrian Anime Productions Kanon Wiki'}`;
    } else {
      const viewUrl = `?view=${view}`;
      if (window.location.search !== viewUrl) {
        window.history.pushState({ view }, '', viewUrl);
      }
      const viewTitleMap: Record<string, string> = {
        articles: 'Alle Artikel',
        categories: 'Kategorien & Portale',
        map: 'Interaktive Karte',
        graph: 'Lore-Netzwerk',
        command: 'Kollektiv-Kommandozentrale',
        editor: 'Artikel-Editor',
      };
      document.title = `${viewTitleMap[view] || view} | ${baseTitle}`;
    }
  }, [view, activePage, resolvedSiteConfig]);

  const persistDb = (nextDb: WikiDatabase) => {
    setDb(nextDb);
    storageAdapter.saveDatabase(nextDb);

    if (token) {
      fetch(withBasePath('/api/wiki'), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ db: nextDb }),
      })
        .then(async (res) => {
          if (!res.ok) return;
          const data = (await res.json()) as { storageStats?: ServerStatsState };
          setServerStorageConnected(true);
          if (data.storageStats) setServerStats(data.storageStats);
        })
        .catch(() => {
          // Non-Node environment
        });
    }
  };

  const handleFlamePage = (slug: string): number => {
    let nextCount = 1;
    setDb((prevDb) => {
      const nextPages = prevDb.pages.map((p) => {
        if (p.slug === slug) {
          nextCount = (p.flames || 0) + 1;
          return { ...p, flames: nextCount };
        }
        return p;
      });
      const updated = { ...prevDb, pages: nextPages };
      persistDb(updated);
      return updated;
    });
    return nextCount;
  };

  const showToast = (msg: string) => {
    setNoticeBanner(msg);
    setTimeout(() => {
      setNoticeBanner((cur) => (cur === msg ? null : cur));
    }, 3500);
  };

  const knownSlugs = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of visiblePages) {
      map.set(p.slug, p.title);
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
    () => visiblePages.filter((p) => p.pageType === 'character'),
    [visiblePages]
  );
  const workPages = useMemo(
    () => visiblePages.filter((p) => p.pageType === 'work'),
    [visiblePages]
  );
  const worldPages = useMemo(
    () => visiblePages.filter((p) => p.pageType === 'location' || p.pageType === 'system'),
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
    const existing = visiblePages.find((p) => p.slug === slug);
    if (existing) {
      setActiveSlug(existing.slug);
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
      targetValue === 'graph'
    ) {
      if (targetValue === 'categories') setSelectedCategory(undefined);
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

  const handleSavePage = (updatedPage: WikiPage) => {
    let targetSlug = updatedPage.slug;
    const isExisting = db.pages.some((p) => p.id === updatedPage.id);
    if (!isExisting && db.pages.some((p) => p.slug === targetSlug)) {
      targetSlug = `${targetSlug}-${Date.now().toString(36).slice(-4)}`;
    }
    const finalPage: WikiPage = { ...updatedPage, slug: targetSlug };

    const nextPages = isExisting
      ? db.pages.map((p) => (p.id === finalPage.id ? finalPage : p))
      : [finalPage, ...db.pages];

    const nextCategories = [...db.categories];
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

    persistDb({
      ...db,
      pages: nextPages,
      categories: nextCategories,
    });
    setEditingDraft(null);
    setPreviewBackground(undefined);
    setPreviewColorScheme(undefined);
    setActiveSlug(finalPage.slug);
    setView('article');
    showToast(`„${finalPage.title}“ gespeichert.`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeletePage = (slug: string) => {
    const nextPages = db.pages.filter((p) => p.slug !== slug);
    const nextRelations = db.relations.filter(
      (r) => r.sourceSlug !== slug && r.targetSlug !== slug
    );
    persistDb({
      ...db,
      pages: nextPages,
      relations: nextRelations,
    });
    setEditingDraft(null);
    setPreviewBackground(undefined);
    setPreviewColorScheme(undefined);
    if (view !== 'command') {
      setView('articles');
    }
    showToast('Artikel entfernt.');
  };

  const handleDuplicatePage = (page: WikiPage) => {
    const stamp = Date.now().toString(36).slice(-4);
    const copyTitle = `${page.title} (Kopie)`;
    const copyPage: WikiPage = {
      ...structuredClone(page),
      id: `page-${Date.now().toString(36)}`,
      slug: `${page.slug}-kopie-${stamp}`,
      title: copyTitle,
      status: 'draft',
      updatedAt: new Date().toISOString(),
    };
    persistDb({
      ...db,
      pages: [copyPage, ...db.pages],
    });
    showToast(`„${copyTitle}“ als Entwurf dupliziert.`);
  };

  const handleTogglePageStatus = (slug: string) => {
    const nextPages = db.pages.map((p) =>
      p.slug === slug
        ? {
            ...p,
            status: (p.status === 'published' ? 'draft' : 'published') as 'published' | 'draft',
            updatedAt: new Date().toISOString(),
          }
        : p
    );
    persistDb({ ...db, pages: nextPages });
    showToast('Seitenstatus aktualisiert.');
  };

  const handleUpdateSiteConfig = (nextConfig: SiteConfig) => {
    persistDb({
      ...db,
      siteConfig: nextConfig,
    });
    showToast('Startseite, Kristalle & Header gespeichert.');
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
          blocks: structuredClone(activePage.blocks),
        },
        ...activePage.revisions.slice(0, 14),
      ],
    };
    handleSavePage(restored);
  };

  const handleSaveMap = (updatedMap: HotspotMap) => {
    const exists = db.hotspotMaps.some((m) => m.id === updatedMap.id);
    const nextMaps = exists
      ? db.hotspotMaps.map((m) => (m.id === updatedMap.id ? updatedMap : m))
      : [...db.hotspotMaps, updatedMap];
    persistDb({ ...db, hotspotMaps: nextMaps });
    showToast('Karten-Hotspots gespeichert.');
  };

  const handleAddRelation = (rel: LoreRelation) => {
    persistDb({ ...db, relations: [...db.relations, rel] });
    showToast('Relation verknüpft.');
  };

  const handleDeleteRelation = (id: string) => {
    persistDb({
      ...db,
      relations: db.relations.filter((r) => r.id !== id),
    });
    showToast('Relation entfernt.');
  };

  const handleSaveCategory = (cat: WikiCategory) => {
    const exists = db.categories.some((c) => c.slug === cat.slug);
    const nextCategories = exists
      ? db.categories.map((c) => (c.slug === cat.slug ? cat : c))
      : [...db.categories, cat];
    persistDb({ ...db, categories: nextCategories });
    showToast(`Kategorie „${cat.name}“ gespeichert.`);
  };

  const handleExportArchive = () => {
    const blob = new Blob([JSON.stringify(db, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aap-wiki-archiv-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportArchive = (jsonText: string): boolean => {
    try {
      const parsed = JSON.parse(jsonText) as WikiDatabase;
      if (!parsed || !Array.isArray(parsed.pages) || !Array.isArray(parsed.categories)) {
        return false;
      }
      persistDb(parsed);
      return true;
    } catch {
      return false;
    }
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
    return visiblePages.filter((p) => {
      if (articleFilter !== 'all' && p.pageType !== articleFilter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.subtitle.toLowerCase().includes(q) ||
        p.categories.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [visiblePages, articleFilter, articleSearch]);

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

  const belowHeadersStyle:
    | (React.CSSProperties & Record<`--${string}`, string>)
    | undefined = activeColorScheme?.enabled
    ? {
        ...(!pageBg || pageBg.mode === 'default'
          ? { backgroundColor: activeColorScheme.canvasColor }
          : {}),
        '--page-canvas': activeColorScheme.canvasColor,
        '--page-surface': activeColorScheme.surfaceColor,
        '--page-accent-1': activeColorScheme.accentPrimary,
        '--page-accent-2': activeColorScheme.accentSecondary,
        '--aap-red': activeColorScheme.accentPrimary,
        '--aap-green': activeColorScheme.accentSecondary,
        '--aap-green-bright': activeColorScheme.accentSecondary,
        '--aap-gradient': `linear-gradient(135deg, ${activeColorScheme.accentPrimary} 0%, ${activeColorScheme.accentSecondary} 100%)`,
      }
    : undefined;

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
      {/* Custom Page Background Layer */}
      {pageBg && pageBg.mode === 'gradient' && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 transition-opacity duration-500"
          style={{
            background: `radial-gradient(ellipse at 20% 18%, ${
              pageBg.color || '#250D0B'
            } 0%, transparent 62%), radial-gradient(ellipse at 82% 28%, ${
              pageBg.secondaryColor || '#0E1A0D'
            } 0%, transparent 60%), linear-gradient(180deg, ${
              pageBg.color || '#1D0A09'
            }88 0%, #0A0908 78%)`,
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

      {/* 1. HAUPTHEADERLEISTE (Brand | Search | Quick Icons + Counter + Admin Actions) */}
      <header className="sticky top-0 z-40 border-b border-black/90 bg-[#0A0908]/95 shadow-[0_8px_28px_rgba(0,0,0,0.72)] backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          {/* Brand */}
          <button
            type="button"
            onClick={() => navigateToView('home')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="aap-gradient-bg flex h-8 w-8 items-center justify-center rounded-lg font-display text-sm font-bold text-white shadow-[0_4px_14px_rgba(0,0,0,0.65)]">
              AAP
            </span>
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
              placeholder="Suche im AAP Wiki…"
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
                          {PAGE_TYPE_LABEL[res.pageType]} · {res.subtitle || res.categories.join(', ')}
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

          {/* Moved-Up Quick Icons, Counter & Admin/Member Controls */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Quick Icons (Kategorien, Weltkarte, Lore-Graph) */}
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
                onClick={() => navigateToView('graph')}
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

            {/* Compact Page Counter */}
            <button
              type="button"
              onClick={() => navigateToView('articles')}
              title="Alle Seiten im Wiki"
              className="aap-shadow-control hidden xl:inline-flex items-center gap-1.5 rounded-full bg-[#131110] px-3 py-1.5 text-xs text-[#F2EDE8]/75 hover:border-[#4AB91E]/50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="font-display italic font-bold text-[#5CD62E] tabular-nums">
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
              href="https://vantechstudios-git.github.io/Das-AAP-Wiki-Projekt/"
              target="_blank"
              rel="noopener noreferrer"
              title="Offizielle Live-Version auf GitHub Pages öffnen"
              className="aap-shadow-control hidden 2xl:inline-flex items-center gap-1.5 rounded-full bg-[#131110] px-3 py-1.5 text-xs font-medium text-[#F2EDE8]/80 hover:border-[#4AB91E]/60 hover:text-[#5CD62E] transition-colors whitespace-nowrap shrink-0"
            >
              <ExternalLink className="h-3 w-3 text-[#4AB91E]" />
              <span>GitHub Pages</span>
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
                placeholder="Wiki durchsuchen…"
                className="aap-shadow-inset w-full rounded-full bg-[#131110] py-1.5 pr-4 pl-9 text-xs text-[#F2EDE8] focus:outline-none"
              />
            </div>
            <nav className="flex flex-wrap gap-4 text-xs font-medium">
              <button
                type="button"
                onClick={() => navigateToView('home')}
                className="text-[#F2EDE8] cursor-pointer"
              >
                Startseite
              </button>
              <button
                type="button"
                onClick={() => navigateToView('articles')}
                className="text-[#F2EDE8] cursor-pointer"
              >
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
              <button
                type="button"
                onClick={() => navigateToView('map')}
                className="text-[#F2EDE8] cursor-pointer"
              >
                Weltkarte
              </button>
              <button
                type="button"
                onClick={() => navigateToView('graph')}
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

      {/* 2. DÜNNE EDITIERBARE NAVIGATIONSLEISTE (Detached Popup verhindert vertikales Ausdehnen) */}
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

      {/* ALLES UNTER DEN ZWEI HEADERN (individuelles Seiten-Farbschema greift genau hier) */}
      <div
        style={belowHeadersStyle}
        className={`relative z-10 flex flex-1 flex-col transition-colors duration-300 ${
          activeColorScheme?.enabled ? 'aap-page-themed' : ''
        }`}
      >
        {/* Main Content Container */}
        <main
          className={`relative z-10 mx-auto w-full flex-1 px-4 sm:px-6 ${
            view === 'home'
              ? 'max-w-[1280px] pt-0'
              : theaterMode || view === 'editor' || view === 'command'
              ? 'max-w-[1440px] pt-8 pb-16'
              : 'max-w-[1240px] pt-8 pb-16'
          }`}
        >
          <motion.div
            key={`${view}-${activeSlug}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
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

          {view === 'command' && isLoggedIn && (
            <CommandCenterView
              db={db}
              activeTab={commandTab}
              onTabChange={setCommandTab}
              serverStorageConnected={serverStorageConnected}
              serverStats={serverStats}
              onUpdateSiteConfig={handleUpdateSiteConfig}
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
                  <h1 className="mt-1 font-display italic text-4xl font-semibold text-[#F2EDE8] sm:text-5xl">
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
                      placeholder="Liste filtern…"
                      className="aap-shadow-inset rounded-full bg-[#0A0908] py-1.5 pr-4 pl-8 text-xs text-[#F2EDE8] placeholder:text-[#F2EDE8]/40 focus:border-[#C4170A] focus:outline-none"
                    />
                  </div>

                  <div className="aap-shadow-inset flex flex-wrap items-center gap-1 rounded-xl bg-[#0A0908] p-1">
                    {(
                      [
                        ['all', 'Alle'],
                        ['character', 'Charaktere'],
                        ['location', 'Orte'],
                        ['work', 'Werke'],
                        ['system', 'Systeme'],
                      ] as const
                    ).map(([key, label]) => (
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
                {filteredArticles.map((page) => (
                  <button
                    key={page.slug}
                    type="button"
                    onClick={() => navigateToPage(page.slug)}
                    className="aap-top-accent aap-shadow-control aap-themed-card group flex flex-col justify-between overflow-hidden rounded-2xl bg-[#0A0908] p-5 text-left transition-all hover:-translate-y-0.5 hover:border-[#C4170A]/65 cursor-pointer"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-[#F2EDE8]/55">
                        <span className="font-semibold text-[#F0715E]">
                          {PAGE_TYPE_LABEL[page.pageType]}
                          {page.status === 'draft' ? ' · Entwurf' : ''}
                        </span>
                        <span className="truncate">
                          {page.categories.join(' · ')}
                        </span>
                      </div>
                      <h2 className="mt-2 font-display italic text-2xl font-semibold text-[#F2EDE8] group-hover:text-[#5CD62E]">
                        {page.title}
                      </h2>
                      <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#F2EDE8]/65">
                        {page.summary || page.subtitle}
                      </p>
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
                ))}
              </div>
            </div>
          )}

          {view === 'article' && activePage && (
            <ArticleReader
              key={activePage.slug}
              page={activePage}
              allPages={visiblePages}
              hotspotMaps={db.hotspotMaps}
              knownSlugs={knownSlugs}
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
              initialPage={editingDraft.page}
              isNewPage={editingDraft.isNew}
              allPages={db.pages}
              categories={db.categories}
              templates={db.templates}
              hotspotMaps={db.hotspotMaps}
              canDelete={!editingDraft.isNew && db.pages.length > 1}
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

          {view === 'categories' && (
            <div className="aap-shadow-panel aap-themed-sheet rounded-2xl bg-[#131110]/94 p-6 backdrop-blur-md sm:p-9">
              <CategoriesView
                categories={db.categories}
                pages={visiblePages}
                selectedCategoryName={selectedCategory}
                onSelectCategory={setSelectedCategory}
                onNavigatePage={(slug) => navigateToPage(slug)}
                onCreatePageInCategory={(catName) => startNewPage('', catName)}
                onSaveCategory={handleSaveCategory}
              />
            </div>
          )}

          {view === 'map' && db.hotspotMaps[0] && (
            <div className="aap-shadow-panel aap-themed-sheet space-y-6 rounded-2xl bg-[#131110]/94 p-6 backdrop-blur-md sm:p-9">
              <div className="border-b border-black/80 pb-4">
                <p className="grad-text inline-block text-xs font-semibold tracking-[0.2em] uppercase">
                  Interaktive Umgebungskarte
                </p>
                <h1 className="mt-1 font-display italic text-4xl font-semibold text-[#F2EDE8] sm:text-5xl">
                  Weltkarte &amp; Schauplätze
                </h1>
              </div>
              <HotspotMapView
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
                relations={db.relations}
                onNavigatePage={(slug) => navigateToPage(slug)}
                onAddRelation={handleAddRelation}
                onDeleteRelation={handleDeleteRelation}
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
              <span className="grad-text font-display text-3xl font-bold tracking-tight">
                AAP
              </span>
              <span className="grad-text font-display italic text-xl font-medium">
                Eine Welt. Viele Geschichten. Ein Universum.
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-black/80 pt-8 text-xs text-[#F2EDE8]/45">
              <span>
                © {currentYear} Austrian Anime Productions · In Zusammenarbeit mit Vantech Studios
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
                  href="https://vantechstudios-git.github.io/Das-AAP-Wiki-Projekt/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#5CD62E] inline-flex items-center gap-1 transition-colors"
                >
                  <span>GitHub Pages</span>
                  <ExternalLink className="h-3 w-3 text-[#4AB91E]" />
                </a>
                <a
                  href="https://github.com/vantechstudios-git/Das-AAP-Wiki-Projekt"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#5CD62E] inline-flex items-center gap-1 transition-colors"
                >
                  <span>GitHub Repo</span>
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

      {/* Detached Header Navigation Popup (verhindert Ausdehnen der Nav-Leiste) */}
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
                <h2 className="mt-1 font-display italic text-3xl font-semibold text-[#F2EDE8]">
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

            <div className="space-y-4 overflow-y-auto px-6 py-6 text-sm leading-relaxed text-[#F2EDE8]/70">
              {legalModal === 'impressum' ? (
                <>
                  <h3 className="font-display italic text-xl font-semibold text-[#F2EDE8]">
                    Medieninhaber &amp; Entwickler
                  </h3>
                  <p>
                    <strong className="font-medium text-[#F2EDE8]">Lukas Forstner</strong>
                    <br />
                    Markenname: Vantech Studios
                    <br />
                    Wiener Neustädter Straße 24, Tür 2, 2823 Pitten, Österreich
                  </p>
                  <p>
                    GISA-Zahl: 39837868 · Bezirkshauptmannschaft Neunkirchen
                    <br />
                    E-Mail:{' '}
                    <a
                      href="mailto:vantechstudios@protonmail.com"
                      className="text-[#4AB91E] hover:underline"
                    >
                      vantechstudios@protonmail.com
                    </a>
                  </p>
                  <h3 className="pt-2 font-display italic text-xl font-semibold text-[#F2EDE8]">
                    Über die AAP
                  </h3>
                  <p>
                    <strong className="font-medium text-[#F2EDE8]">
                      AAP – Austrian Anime Productions
                    </strong>{' '}
                    ist ein unabhängiges Kreativkollektiv, das unter dem Dach von Vantech Studios präsentiert wird. Die Inhalte, Werke und das AAP-Universum werden von den Mitgliedern des Kollektivs in Eigenverantwortung erstellt.
                  </p>
                </>
              ) : (
                <>
                  <h3 className="font-display italic text-xl font-semibold text-[#F2EDE8]">
                    Datenschutzhinweise
                  </h3>
                  <p>
                    Verantwortlich im Sinne der DSGVO ist{' '}
                    <strong className="font-medium text-[#F2EDE8]">Lukas Forstner</strong>{' '}
                    (Vantech Studios), Wiener Neustädter Straße 24, Tür 2, 2823 Pitten, Österreich.
                  </p>
                  <p>
                    Diese Anwendung speichert keine Tracking-Cookies, Werbenetzwerke oder Drittanbieter-Analyse-Dienste. Kollektiv-Inhalte werden physisch auf dem jeweiligen Host-System verwaltet.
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
