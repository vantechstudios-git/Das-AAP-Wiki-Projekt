'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  HotspotMap,
  LoreRelation,
  WikiCategory,
  WikiDatabase,
  WikiPage,
  WikiPageBackground,
  WikiPageType,
  WikiRevision,
} from '@/types/wiki';
import { withBasePath } from '@/lib/assets';
import { slugifyTitle } from '@/lib/slug';
import { LocalStorageAdapter } from '@/lib/storage/adapter';
import { FrontPageView } from './FrontPageView';
import { ArticleReader } from './ArticleReader';
import { BlockEditor } from './BlockEditor';
import { CategoriesView } from './CategoriesView';
import { HotspotMapView } from './HotspotMapView';
import { LoreGraphView } from './LoreGraphView';
import { MemberLoginModal } from './MemberLoginModal';
import { useWikiAuth, WikiAuthProvider } from '@/lib/auth-context';
import {
  ArrowRight,
  ChevronDown,
  Compass,
  ExternalLink,
  FolderTree,
  MapPin,
  Menu,
  Network,
  Plus,
  Search,
  Shield,
  Sparkles,
  User,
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
  | 'graph';
type HeaderMenu = 'explore' | 'characters' | 'works' | 'world' | null;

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

function WikiShellInner({ initialDb }: WikiShellProps) {
  const { user, isLoggedIn, role, canEdit, canCreate } = useWikiAuth();
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [db, setDb] = useState<WikiDatabase>(initialDb);
  const [view, setView] = useState<ActiveView>('home');
  const [activeSlug, setActiveSlug] = useState<string>(
    initialDb.pages[0]?.slug || 'rodriguez-sanchez'
  );
  const [editingDraft, setEditingDraft] = useState<{
    page: WikiPage;
    isNew: boolean;
  } | null>(null);
  const [previewBackground, setPreviewBackground] = useState<
    WikiPageBackground | undefined
  >(undefined);
  const [noticeBanner, setNoticeBanner] = useState<string | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<string | undefined>(undefined);
  const [articleFilter, setArticleFilter] = useState<'all' | WikiPageType>('all');
  const [articleSearch, setArticleSearch] = useState('');
  const [globalQuery, setGlobalQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [openMenu, setOpenMenu] = useState<HeaderMenu>(null);
  const [theaterMode, setTheaterMode] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [legalModal, setLegalModal] = useState<'impressum' | 'datenschutz' | null>(
    null
  );

  const navRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  // Hydrate collective edits from browser LocalStorage
  useEffect(() => {
    let active = true;
    storageAdapter.loadDatabase().then((loaded) => {
      if (active && loaded && Array.isArray(loaded.pages) && loaded.pages.length > 0) {
        setDb(loaded);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const persistDb = (nextDb: WikiDatabase) => {
    setDb(nextDb);
    storageAdapter.saveDatabase(nextDb);
  };

  const showToast = (msg: string) => {
    setNoticeBanner(msg);
    setTimeout(() => {
      setNoticeBanner((cur) => (cur === msg ? null : cur));
    }, 3500);
  };

  // Guests only see published articles; logged-in members also see drafts
  const visiblePages = useMemo(() => {
    if (isLoggedIn) return db.pages;
    return db.pages.filter((p) => p.status === 'published');
  }, [db.pages, isLoggedIn]);

  const knownSlugs = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of visiblePages) {
      map.set(p.slug, p.title);
    }
    return map;
  }, [visiblePages]);

  const activePage = useMemo(
    () => visiblePages.find((p) => p.slug === activeSlug) || visiblePages[0],
    [visiblePages, activeSlug]
  );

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

  const startNewPage = (presetTitle = '', presetCategory?: string) => {
    if (!canCreate) {
      setLoginModalOpen(true);
      return;
    }
    const blankPage = buildBlankWikiPage(presetTitle, presetCategory);
    setEditingDraft({ page: blankPage, isNew: true });
    setOpenMenu(null);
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
    setOpenMenu(null);
    setSearchFocused(false);
    setGlobalQuery('');
    const existing = visiblePages.find((p) => p.slug === slug);
    if (existing) {
      setActiveSlug(existing.slug);
      setEditingDraft(null);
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
    setOpenMenu(null);
    if (target !== 'editor') {
      setEditingDraft(null);
      setPreviewBackground(undefined);
    }
    setView(target);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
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

    // Ensure any newly entered categories are tracked in db.categories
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
    setView('articles');
    showToast('Artikel entfernt.');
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
      setDb(fresh);
      setEditingDraft(null);
      setPreviewBackground(undefined);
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

  // Active custom background when viewing or editing an article
  const pageBg =
    view === 'editor'
      ? previewBackground
      : view === 'article'
      ? activePage?.background
      : undefined;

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

      {/* 1. TOP BAR (Brand | Search | Quick Actions) */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0A0908]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1380px] items-center justify-between gap-4 px-4 py-2.5 sm:px-6">
          {/* Brand */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigateToView('home')}
              className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="aap-gradient-bg flex h-8 w-8 items-center justify-center rounded-lg font-display text-sm font-bold text-white">
                AAP
              </span>
              <span className="grad-text font-display text-xl font-bold tracking-tight">
                Das AAP Wiki
              </span>
            </button>
          </div>

          {/* Global Search Bar */}
          <div ref={searchRef} className="relative hidden max-w-md flex-1 md:block">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-[#F2EDE8]/45" />
            <input
              type="search"
              value={globalQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setGlobalQuery(e.target.value);
                setSearchFocused(true);
              }}
              placeholder="Suche im AAP Wiki (z. B. Rodriguez, Bad Vöslau)…"
              className="w-full rounded-full border border-white/15 bg-[#131110] py-1.5 pr-4 pl-9 text-xs text-[#F2EDE8] placeholder:text-[#F2EDE8]/40 focus:border-[#C4170A] focus:outline-none"
            />

            {searchFocused && globalQuery.trim() && (
              <div className="absolute right-0 left-0 top-full z-50 mt-2 max-h-72 overflow-y-auto rounded-2xl border border-white/15 bg-[#131110] shadow-2xl">
                {globalSearchResults.length > 0 ? (
                  globalSearchResults.map((res) => (
                    <button
                      key={res.slug}
                      type="button"
                      onClick={() => navigateToPage(res.slug)}
                      className="flex w-full items-center justify-between border-b border-white/10 px-4 py-2.5 text-left text-xs hover:bg-white/[0.05] cursor-pointer"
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

          {/* Quick Nav & Member Actions */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={openRandomPage}
              title="Zufälligen Artikel öffnen"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#131110] px-3.5 py-1.5 text-xs font-medium text-[#F2EDE8]/80 hover:border-[#4AB91E]/60 hover:text-[#F2EDE8] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#4AB91E]" />
              <span>Zufällig</span>
            </button>

            {canCreate && (
              <button
                type="button"
                onClick={() => startNewPage()}
                className="aap-gradient-bg hidden sm:inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Neue Seite</span>
              </button>
            )}

            {/* Member Login / Status Button */}
            <button
              type="button"
              onClick={() => setLoginModalOpen(true)}
              title={isLoggedIn ? `Angemeldet als ${user?.displayName} (${role})` : 'Kollektiv-Mitgliederbereich öffnen'}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isLoggedIn
                  ? 'border-[#4AB91E]/60 bg-[#4AB91E]/20 text-[#5CD62E] hover:bg-[#4AB91E]/30'
                  : 'border-white/15 bg-[#131110] text-[#F2EDE8]/80 hover:border-[#4AB91E]/60 hover:text-[#5CD62E]'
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
              className="hidden lg:inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-[#F2EDE8]/80 hover:border-[#4AB91E]/60 hover:text-[#5CD62E] transition-colors whitespace-nowrap shrink-0"
            >
              <ExternalLink className="h-3 w-3 text-[#4AB91E]" />
              <span>GitHub Pages</span>
            </a>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Menü"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 text-[#F2EDE8] md:hidden cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-white/10 bg-[#0A0908] px-4 py-3 md:hidden space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#F2EDE8]/45" />
              <input
                type="search"
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
                placeholder="Wiki durchsuchen…"
                className="w-full rounded-full border border-white/15 bg-[#131110] py-1.5 pr-4 pl-9 text-xs text-[#F2EDE8]"
              />
            </div>
            <nav className="flex flex-wrap gap-4 text-xs font-medium">
              <button type="button" onClick={() => navigateToView('home')} className="text-[#F2EDE8] cursor-pointer">
                Startseite
              </button>
              <button type="button" onClick={() => navigateToView('articles')} className="text-[#F2EDE8] cursor-pointer">
                Artikel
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
              <button type="button" onClick={() => navigateToView('graph')} className="text-[#F2EDE8] cursor-pointer">
                Lore-Graph
              </button>
            </nav>
          </div>
        )}
      </header>

      {/* 2. FANDOM COMMUNITY BANNER (Dropdown Tabs + Counter + Quick Icons) */}
      <div
        ref={navRef}
        className="relative z-30 border-b border-white/10 bg-[#131110]/90 backdrop-blur-md"
        style={{
          backgroundImage:
            'linear-gradient(90deg, rgba(196,23,10,0.22) 0%, rgba(122,74,30,0.14) 50%, rgba(74,139,58,0.22) 100%)',
        }}
      >
        <div className="mx-auto flex max-w-[1380px] flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-6">
            <button
              type="button"
              onClick={() => navigateToView('home')}
              className="hidden sm:inline-flex items-baseline gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="font-display italic text-lg font-semibold text-[#F2EDE8]">
                Austrian Anime Productions
              </span>
            </button>

            {/* Dropdown Wiki Navigation Tabs */}
            <nav aria-label="Wiki-Bereiche" className="flex flex-wrap items-center gap-1 sm:gap-2 text-xs font-semibold tracking-wide uppercase">
              {/* Erkunden */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenMenu((m) => (m === 'explore' ? null : 'explore'))}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    openMenu === 'explore'
                      ? 'bg-white/10 text-[#5CD62E]'
                      : 'text-[#F2EDE8]/85 hover:bg-white/[0.06] hover:text-[#F2EDE8]'
                  }`}
                >
                  <Compass className="h-3.5 w-3.5 text-[#5CD62E]" />
                  <span>Erkunden</span>
                  <ChevronDown className="h-3 w-3 opacity-70" />
                </button>

                {openMenu === 'explore' && (
                  <div className="aap-top-accent absolute top-full left-0 z-50 mt-2 w-56 overflow-hidden rounded-xl border border-white/15 bg-[#131110] py-1.5 normal-case shadow-2xl">
                    <button
                      type="button"
                      onClick={() => navigateToView('home')}
                      className="flex w-full items-center justify-between px-4 py-2 text-left text-xs font-medium text-[#F2EDE8] hover:bg-white/[0.05] cursor-pointer"
                    >
                      <span>Startseite &amp; Portal</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateToView('articles')}
                      className="flex w-full items-center justify-between px-4 py-2 text-left text-xs font-medium text-[#F2EDE8] hover:bg-white/[0.05] cursor-pointer"
                    >
                      <span>Alle Wiki-Artikel</span>
                      <span className="font-mono text-[10px] text-[#5CD62E]">{visiblePages.length}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory(undefined);
                        navigateToView('categories');
                      }}
                      className="flex w-full items-center justify-between px-4 py-2 text-left text-xs font-medium text-[#F2EDE8] hover:bg-white/[0.05] cursor-pointer"
                    >
                      <span>Kategorien-Verzeichnis</span>
                      <span className="font-mono text-[10px] text-[#F2EDE8]/50">{db.categories.length}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateToView('map')}
                      className="flex w-full items-center justify-between px-4 py-2 text-left text-xs font-medium text-[#F2EDE8] hover:bg-white/[0.05] cursor-pointer"
                    >
                      <span>Interaktive Weltkarte</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateToView('graph')}
                      className="flex w-full items-center justify-between px-4 py-2 text-left text-xs font-medium text-[#F2EDE8] hover:bg-white/[0.05] cursor-pointer"
                    >
                      <span>Lore-Graph</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Charaktere */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenMenu((m) => (m === 'characters' ? null : 'characters'))}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    openMenu === 'characters'
                      ? 'bg-white/10 text-[#5CD62E]'
                      : 'text-[#F2EDE8]/85 hover:bg-white/[0.06] hover:text-[#F2EDE8]'
                  }`}
                >
                  <span>Charaktere</span>
                  <ChevronDown className="h-3 w-3 opacity-70" />
                </button>

                {openMenu === 'characters' && (
                  <div className="aap-top-accent absolute top-full left-0 z-50 mt-2 w-60 overflow-hidden rounded-xl border border-white/15 bg-[#131110] py-1.5 normal-case shadow-2xl">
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
                    <div className="mt-1 border-t border-white/10 pt-1">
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
                  </div>
                )}
              </div>

              {/* Werke */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenMenu((m) => (m === 'works' ? null : 'works'))}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    openMenu === 'works'
                      ? 'bg-white/10 text-[#5CD62E]'
                      : 'text-[#F2EDE8]/85 hover:bg-white/[0.06] hover:text-[#F2EDE8]'
                  }`}
                >
                  <span>Filme / Bücher / Games</span>
                  <ChevronDown className="h-3 w-3 opacity-70" />
                </button>

                {openMenu === 'works' && (
                  <div className="aap-top-accent absolute top-full left-0 z-50 mt-2 w-64 overflow-hidden rounded-xl border border-white/15 bg-[#131110] py-1.5 normal-case shadow-2xl">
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
                    <div className="mt-1 border-t border-white/10 pt-1">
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
                  </div>
                )}
              </div>

              {/* Welt */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenMenu((m) => (m === 'world' ? null : 'world'))}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    openMenu === 'world'
                      ? 'bg-white/10 text-[#5CD62E]'
                      : 'text-[#F2EDE8]/85 hover:bg-white/[0.06] hover:text-[#F2EDE8]'
                  }`}
                >
                  <span>Welt &amp; Systeme</span>
                  <ChevronDown className="h-3 w-3 opacity-70" />
                </button>

                {openMenu === 'world' && (
                  <div className="aap-top-accent absolute top-full left-0 z-50 mt-2 w-64 overflow-hidden rounded-xl border border-white/15 bg-[#131110] py-1.5 normal-case shadow-2xl">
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
                    <div className="mt-1 border-t border-white/10 pt-1">
                      <button
                        type="button"
                        onClick={() => navigateToView('map')}
                        className="w-full px-4 py-2 text-left text-[11px] font-semibold text-[#5CD62E] hover:bg-white/[0.05] cursor-pointer"
                      >
                        Interaktive Weltkarte öffnen →
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </nav>
          </div>

          {/* Right Counter + Quick Icons */}
          <div className="hidden lg:flex items-center gap-4 shrink-0">
            <div className="text-right leading-none">
              <span className="block font-display italic text-lg font-bold text-[#5CD62E] tabular-nums">
                {visiblePages.length}
              </span>
              <span className="text-[9px] font-semibold tracking-[0.18em] uppercase text-[#F2EDE8]/65">
                Seiten
              </span>
            </div>

            <div className="flex items-center overflow-hidden rounded-lg border border-white/15 bg-[#0A0908]/60">
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory(undefined);
                  navigateToView('categories');
                }}
                title="Kategorien"
                className={`p-2 transition-colors cursor-pointer ${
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
                className={`border-l border-white/15 p-2 transition-colors cursor-pointer ${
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
                className={`border-l border-white/15 p-2 transition-colors cursor-pointer ${
                  view === 'graph'
                    ? 'bg-[#4AB91E]/20 text-[#5CD62E]'
                    : 'text-[#F2EDE8]/70 hover:text-[#F2EDE8]'
                }`}
              >
                <Network className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Container */}
      <main
        className={`relative z-10 mx-auto w-full flex-1 px-4 sm:px-6 ${
          view === 'home'
            ? 'max-w-[1280px] pt-0'
            : theaterMode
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
              onNavigatePage={navigateToPage}
              onNavigateView={(v) => navigateToView(v)}
              onSelectCategory={(catName) => {
                setSelectedCategory(catName);
                navigateToView('categories');
              }}
            />
          )}

          {view === 'articles' && (
            <div className="space-y-8 rounded-2xl border border-white/12 bg-[#131110]/94 p-6 backdrop-blur-md shadow-[0_24px_80px_rgba(0,0,0,0.65)] sm:p-9">
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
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
                      className="aap-gradient-bg inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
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
                      className="rounded-full border border-white/15 bg-[#0A0908] py-1.5 pr-4 pl-8 text-xs text-[#F2EDE8] placeholder:text-[#F2EDE8]/40 focus:border-[#C4170A] focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-1 rounded-xl border border-white/10 bg-[#0A0908] p-1">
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
                    className="aap-top-accent group flex flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-[#0A0908] p-5 text-left transition-all hover:-translate-y-0.5 hover:border-[#C4170A]/45 cursor-pointer"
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
                    <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-xs">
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
              page={activePage}
              allPages={visiblePages}
              hotspotMaps={db.hotspotMaps}
              knownSlugs={knownSlugs}
              theaterMode={theaterMode}
              onToggleTheaterMode={() => setTheaterMode((v) => !v)}
              onEditPage={canEdit ? () => startEditPage(activePage) : undefined}
              onRestoreRevision={canEdit ? handleRestoreRevision : undefined}
              onNavigatePage={navigateToPage}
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
                setView(editingDraft.isNew ? 'articles' : 'article');
              }}
              onPreviewBackground={setPreviewBackground}
            />
          )}

          {view === 'categories' && (
            <div className="rounded-2xl border border-white/12 bg-[#131110]/94 p-6 backdrop-blur-md shadow-[0_24px_80px_rgba(0,0,0,0.65)] sm:p-9">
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
            <div className="space-y-6 rounded-2xl border border-white/12 bg-[#131110]/94 p-6 backdrop-blur-md shadow-[0_24px_80px_rgba(0,0,0,0.65)] sm:p-9">
              <div className="border-b border-white/10 pb-4">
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
            <div className="rounded-2xl border border-white/12 bg-[#131110]/94 p-6 backdrop-blur-md shadow-[0_24px_80px_rgba(0,0,0,0.65)] sm:p-9">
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
      <footer className="relative z-10 border-t border-white/10 bg-[#0A0908]/95">
        <div className="mx-auto max-w-[1280px] space-y-8 px-4 py-12 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-6">
            <span className="grad-text font-display text-3xl font-bold tracking-tight">
              AAP
            </span>
            <span className="grad-text font-display italic text-xl font-medium">
              Eine Welt. Viele Geschichten. Ein Universum.
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-8 text-xs text-[#F2EDE8]/45">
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
            className="aap-top-accent flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-b from-[#17140F] to-[#0F0C0A] shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-white/10 px-6 py-5">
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
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/[0.03] text-[#F2EDE8] transition-colors hover:bg-[#C4170A] cursor-pointer"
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
                    Diese interaktive Vorschau speichert keine personenbezogenen Daten. Es werden keine Tracking-Cookies, Werbenetzwerke oder Analyse-Dienste eingesetzt.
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
