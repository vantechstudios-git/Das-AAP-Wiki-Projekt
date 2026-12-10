'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CrystalPortalNode,
  CrystalTone,
  HotspotMap,
  SiteConfig,
  WikiCategory,
  WikiPage,
} from '@/types/wiki';
import { DEFAULT_SITE_CONFIG } from '@/lib/site-config';
import { withBasePath } from '@/lib/assets';
import {
  ArrowRight,
  BookOpen,
  Clock,
  Compass,
  ExternalLink,
  Film,
  Globe,
  MapPin,
  Network,
  Pencil,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';

interface FrontPageViewProps {
  pages: WikiPage[];
  categories: WikiCategory[];
  hotspotMap?: HotspotMap;
  siteConfig: SiteConfig;
  isAdmin?: boolean;
  onEditFrontPage?: () => void;
  onNavigateCrystal?: (crystal: CrystalPortalNode) => void;
  onNavigatePage: (slug: string, missingTitle?: string) => void;
  onNavigateView: (view: 'articles' | 'categories' | 'map' | 'graph' | 'timeline') => void;
  onSelectCategory: (catName: string) => void;
}

const TONE_PALETTE: Record<
  CrystalTone,
  {
    core: string;
    facetLight: string;
    facetMid: string;
    facetDark: string;
    borderHover: string;
    glow: string;
    badgeText: string;
  }
> = {
  emerald: {
    core: '#4AB91E',
    facetLight: '#8CF464',
    facetMid: '#2D8A1A',
    facetDark: '#0D270A',
    borderHover: 'hover:border-[#4AB91E]',
    glow: 'group-hover:shadow-[0_0_40px_rgba(74,185,30,0.55)]',
    badgeText: 'text-[#5CD62E]',
  },
  crimson: {
    core: '#C4170A',
    facetLight: '#FF6B5B',
    facetMid: '#8F130B',
    facetDark: '#2B0706',
    borderHover: 'hover:border-[#C4170A]',
    glow: 'group-hover:shadow-[0_0_40px_rgba(196,23,10,0.55)]',
    badgeText: 'text-[#F0715E]',
  },
  amber: {
    core: '#D97706',
    facetLight: '#FCD34D',
    facetMid: '#B45309',
    facetDark: '#361502',
    borderHover: 'hover:border-amber-400',
    glow: 'group-hover:shadow-[0_0_40px_rgba(217,119,6,0.55)]',
    badgeText: 'text-amber-300',
  },
  jade: {
    core: '#10B981',
    facetLight: '#6EE7B7',
    facetMid: '#047857',
    facetDark: '#04382B',
    borderHover: 'hover:border-emerald-400',
    glow: 'group-hover:shadow-[0_0_40px_rgba(16,185,129,0.55)]',
    badgeText: 'text-emerald-300',
  },
  sapphire: {
    core: '#2563EB',
    facetLight: '#93C5FD',
    facetMid: '#1D4ED8',
    facetDark: '#0B1E48',
    borderHover: 'hover:border-blue-400',
    glow: 'group-hover:shadow-[0_0_40px_rgba(37,99,235,0.55)]',
    badgeText: 'text-blue-300',
  },
  amethyst: {
    core: '#9333EA',
    facetLight: '#D8B4FE',
    facetMid: '#7E22CE',
    facetDark: '#26064A',
    borderHover: 'hover:border-purple-400',
    glow: 'group-hover:shadow-[0_0_40px_rgba(147,51,234,0.55)]',
    badgeText: 'text-purple-300',
  },
  ruby: {
    core: '#E11D48',
    facetLight: '#FDA4AF',
    facetMid: '#BE123C',
    facetDark: '#3D0414',
    borderHover: 'hover:border-rose-400',
    glow: 'group-hover:shadow-[0_0_40px_rgba(225,29,72,0.55)]',
    badgeText: 'text-rose-300',
  },
  cyan: {
    core: '#06B6D4',
    facetLight: '#67E8F9',
    facetMid: '#0E7490',
    facetDark: '#052A38',
    borderHover: 'hover:border-cyan-300',
    glow: 'group-hover:shadow-[0_0_40px_rgba(6,182,212,0.55)]',
    badgeText: 'text-cyan-300',
  },
  plasma: {
    core: '#C026D3',
    facetLight: '#F0ABFC',
    facetMid: '#A21CAF',
    facetDark: '#380B42',
    borderHover: 'hover:border-fuchsia-400',
    glow: 'group-hover:shadow-[0_0_40px_rgba(192,38,211,0.55)]',
    badgeText: 'text-fuchsia-300',
  },
  obsidian: {
    core: '#64748B',
    facetLight: '#CBD5E1',
    facetMid: '#334155',
    facetDark: '#0B0F19',
    borderHover: 'hover:border-slate-300',
    glow: 'group-hover:shadow-[0_0_40px_rgba(100,116,139,0.55)]',
    badgeText: 'text-slate-300',
  },
  gold: {
    core: '#EAB308',
    facetLight: '#FEF08A',
    facetMid: '#CA8A04',
    facetDark: '#3B2303',
    borderHover: 'hover:border-yellow-300',
    glow: 'group-hover:shadow-[0_0_40px_rgba(234,179,8,0.55)]',
    badgeText: 'text-yellow-300',
  },
};

function CrystalIconGlyph({ icon, className }: { icon: CrystalPortalNode['icon']; className?: string }) {
  switch (icon) {
    case 'book':
      return <BookOpen className={className} />;
    case 'film':
      return <Film className={className} />;
    case 'clock':
      return <Clock className={className} />;
    case 'users':
      return <Users className={className} />;
    case 'map':
      return <MapPin className={className} />;
    case 'network':
      return <Network className={className} />;
    case 'globe':
      return <Globe className={className} />;
    case 'compass':
      return <Compass className={className} />;
    default:
      return <Sparkles className={className} />;
  }
}

function FreeStandingCrystal({
  crystal,
  idx,
  className = '',
  onClick,
}: {
  crystal: CrystalPortalNode;
  idx: number;
  className?: string;
  onClick: () => void;
}) {
  const palette = TONE_PALETTE[crystal.tone] || TONE_PALETTE.emerald;

  return (
    <button
      type="button"
      onClick={onClick}
      className={`aap-crystal-node group relative flex h-[96px] w-[236px] xl:w-[252px] items-center text-left select-none transition-all duration-300 hover:scale-105 active:scale-95 cursor-pointer ${className}`}
    >
      {/* Radiant crystal aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-2 rounded-full opacity-25 blur-xl transition-all duration-500 group-hover:opacity-70 group-hover:blur-2xl"
        style={{
          background: `radial-gradient(circle, ${palette.core} 0%, transparent 70%)`,
        }}
      />

      {/* Standalone Cut Gemstone Silhouette SVG */}
      <svg
        viewBox="0 0 280 100"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full drop-shadow-[0_12px_28px_rgba(0,0,0,0.85)] filter"
      >
        <defs>
          <linearGradient id={`crystalGrad-${crystal.id}-${idx}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={palette.facetLight} stopOpacity="0.34" />
            <stop offset="35%" stopColor={palette.core} stopOpacity="0.44" />
            <stop offset="70%" stopColor={palette.facetMid} stopOpacity="0.78" />
            <stop offset="100%" stopColor={palette.facetDark} stopOpacity="0.96" />
          </linearGradient>
          <linearGradient id={`innerFacet-${crystal.id}-${idx}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={palette.facetDark} stopOpacity="0.95" />
            <stop offset="50%" stopColor={palette.facetMid} stopOpacity="0.48" />
            <stop offset="100%" stopColor={palette.facetDark} stopOpacity="0.95" />
          </linearGradient>
        </defs>

        <polygon
          points="24,4 256,4 276,50 256,96 24,96 4,50"
          fill={`url(#crystalGrad-${crystal.id}-${idx})`}
          stroke={palette.facetLight}
          strokeWidth="1.6"
          strokeOpacity="0.82"
          className="transition-all duration-300 group-hover:stroke-opacity-100"
        />
        <polygon points="24,4 256,4 242,20 38,20" fill={palette.facetLight} fillOpacity="0.25" />
        <polygon points="4,50 24,4 38,20 22,50" fill={palette.facetLight} fillOpacity="0.48" />
        <polygon points="24,96 256,96 242,80 38,80" fill={palette.facetDark} fillOpacity="0.88" />
        <polygon points="256,96 276,50 258,50 242,80" fill={palette.facetDark} fillOpacity="0.95" />
        <polygon points="256,4 276,50 258,50 242,20" fill={palette.core} fillOpacity="0.65" />
        <polygon points="4,50 24,96 38,80 22,50" fill={palette.facetMid} fillOpacity="0.55" />

        <polygon
          points="38,20 242,20 258,50 242,80 38,80 22,50"
          fill={`url(#innerFacet-${crystal.id}-${idx})`}
          stroke={palette.core}
          strokeWidth="1"
          strokeOpacity="0.55"
        />

        <line x1="24" y1="4" x2="256" y2="4" stroke="#FFFFFF" strokeWidth="1.2" strokeOpacity="0.65" />
        <line x1="4" y1="50" x2="276" y2="50" stroke={palette.facetLight} strokeWidth="0.8" strokeOpacity="0.38" />
        <line x1="38" y1="20" x2="242" y2="20" stroke="#FFFFFF" strokeWidth="0.8" strokeOpacity="0.45" />
      </svg>

      {/* Engraved Typography directly ON the Crystal Body */}
      <div className="relative z-10 flex w-full items-center justify-between px-6 py-2.5">
        <div className="min-w-0 flex-1 pr-1.5">
          <div className="flex items-center gap-1.5">
            <span
              className="flex h-4.5 w-4.5 items-center justify-center rounded-full text-white shadow-sm"
              style={{ background: palette.core }}
            >
              <CrystalIconGlyph icon={crystal.icon} className="h-2.5 w-2.5" />
            </span>
            {crystal.badge && (
              <span
                className={`truncate text-[9px] font-bold tracking-[0.2em] uppercase filter drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] ${palette.badgeText}`}
              >
                {crystal.badge}
              </span>
            )}
          </div>

          <h2 className="mt-0.5 truncate font-display text-[16.5px] font-bold leading-tight text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)] group-hover:text-amber-100">
            {crystal.title}
          </h2>

          <p className="mt-0.5 line-clamp-1 text-[10.5px] leading-tight text-[#F2EDE8]/80 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
            {crystal.subtitle}
          </p>
        </div>

        <ArrowRight
          className={`h-4 w-4 shrink-0 opacity-70 transition-all duration-300 group-hover:translate-x-1 group-hover:opacity-100 ${palette.badgeText}`}
        />
      </div>
    </button>
  );
}

export function FrontPageView({
  pages,
  categories,
  hotspotMap,
  siteConfig,
  isAdmin = false,
  onEditFrontPage,
  onNavigateCrystal,
  onNavigatePage,
  onNavigateView,
  onSelectCategory,
}: FrontPageViewProps) {
  const [query, setQuery] = useState('');
  const stageRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const didDragRef = useRef(false);
  const [centerIdx, setCenterIdx] = useState(0);

  const ringWorks = siteConfig.ringWorks || DEFAULT_SITE_CONFIG.ringWorks || [];
  const sagas = siteConfig.sagas || DEFAULT_SITE_CONFIG.sagas || [];
  const aboutParagraphs =
    siteConfig.aboutParagraphs || DEFAULT_SITE_CONFIG.aboutParagraphs || [];
  const universeParagraphs =
    siteConfig.universeParagraphs || DEFAULT_SITE_CONFIG.universeParagraphs || [];
  const universeStats =
    siteConfig.universeStats || DEFAULT_SITE_CONFIG.universeStats || [];
  const officialChannels =
    siteConfig.officialChannels || DEFAULT_SITE_CONFIG.officialChannels || [];

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return pages.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.subtitle.toLowerCase().includes(q) ||
        p.summary.toLowerCase().includes(q) ||
        p.categories.some((c) => c.toLowerCase().includes(q))
    );
  }, [pages, query]);

  const spotlightPage =
    pages.find((p) => p.slug === siteConfig.spotlightSlug) ||
    pages.find((p) => p.slug === 'rodriguez-sanchez') ||
    pages[0];

  const handleCrystalClick = (crystal: CrystalPortalNode) => {
    if (onNavigateCrystal) {
      onNavigateCrystal(crystal);
      return;
    }
    if (crystal.targetType === 'page') {
      onNavigatePage(crystal.targetValue, crystal.title);
    } else if (crystal.targetType === 'category') {
      onSelectCategory(crystal.targetValue);
    } else if (
      crystal.targetValue === 'articles' ||
      crystal.targetValue === 'categories' ||
      crystal.targetValue === 'map' ||
      crystal.targetValue === 'graph' ||
      crystal.targetValue === 'timeline'
    ) {
      onNavigateView(crystal.targetValue);
    }
  };

  // Signature AAP 3D Ring Drag-Gallery physics
  useEffect(() => {
    const stage = stageRef.current;
    const track = trackRef.current;
    if (!stage || !track) return;

    const items = Array.from(track.querySelectorAll<HTMLElement>('.ring-item'));
    let isDown = false;
    let startX = 0;
    let scrollLeft = 0;

    const updateRing = () => {
      const viewportCenter = window.innerWidth / 2;
      let closestIdx = 0;
      let closestDist = Infinity;

      items.forEach((item, idx) => {
        const rect = item.getBoundingClientRect();
        const itemCenter = rect.left + rect.width / 2;
        const dist = (itemCenter - viewportCenter) / (window.innerWidth * 0.5);
        const clamped = Math.max(-1.4, Math.min(1.4, dist));
        const abs = Math.abs(clamped);

        if (abs < closestDist) {
          closestDist = abs;
          closestIdx = idx;
        }

        const rotateY = clamped * -26;
        const rotateX = abs * 4;
        const rotateZ = clamped * 2.2;
        const scale = 1.08 - abs * 0.34;
        const translateZ = -abs * 170;
        const translateY = abs * 20;
        const opacity = 1 - abs * 0.52;
        const brightness = 1 - abs * 0.42;

        item.style.transform = `perspective(1200px) translate3d(0, ${translateY}px, ${translateZ}px) rotateY(${rotateY}deg) rotateX(${rotateX}deg) rotateZ(${rotateZ}deg) scale(${scale})`;
        item.style.opacity = opacity.toFixed(3);
        item.style.filter = `brightness(${brightness.toFixed(3)})`;
        item.style.zIndex = String(Math.round((1 - abs) * 100));
      });

      setCenterIdx(closestIdx);
    };

    const onScroll = () => requestAnimationFrame(updateRing);
    const onResize = () => requestAnimationFrame(updateRing);

    const onMouseDown = (e: MouseEvent) => {
      isDown = true;
      didDragRef.current = false;
      stage.classList.add('cursor-grabbing');
      startX = e.pageX - track.offsetLeft;
      scrollLeft = track.scrollLeft;
    };

    const onMouseLeave = () => {
      isDown = false;
      stage.classList.remove('cursor-grabbing');
    };

    const onMouseUp = () => {
      isDown = false;
      stage.classList.remove('cursor-grabbing');
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!isDown) return;
      e.preventDefault();
      const x = e.pageX - track.offsetLeft;
      if (Math.abs(x - startX) > 6) {
        didDragRef.current = true;
      }
      const walk = (x - startX) * 1.7;
      track.scrollLeft = scrollLeft - walk;
    };

    track.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    stage.addEventListener('mousedown', onMouseDown);
    stage.addEventListener('mouseleave', onMouseLeave);
    stage.addEventListener('mouseup', onMouseUp);
    stage.addEventListener('mousemove', onMouseMove);

    const middle = items[Math.floor(items.length / 2)] || items[0];
    if (middle) {
      const target = middle.offsetLeft - track.clientWidth / 2 + middle.offsetWidth / 2;
      track.scrollLeft = Math.max(0, target);
    }
    requestAnimationFrame(updateRing);

    return () => {
      track.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      stage.removeEventListener('mousedown', onMouseDown);
      stage.removeEventListener('mouseleave', onMouseLeave);
      stage.removeEventListener('mouseup', onMouseUp);
      stage.removeEventListener('mousemove', onMouseMove);
    };
  }, [ringWorks.length]);

  const primaryTint = siteConfig.gradientPrimary || '#240908';
  const secondaryTint = siteConfig.gradientSecondary || '#0B1F11';

  return (
    <div className="space-y-20 pb-20">
      {/* 1. AAP UNIVERSE HERO + INTERACTIVE CRYSTAL ORBIT */}
      <section className="aap-shadow-panel relative -mx-4 sm:-mx-6 overflow-hidden rounded-b-3xl">
        <div className="relative px-4 pt-10 pb-14 sm:px-8 sm:pt-12 sm:pb-16">
          {siteConfig.heroBackdropUrl && (
            <img
              src={withBasePath(siteConfig.heroBackdropUrl)}
              alt="AAP Universum Hintergrund"
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute inset-0 h-full w-full scale-105 object-cover opacity-25"
            />
          )}

          {/* Dark Obsidian with subtle Dark-Green & Dark-Crimson Theme Gradient */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background: `radial-gradient(ellipse at 18% 25%, ${primaryTint}D8 0%, transparent 58%), radial-gradient(ellipse at 82% 28%, ${secondaryTint}E0 0%, transparent 58%), radial-gradient(ellipse at 50% 85%, ${secondaryTint}80 0%, transparent 62%), linear-gradient(180deg, rgba(10,9,8,0.52) 0%, rgba(10,9,8,0.82) 68%, #0A0908 100%)`,
            }}
          />

          <div className="relative z-10 mx-auto max-w-[1180px]">
            {(() => {
              const crystals = siteConfig.crystals;
              const count = Math.max(1, crystals.length);
              const stageHeightClass =
                count <= 4
                  ? 'min-h-[700px]'
                  : count <= 6
                  ? 'min-h-[760px]'
                  : 'min-h-[780px]';

              const heroCoreContent = (
                <div className="aap-shadow-panel aap-top-accent relative z-30 mx-auto w-[396px] max-w-full shrink-0 overflow-hidden rounded-3xl bg-[#0D0B0A]/92 p-6 text-center backdrop-blur-xl sm:p-7">
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <span className="grad-text font-display text-xs font-bold tracking-[0.26em] uppercase sm:text-sm">
                      {siteConfig.heroKicker || 'AAP Universum'}
                    </span>
                    {isAdmin && onEditFrontPage && (
                      <button
                        type="button"
                        onClick={onEditFrontPage}
                        className="aap-shadow-control inline-flex items-center gap-1.5 rounded-full bg-[#131110]/95 px-3 py-1 text-[11px] font-semibold text-[#5CD62E] hover:border-[#4AB91E] hover:bg-[#4AB91E]/15 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" />
                        <span>Startseite bearbeiten</span>
                      </button>
                    )}
                  </div>

                  <h1 className="headline-balance mt-3.5 font-display text-3xl font-semibold leading-[1.08] tracking-tight text-[#F2EDE8] sm:text-4xl lg:text-[42px]">
                    {siteConfig.heroHeadline}
                  </h1>

                  <p className="mx-auto mt-3 max-w-md text-xs leading-relaxed text-[#F2EDE8]/75 sm:text-sm">
                    {siteConfig.heroSubheadline}
                  </p>

                  {/* Integrated Wiki Search */}
                  <div className="mx-auto mt-5 max-w-md">
                    <div className="relative">
                      <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#F2EDE8]/45" />
                      <input
                        type="search"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder={
                          siteConfig.searchPlaceholder ||
                          'Wiki durchsuchen (z. B. Rodriguez, Bad Vöslau)...'
                        }
                        className="aap-shadow-inset w-full rounded-full bg-[#131110]/95 py-2.5 pr-4 pl-10 text-xs sm:text-sm text-[#F2EDE8] placeholder:text-[#F2EDE8]/40 backdrop-blur-sm focus:border-[#4AB91E] focus:outline-none"
                      />
                      {query.trim() && (
                        <div className="aap-shadow-panel absolute right-0 left-0 top-full z-30 mt-2 max-h-60 overflow-y-auto rounded-2xl bg-[#131110] text-left">
                          {searchResults.length > 0 ? (
                            searchResults.map((res) => (
                              <button
                                key={res.slug}
                                type="button"
                                onClick={() => {
                                  onNavigatePage(res.slug);
                                  setQuery('');
                                }}
                                className="flex w-full items-center justify-between border-b border-black/80 px-4 py-3 text-xs hover:bg-white/[0.04] cursor-pointer"
                              >
                                <div>
                                  <span className="font-semibold text-[#F2EDE8]">
                                    {res.title}
                                  </span>
                                  <p className="text-[11px] text-[#F2EDE8]/55 line-clamp-1">
                                    {res.subtitle}
                                  </p>
                                </div>
                                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#4AB91E]" />
                              </button>
                            ))
                          ) : (
                            <div className="p-4 text-xs text-[#F2EDE8]/65">
                              <p>Kein Artikel zu „{query}“ im Kanon gefunden.</p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <p className="mt-4 text-[10px] font-semibold tracking-[0.22em] uppercase text-[#5CD62E]/85">
                    Kristalle im Orbit wählen
                  </p>
                </div>
              );

              return (
                <>
                  {/* Desktop: Lightweight GPU-Composited Elliptic Crystal Orbit */}
                  <div className={`aap-orbit-stage hidden lg:flex relative mx-auto w-full items-center justify-center ${stageHeightClass}`}>
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute left-1/2 top-1/2 h-[860px] w-[860px] -translate-x-1/2 -translate-y-1/2"
                    >
                      <div
                        className="h-full w-full"
                        style={{ transform: 'scaleY(0.735)' }}
                      >
                        <div className="aap-orbit-spin-cw relative h-full w-full">
                          <svg
                            viewBox="0 0 860 860"
                            className="pointer-events-none absolute inset-0 h-full w-full"
                          >
                            <defs>
                              <radialGradient id="aapOrbitGlow" cx="50%" cy="50%" r="50%">
                                <stop offset="0%" stopColor="#4AB91E" stopOpacity="0.16" />
                                <stop offset="55%" stopColor="#C4170A" stopOpacity="0.08" />
                                <stop offset="100%" stopColor="#0A0908" stopOpacity="0" />
                              </radialGradient>
                            </defs>
                            <circle cx="430" cy="430" r="360" fill="url(#aapOrbitGlow)" />
                            <circle
                              cx="430"
                              cy="430"
                              r="426"
                              fill="none"
                              stroke="rgba(74, 185, 30, 0.22)"
                              strokeWidth="1.3"
                              strokeDasharray="7 9"
                            />
                            <circle
                              cx="430"
                              cy="430"
                              r="316"
                              fill="none"
                              stroke="rgba(196, 23, 10, 0.22)"
                              strokeWidth="1.1"
                            />
                            {crystals.map((crystal, idx) => {
                              const angle = (idx / count) * Math.PI * 2 - Math.PI / 2;
                              const x2 = 430 + Math.cos(angle) * 426;
                              const y2 = 430 + Math.sin(angle) * 426;
                              const palette = TONE_PALETTE[crystal.tone] || TONE_PALETTE.emerald;
                              return (
                                <line
                                  key={crystal.id}
                                  x1="430"
                                  y1="430"
                                  x2={x2}
                                  y2={y2}
                                  stroke={palette.core}
                                  strokeOpacity="0.28"
                                  strokeWidth="1.2"
                                  strokeDasharray="4 7"
                                />
                              );
                            })}
                          </svg>

                          {crystals.map((crystal, idx) => {
                            const angle = (idx / count) * Math.PI * 2 - Math.PI / 2;
                            const leftPct = 50 + Math.cos(angle) * 50;
                            const topPct = 50 + Math.sin(angle) * 50;

                            return (
                              <div
                                key={crystal.id}
                                style={{
                                  left: `${leftPct.toFixed(3)}%`,
                                  top: `${topPct.toFixed(3)}%`,
                                }}
                                className="pointer-events-auto absolute z-20 -translate-x-1/2 -translate-y-1/2"
                              >
                                <div className="aap-orbit-spin-ccw">
                                  <div style={{ transform: 'scaleY(1.36054)' }}>
                                    <FreeStandingCrystal
                                      crystal={crystal}
                                      idx={idx}
                                      onClick={() => handleCrystalClick(crystal)}
                                    />
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {heroCoreContent}
                  </div>

                  {/* Mobile / Tablet Fallback */}
                  <div className="space-y-8 lg:hidden">
                    {heroCoreContent}

                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                        <p className="text-[11px] font-semibold tracking-[0.24em] uppercase text-[#5CD62E]">
                          Durch die Kristalle navigieren
                        </p>
                        <span className="text-xs text-[#F2EDE8]/45">
                          Handlung · Werke · Timeline · Charaktere
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 justify-items-center">
                        {crystals.map((crystal, idx) => (
                          <FreeStandingCrystal
                            key={crystal.id}
                            crystal={crystal}
                            idx={idx}
                            className="w-full max-w-[320px]"
                            onClick={() => handleCrystalClick(crystal)}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      </section>

      {/* 2. INTRO-LINE */}
      <section className="mx-auto max-w-3xl text-center">
        <p className="headline-balance font-display text-2xl font-medium leading-snug text-[#F2EDE8]/80 sm:text-3xl">
          {siteConfig.introStatement}
        </p>
      </section>

      {/* 3. RING DRAG-GALLERY ("Die Werke") */}
      <section className="-mx-4 sm:-mx-6 overflow-hidden py-4">
        <div className="mx-auto mb-8 flex max-w-[1200px] flex-wrap items-baseline justify-between gap-4 px-4 sm:px-6">
          <div>
            {siteConfig.ringKicker && (
              <p className="grad-text mb-1 inline-block text-xs font-semibold tracking-[0.24em] uppercase">
                {siteConfig.ringKicker}
              </p>
            )}
            <h2 className="font-display text-3xl font-semibold text-[#F2EDE8] sm:text-4xl">
              {siteConfig.ringHeadline || 'Die Werke'}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs tracking-[0.22em] uppercase text-[#F2EDE8]/40">
              ← ziehen &amp; anklicken →
            </span>
            {isAdmin && onEditFrontPage && (
              <button
                type="button"
                onClick={onEditFrontPage}
                className="aap-shadow-control inline-flex items-center gap-1.5 rounded-full bg-[#131110]/95 px-3 py-1 text-[11px] font-semibold text-[#5CD62E] hover:border-[#4AB91E] hover:bg-[#4AB91E]/15 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Pencil className="h-3 w-3" />
                <span>3D-Galerie bearbeiten</span>
              </button>
            )}
          </div>
        </div>

        <div className="relative w-full" style={{ perspective: '1400px' }}>
          <div ref={stageRef} className="w-full cursor-grab select-none overflow-hidden">
            <div
              ref={trackRef}
              className="no-scrollbar flex gap-9 overflow-x-auto px-[26vw] py-12 sm:px-[34vw]"
            >
              {ringWorks.map((work, idx) => {
                const isCenter = idx === centerIdx;
                const matchedPage = pages.find((p) => p.slug === work.slug);
                const exists = Boolean(matchedPage);
                const cardImage =
                  work.image && !work.image.startsWith('/temp/')
                    ? work.image
                    : matchedPage?.featuredImage || work.image;
                return (
                  <button
                    key={work.id || work.slug}
                    type="button"
                    onClick={() => {
                      if (!didDragRef.current) {
                        onNavigatePage(work.slug, exists ? undefined : work.title);
                      }
                    }}
                    className={`ring-item relative aspect-[3/4] w-[220px] shrink-0 overflow-hidden rounded-[20px] border bg-[#131110] text-left transition-[box-shadow,border-color] duration-300 sm:w-[270px] cursor-pointer ${
                      isCenter
                        ? 'border-[#C4170A]/60 shadow-[0_0_0_1px_rgba(196,23,10,0.25),0_28px_70px_rgba(196,23,10,0.22),0_0_100px_rgba(74,139,58,0.12)]'
                        : 'aap-shadow-panel'
                    }`}
                  >
                    <img
                      src={withBasePath(cardImage)}
                      alt={work.title}
                      referrerPolicy="no-referrer"
                      draggable={false}
                      className="pointer-events-none h-full w-full object-cover"
                    />

                    <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/75 to-transparent p-5">
                      <span className="mb-1.5 inline-block text-[10px] font-semibold tracking-[0.16em] uppercase text-[#5CD62E]">
                        {work.category}
                      </span>
                      <div className="font-display text-lg font-semibold leading-tight text-[#F2EDE8]">
                        {work.title}
                      </div>
                      {work.subtitle && (
                        <p className="mt-1 line-clamp-2 text-[11px] text-[#F2EDE8]/65">
                          {work.subtitle}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div
            className="pointer-events-none absolute top-0 bottom-0 left-0 z-10 w-16 sm:w-36"
            style={{
              background:
                'linear-gradient(to right, #0A0908 0%, rgba(10,9,8,0.82) 45%, transparent 100%)',
            }}
          />
          <div
            className="pointer-events-none absolute top-0 bottom-0 right-0 z-10 w-16 sm:w-36"
            style={{
              background:
                'linear-gradient(to left, #0A0908 0%, rgba(10,9,8,0.82) 45%, transparent 100%)',
            }}
          />
        </div>
      </section>

      {/* 4. WAS IST DIE AAP + DAS AAP-UNIVERSUM */}
      <section className="relative mx-auto max-w-4xl space-y-12">
        <div>
          <p className="grad-text mb-4 inline-block text-xs font-semibold tracking-[0.28em] uppercase">
            {siteConfig.aboutKicker || 'Was ist die AAP'}
          </p>
          <h2 className="headline-balance font-display text-4xl font-semibold leading-[1.08] text-[#F2EDE8] sm:text-5xl">
            {siteConfig.aboutHeadline || 'Was ist die AAP?'}
          </h2>
          <div className="mt-7 space-y-5 text-base leading-[1.78] text-[#F2EDE8]/78">
            {aboutParagraphs.map((para, idx) => (
              <p key={idx}>{para}</p>
            ))}
          </div>
        </div>

        {/* Two-column Universe Explanation + 4-Cell Facts */}
        <div className="border-t border-black/80 pt-12">
          <p className="grad-text mb-4 inline-block text-xs font-semibold tracking-[0.28em] uppercase">
            {siteConfig.universeKicker || 'Lore & Struktur'}
          </p>
          <h3 className="headline-balance font-display text-3xl font-semibold leading-[1.1] text-[#F2EDE8] sm:text-4xl">
            {siteConfig.universeHeadline || 'Das AAP-Universum'}
          </h3>

          <div className="mt-8 columns-1 gap-12 text-sm leading-[1.82] text-[#F2EDE8]/74 md:columns-2 md:[column-rule:1px_solid_rgba(0,0,0,0.75)]">
            {universeParagraphs.map((para, idx) => (
              <p key={idx} className="mb-5 break-inside-avoid">
                {para}
              </p>
            ))}
          </div>

          <div className="aap-shadow-panel mt-10 grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-black/85 md:grid-cols-4">
            {universeStats.slice(0, 4).map((stat) => (
              <div key={stat.id} className="bg-[#0A0908] p-6 transition-colors hover:bg-[#131110]">
                <span className="block text-[11px] tracking-[0.22em] uppercase text-[#F2EDE8]/45">
                  {stat.label}
                </span>
                <span className="mt-2 block font-display text-xl font-semibold text-[#F2EDE8] tabular-nums">
                  {stat.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. DIE SAGAS */}
      <section className="space-y-8">
        <div>
          <p className="grad-text mb-3 inline-block text-xs font-semibold tracking-[0.28em] uppercase">
            {siteConfig.sagasKicker || 'Die Welten'}
          </p>
          <h2 className="font-display text-4xl font-semibold text-[#F2EDE8] sm:text-5xl">
            {siteConfig.sagasHeadline || 'Drei Erzählstränge. Eine Welt.'}
          </h2>
          {siteConfig.sagasSubtitle && (
            <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#F2EDE8]/70">
              {siteConfig.sagasSubtitle}
            </p>
          )}
        </div>

        <div
          className={`grid grid-cols-1 gap-6 ${
            sagas.length <= 3 ? 'md:grid-cols-3' : 'md:grid-cols-2 lg:grid-cols-4'
          }`}
        >
          {sagas.map((saga) => (
            <button
              key={saga.id}
              type="button"
              onClick={() => onNavigatePage(saga.targetSlug, saga.title)}
              className="aap-top-accent aap-shadow-panel group flex flex-col justify-between overflow-hidden rounded-2xl bg-[#131110]/85 p-6 text-left transition-all duration-300 hover:-translate-y-1 hover:border-[#C4170A]/45 hover:bg-[#161312] cursor-pointer"
            >
              <div>
                <span className="text-[11px] font-bold tracking-[0.2em] uppercase text-[#5CD62E]">
                  {saga.number} · {saga.subtitle}
                </span>
                <h3 className="mt-2 font-display text-2xl font-semibold text-[#F2EDE8] group-hover:text-[#5CD62E]">
                  {saga.title}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#F2EDE8]/70">
                  {saga.summary}
                </p>
              </div>
              <div className="mt-4 flex flex-wrap gap-1.5 border-t border-black/80 pt-3">
                {saga.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md bg-[#0A0908] px-2 py-0.5 text-[10px] font-medium text-[#F2EDE8]/65"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 6. WIKI QUICK ACCESS: Configurable Spotlight + Map + Graph */}
      <section className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-[1.2fr_1fr]">
        {spotlightPage && (
          <div className="aap-top-accent aap-shadow-panel flex flex-col justify-between overflow-hidden rounded-2xl bg-[#131110] p-6 sm:p-8">
            <div>
              <p className="text-xs font-semibold tracking-[0.18em] uppercase text-[#4AB91E]">
                Archiv-Spotlight · {spotlightPage.subtitle || 'Empfohlener Artikel'}
              </p>
              <h2 className="mt-2 font-display text-3xl font-semibold text-[#F2EDE8]">
                {spotlightPage.title}
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#F2EDE8]/72">
                {spotlightPage.summary}
              </p>
            </div>

            {(() => {
              const spotlightBox = spotlightPage.blocks.find(
                (b): b is Extract<(typeof spotlightPage.blocks)[number], { type: 'infobox' }> =>
                  b.type === 'infobox' && b.tabs.length >= 2
              );
              if (spotlightBox) {
                const [firstTab, secondTab] = spotlightBox.tabs;
                return (
                  <div className="mt-6 grid grid-cols-2 gap-4">
                    <div className="aap-shadow-inset aspect-[3/4] overflow-hidden rounded-xl bg-[#0A0908]">
                      <img
                        src={withBasePath(firstTab.imageUrl || '/temp/temp-rodriguez-haupt.svg')}
                        alt={`${spotlightPage.title} - ${firstTab.label}`}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="aap-shadow-inset aspect-[3/4] overflow-hidden rounded-xl bg-[#0A0908]">
                      <img
                        src={withBasePath(secondTab.imageUrl || '/temp/temp-rodriguez-ura.svg')}
                        alt={`${spotlightPage.title} - ${secondTab.label}`}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    </div>
                  </div>
                );
              }
              return (
                <div className="aap-shadow-inset mt-6 aspect-[16/9] overflow-hidden rounded-xl bg-[#0A0908]">
                  <img
                    src={withBasePath(spotlightPage.featuredImage || '/temp/temp-aap-hero.svg')}
                    alt={spotlightPage.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
              );
            })()}

            <div className="mt-6 flex items-center justify-between border-t border-black/80 pt-4 text-xs">
              <span className="text-[#F2EDE8]/55">
                {spotlightPage.categories.join(' · ') || 'Kanon-Artikel'}
              </span>
              <button
                type="button"
                onClick={() => onNavigatePage(spotlightPage.slug)}
                className="inline-flex items-center gap-1.5 font-semibold text-[#5CD62E] hover:underline cursor-pointer"
              >
                Dossier öffnen <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-col justify-between gap-5">
          {hotspotMap && (
            <button
              type="button"
              onClick={() => onNavigateView('map')}
              className="aap-shadow-panel group rounded-2xl bg-[#131110] p-5 text-left transition-colors hover:border-[#C4170A]/45 cursor-pointer"
            >
              <div className="flex items-center justify-between text-xs text-[#F2EDE8]/60">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#F0715E]">
                  <MapPin className="h-3.5 w-3.5" /> Interaktive Weltkarte (Oberwelt &amp; Unterwelt)
                </span>
                <span className="tabular-nums">{hotspotMap.spots.length} Hotspots</span>
              </div>
              <h3 className="mt-2 font-display text-xl font-semibold text-[#F2EDE8] group-hover:text-[#5CD62E]">
                {hotspotMap.title}
              </h3>
              <div className="aap-shadow-inset mt-3 aspect-[16/9] overflow-hidden rounded-xl bg-[#0A0908]">
                <img
                  src={withBasePath(hotspotMap.imageUrl)}
                  alt={hotspotMap.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </div>
            </button>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => onNavigateView('graph')}
              className="aap-shadow-panel rounded-2xl bg-[#131110] p-5 text-left transition-colors hover:border-[#4AB91E]/50 cursor-pointer"
            >
              <Network className="h-5 w-5 text-[#4AB91E]" />
              <h3 className="mt-3 font-display text-lg font-semibold text-[#F2EDE8]">
                Lore Overview Graph
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#F2EDE8]/65">
                Beziehungen zwischen Figuren, Orten und Relikten erkunden.
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigateView('articles')}
              className="aap-shadow-panel rounded-2xl bg-[#131110] p-5 text-left transition-colors hover:border-[#C4170A]/50 cursor-pointer"
            >
              <span className="grad-text font-display text-2xl font-bold tabular-nums">
                {pages.length}
              </span>
              <h3 className="mt-2 font-display text-lg font-semibold text-[#F2EDE8]">
                Alle Artikel &amp; Verzeichnis
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#F2EDE8]/65">
                Komplettes Wiki-Verzeichnis nach Typ &amp; Status filtern.
              </p>
            </button>
          </div>

          <button
            type="button"
            onClick={() => onNavigateView('timeline')}
            className="aap-shadow-panel group flex items-center justify-between gap-4 rounded-2xl bg-[#131110] px-5 py-4 text-left transition-colors hover:border-[#4AB91E]/55 cursor-pointer"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0A0908] text-[#F0715E]">
                <Clock className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-display text-lg font-semibold text-[#F2EDE8] group-hover:text-[#5CD62E]">
                  Kanon-Timeline &amp; Zeitstrahl
                </h3>
                <p className="text-xs text-[#F2EDE8]/65 line-clamp-1">
                  Chronologie aller Epochen mit Bildern und Ereignissen von oben nach unten.
                </p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-[#4AB91E] transition-transform group-hover:translate-x-1" />
          </button>
        </div>
      </section>

      {/* 6B. PORTAL: NEUSTE ARTIKEL */}
      <section className="aap-shadow-panel space-y-6 rounded-2xl bg-[#131110]/85 p-6 sm:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-black/80 pb-4">
          <div>
            <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#5CD62E]">
              {siteConfig.featuredKicker || 'Aktuell im Wiki'}
            </p>
            <h2 className="mt-1 font-display text-3xl font-semibold text-[#F2EDE8]">
              {siteConfig.featuredHeadline || 'Neuste Artikel'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigateView('articles')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5CD62E] hover:underline cursor-pointer"
          >
            <span>Alle {pages.length} Artikel öffnen</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {[...pages]
            .sort(
              (a, b) =>
                new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
            )
            .slice(0, 5)
            .map((item) => (
            <button
              key={item.slug}
              type="button"
              onClick={() => onNavigatePage(item.slug)}
              className="aap-shadow-panel group overflow-hidden rounded-xl bg-[#0A0908] text-left transition-all hover:-translate-y-0.5 hover:border-[#4AB91E]/55 cursor-pointer"
            >
              <div className="aspect-[3/4] overflow-hidden bg-[#131110]">
                <img
                  src={withBasePath(item.featuredImage || '/temp/temp-aap-hero.svg')}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </div>
              <div className="p-3">
                <span className="block truncate font-display text-base font-semibold text-[#F2EDE8] group-hover:text-[#5CD62E]">
                  {item.title}
                </span>
                <span className="mt-0.5 block truncate text-[11px] text-[#F2EDE8]/55">
                  {item.categories[0] || item.pageType}
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 7. CATEGORIES & OFFICIAL CHANNELS */}
      <section className="grid grid-cols-1 gap-8 border-t border-black/80 pt-10 lg:grid-cols-[1.2fr_1fr]">
        <div className="space-y-4">
          <p className="grad-text inline-block text-xs font-semibold tracking-[0.2em] uppercase">
            Kategorien &amp; Leitspruch
          </p>
          <p className="font-display text-2xl leading-relaxed text-[#F2EDE8]/88">
            „{siteConfig.quoteText || DEFAULT_SITE_CONFIG.quoteText}“
          </p>
          <div className="flex flex-wrap gap-x-5 gap-y-2 pt-2 text-sm">
            {categories.map((c) => (
              <button
                key={c.slug}
                type="button"
                onClick={() => onSelectCategory(c.name)}
                className="font-medium text-[#5CD62E] hover:text-[#F2EDE8] hover:underline cursor-pointer"
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>

        <div className="aap-shadow-panel rounded-2xl bg-[#131110] p-6">
          <p className="text-[10px] font-semibold tracking-[0.2em] uppercase text-[#5CD62E]">
            {siteConfig.channelsKicker || 'Offizielle Links'}
          </p>
          <h3 className="mt-1 font-display text-xl font-semibold text-[#F2EDE8]">
            {siteConfig.channelsHeadline || 'Offizielle Profile & Plattformen'}
          </h3>
          {siteConfig.channelsSubtitle && (
            <p className="mt-1 text-xs text-[#F2EDE8]/60">{siteConfig.channelsSubtitle}</p>
          )}
          <ul className="mt-4 divide-y divide-black/80 text-sm">
            {officialChannels.map((ch) => {
              const trimmedUrl = (ch.url || '').trim();
              const isSafeUrl =
                trimmedUrl.startsWith('https://') ||
                trimmedUrl.startsWith('http://') ||
                trimmedUrl.startsWith('mailto:') ||
                trimmedUrl.startsWith('/') ||
                trimmedUrl.startsWith('#');
              const safeHref = isSafeUrl ? trimmedUrl : '#';
              const isExternal = safeHref.startsWith('http://') || safeHref.startsWith('https://');
              return (
                <li key={ch.id} className="py-2.5">
                  <a
                    href={safeHref}
                    target={isExternal ? '_blank' : undefined}
                    rel={isExternal ? 'noopener noreferrer' : undefined}
                    className="group flex items-center justify-between gap-3"
                  >
                    <div>
                      <span className="font-medium text-[#F2EDE8] group-hover:text-[#5CD62E]">
                        {ch.platform} · {ch.handle}
                      </span>
                      <p className="text-xs text-[#F2EDE8]/55">{ch.description}</p>
                    </div>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#F2EDE8]/40 group-hover:text-[#5CD62E]" />
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      </section>
    </div>
  );
}
