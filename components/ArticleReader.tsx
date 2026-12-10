'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  HotspotMap,
  PageEditPresence,
  PageTypeDefinition,
  WikiBlock,
  WikiCategory,
  WikiPage,
  WikiPageType,
  WikiRevision,
  WikiTocPosition,
} from '@/types/wiki';
import {
  extractWikiLinksFromText,
  InlineWikiText,
  RichBoxContent,
  slugifyTitle,
  stripInlineMarkup,
} from '@/lib/inline-markup';
import { withBasePath } from '@/lib/assets';
import { InfoboxCard } from './InfoboxCard';
import { WikiImage } from './WikiImage';
import { HotspotMapView } from './HotspotMapView';
import { VerticalTimelineRenderer } from './TimelineView';
import {
  ArrowRight,
  BarChart3,
  Bookmark,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  History,
  Layers,
  ListTree,
  Maximize2,
  Minimize2,
  Music,
  Network,
  Pause,
  Pencil,
  Play,
  Repeat,
  RotateCcw,
  Shield,
  ShieldAlert,
  Shuffle,
  Table as TableIcon,
  Video as VideoIcon,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getPageTypeLabel } from '@/lib/site-config';
import { useWikiAuth } from '@/lib/auth-context';

interface ArticleReaderProps {
  page: WikiPage;
  allPages: WikiPage[];
  categories?: WikiCategory[];
  pageTypes?: PageTypeDefinition[];
  hotspotMaps: HotspotMap[];
  knownSlugs: Map<string, string>;
  recommendedMode?: 'interest_random' | 'random' | 'interest';
  recommendedSlugs?: string[];
  recommendationNonce?: number;
  activeFlameVoterKey?: string;
  activeEditors?: PageEditPresence[];
  onRefreshPage?: () => void;
  theaterMode?: boolean;
  onToggleTheaterMode?: () => void;
  onEditPage?: () => void;
  onRestoreRevision?: (revision: WikiRevision) => void;
  onNavigatePage: (slug: string, missingTitle?: string) => void;
  onFlamePage?: (
    slug: string
  ) =>
    | number
    | { flames: number; hasFlamed: boolean }
    | Promise<number | { flames: number; hasFlamed: boolean }>;
  onNavigateCategory: (categoryName: string) => void;
}

const PAGE_TYPE_LABEL: Record<WikiPageType, string> = {
  character: 'Charakter',
  work: 'Werk',
  location: 'Schauplatz',
  system: 'System',
  hub: 'Portal',
};

function seededNoise(key: string): number {
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return ((hash >>> 0) % 10000) / 10000;
}

function RotationGalleryBlock({
  block,
  onNavigatePage,
}: {
  block: Extract<WikiBlock, { type: 'gallery' }>;
  onNavigatePage: (slug: string) => void;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const didDragRef = useRef(false);
  const [centerIdx, setCenterIdx] = useState(() =>
    Math.floor(block.items.length / 2)
  );
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const count = block.items.length;

  const scrollToIndex = (targetIdx: number, behavior: ScrollBehavior = 'smooth') => {
    const track = trackRef.current;
    if (!track || count === 0) return;
    const clamped = Math.max(0, Math.min(count - 1, targetIdx));
    const items = Array.from(track.querySelectorAll<HTMLElement>('.ring-item'));
    const el = items[clamped];
    if (!el) return;
    const targetLeft = el.offsetLeft - track.clientWidth / 2 + el.offsetWidth / 2;
    track.scrollTo({ left: Math.max(0, targetLeft), behavior });
  };

  useEffect(() => {
    const stage = stageRef.current;
    const track = trackRef.current;
    if (!stage || !track) return;

    const items = Array.from(track.querySelectorAll<HTMLElement>('.ring-item'));
    let isDown = false;
    let startX = 0;
    let scrollLeft = 0;

    const updateRing = () => {
      const stageRect = stage.getBoundingClientRect();
      const stageCenter = stageRect.left + stageRect.width / 2;
      const halfSpan = Math.max(240, stageRect.width * 0.5);
      let closestIdx = 0;
      let closestDist = Infinity;

      items.forEach((item, idx) => {
        const rect = item.getBoundingClientRect();
        const itemCenter = rect.left + rect.width / 2;
        const dist = (itemCenter - stageCenter) / halfSpan;
        const clamped = Math.max(-1.4, Math.min(1.4, dist));
        const abs = Math.abs(clamped);

        if (abs < closestDist) {
          closestDist = abs;
          closestIdx = idx;
        }

        const rotateY = clamped * -26;
        const rotateX = abs * 4;
        const rotateZ = clamped * 2.2;
        const scale = 1.06 - abs * 0.32;
        const translateZ = -abs * 165;
        const translateY = abs * 18;
        const opacity = Math.max(0.28, 1 - abs * 0.52);
        const brightness = Math.max(0.38, 1 - abs * 0.42);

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
  }, [count]);

  useEffect(() => {
    if (lightboxIdx === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [lightboxIdx]);

  const safeActiveIdx = Math.max(0, Math.min(count - 1, centerIdx));
  const activeItem = block.items[safeActiveIdx];
  const lightboxItem = lightboxIdx !== null ? block.items[lightboxIdx] : null;

  return (
    <section className="aap-themed-card aap-shadow-panel my-8 clear-both overflow-hidden rounded-2xl bg-[#0A0908]/95 p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          {block.title && (
            <h4 className="font-display text-2xl font-semibold text-[#F2EDE8]">
              {block.title}
            </h4>
          )}
          <p className="text-[11px] tracking-[0.18em] uppercase text-[#F2EDE8]/45">
            ← ziehen &amp; anklicken → · {safeActiveIdx + 1} / {count}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => scrollToIndex(safeActiveIdx - 1)}
            disabled={safeActiveIdx <= 0}
            aria-label="Vorheriges Objekt"
            className="aap-shadow-control inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#131110] text-[#F2EDE8] hover:border-[#4AB91E] disabled:opacity-35 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollToIndex(safeActiveIdx + 1)}
            disabled={safeActiveIdx >= count - 1}
            aria-label="Nächstes Objekt"
            className="aap-shadow-control inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#131110] text-[#F2EDE8] hover:border-[#4AB91E] disabled:opacity-35 cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="relative w-full" style={{ perspective: '1400px' }}>
        <div
          ref={stageRef}
          className="w-full cursor-grab select-none overflow-hidden"
        >
          <div
            ref={trackRef}
            className="no-scrollbar flex gap-7 overflow-x-auto px-[28%] py-10 sm:gap-9 sm:px-[34%]"
          >
            {block.items.map((item, idx) => {
              const isCenter = idx === safeActiveIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (didDragRef.current) return;
                    if (isCenter) {
                      if (item.linkSlug) {
                        onNavigatePage(item.linkSlug);
                      } else {
                        setLightboxIdx(idx);
                      }
                    } else {
                      scrollToIndex(idx);
                    }
                  }}
                  className={`ring-item relative aspect-[3/4] w-[185px] shrink-0 overflow-hidden rounded-[20px] border bg-[#131110] text-left transition-[box-shadow,border-color] duration-300 sm:w-[230px] cursor-pointer ${
                    isCenter
                      ? 'border-[#C4170A]/60 shadow-[0_0_0_1px_rgba(196,23,10,0.25),0_28px_70px_rgba(196,23,10,0.22),0_0_100px_rgba(74,139,58,0.12)]'
                      : 'aap-shadow-panel'
                  }`}
                >
                  <img
                    src={withBasePath(item.url)}
                    alt={item.label}
                    draggable={false}
                    referrerPolicy="no-referrer"
                    className="pointer-events-none h-full w-full object-cover"
                  />

                  <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/75 to-transparent p-4">
                    {item.linkSlug && (
                      <span className="mb-1 inline-block text-[10px] font-semibold tracking-[0.16em] uppercase text-[#5CD62E]">
                        Artikel verknüpft
                      </span>
                    )}
                    <div className="font-display text-base font-semibold leading-tight text-[#F2EDE8] sm:text-lg">
                      {item.label}
                    </div>
                    {item.caption && (
                      <p className="mt-1 line-clamp-2 text-[11px] text-[#F2EDE8]/65">
                        {item.caption}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div
          className="pointer-events-none absolute top-0 bottom-0 left-0 z-10 w-12 sm:w-24"
          style={{
            background:
              'linear-gradient(to right, #0A0908 0%, rgba(10,9,8,0.82) 45%, transparent 100%)',
          }}
        />
        <div
          className="pointer-events-none absolute top-0 bottom-0 right-0 z-10 w-12 sm:w-24"
          style={{
            background:
              'linear-gradient(to left, #0A0908 0%, rgba(10,9,8,0.82) 45%, transparent 100%)',
          }}
        />
      </div>

      {activeItem && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="min-w-0">
            <span className="font-semibold text-[#F2EDE8]">{activeItem.label}</span>
            {activeItem.caption && (
              <span className="ml-2 text-[#F2EDE8]/65">· {activeItem.caption}</span>
            )}
          </div>
          {activeItem.linkSlug && (
            <button
              type="button"
              onClick={() => onNavigatePage(activeItem.linkSlug!)}
              className="aap-gradient-bg rounded-lg px-3 py-1 text-[11px] font-semibold text-white cursor-pointer"
            >
              Seite öffnen
            </button>
          )}
        </div>
      )}

      {lightboxItem &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            onClick={() => setLightboxIdx(null)}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="aap-shadow-panel max-h-[88vh] max-w-3xl overflow-hidden rounded-2xl bg-[#131110] p-3"
            >
              <img
                src={withBasePath(lightboxItem.url)}
                alt={lightboxItem.label}
                referrerPolicy="no-referrer"
                className="max-h-[72vh] w-auto rounded-xl object-contain"
              />
              <div className="mt-3 flex items-center justify-between gap-3 px-2 pb-1 text-xs">
                <div>
                  <p className="font-display text-lg font-semibold text-[#F2EDE8]">
                    {lightboxItem.label}
                  </p>
                  {lightboxItem.caption && (
                    <p className="text-[#F2EDE8]/65">{lightboxItem.caption}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setLightboxIdx(null)}
                  className="aap-shadow-control rounded-lg bg-[#0A0908] px-3 py-1.5 text-xs font-semibold text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
                >
                  Schließen
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </section>
  );
}

function GalleryRenderer({
  block,
  onNavigatePage,
}: {
  block: Extract<WikiBlock, { type: 'gallery' }>;
  onNavigatePage: (slug: string) => void;
}) {
  const [slideIdx, setSlideIdx] = useState(0);

  if (block.items.length === 0) return null;

  if (block.mode === 'ring') {
    return <RotationGalleryBlock block={block} onNavigatePage={onNavigatePage} />;
  }

  if (block.mode === 'slideshow') {
    const safeIdx = Math.min(slideIdx, block.items.length - 1);
    const active = block.items[safeIdx] || block.items[0];
    return (
      <div className="aap-themed-card aap-shadow-panel my-8 clear-both rounded-2xl bg-[#0A0908] p-4">
        {block.title && (
          <h4 className="mb-3 font-display text-xl font-semibold">
            {block.title}
          </h4>
        )}
        <div className="aap-shadow-panel relative overflow-hidden rounded-xl bg-[#0A0908]">
          <div className="aspect-[16/9] w-full">
            <img
              src={withBasePath(active.url)}
              alt={active.label}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover opacity-90"
            />
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
          <div className="absolute right-0 bottom-0 left-0 flex items-end justify-between gap-4 p-5 text-[#F2EDE8]">
            <div>
              <p className="text-xs font-medium text-[#F2EDE8]/65 tabular-nums">
                {safeIdx + 1} / {block.items.length}
              </p>
              <p className="mt-1 font-display text-2xl font-semibold">
                {active.label}
              </p>
              {active.caption && (
                <p className="mt-0.5 text-xs text-[#F2EDE8]/70">{active.caption}</p>
              )}
            </div>
            <div className="flex items-center gap-2">
              {active.linkSlug && (
                <button
                  type="button"
                  onClick={() => onNavigatePage(active.linkSlug!)}
                  className="aap-gradient-bg rounded-lg px-4 py-1.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Öffnen
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  setSlideIdx((i) => (i - 1 + block.items.length) % block.items.length)
                }
                aria-label="Vorheriges Bild"
                className="aap-shadow-control inline-flex h-9 w-9 items-center justify-center rounded-lg bg-black/75 text-[#F2EDE8] hover:bg-[#C4170A] cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setSlideIdx((i) => (i + 1) % block.items.length)}
                aria-label="Nächstes Bild"
                className="aap-shadow-control inline-flex h-9 w-9 items-center justify-center rounded-lg bg-black/75 text-[#F2EDE8] hover:bg-[#C4170A] cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const gridFormat = block.gridFormat || 'portrait';
  const gridColsClass =
    gridFormat === 'wide'
      ? 'grid grid-cols-1 gap-4 sm:grid-cols-2'
      : gridFormat === 'full'
      ? 'grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-3'
      : 'grid grid-cols-2 gap-4 sm:grid-cols-3';
  const imageAspectRatio =
    gridFormat === 'box'
      ? '1:1'
      : gridFormat === 'wide'
      ? '16:9'
      : gridFormat === 'full'
      ? 'auto'
      : '3:4';
  const imageFitMode = gridFormat === 'full' ? 'contain' : 'cover';

  return (
    <div className="my-8 clear-both">
      {block.title && (
        <h4 className="mb-3 font-display text-xl font-semibold">
          {block.title}
        </h4>
      )}
      <div className={gridColsClass}>
        {block.items.map((item) => (
          <div
            key={item.id}
            className="aap-themed-card aap-shadow-panel rounded-xl bg-[#0A0908] p-2.5 transition-colors hover:border-[#C4170A]/60"
          >
            <WikiImage
              src={item.url}
              alt={item.label}
              aspectRatio={imageAspectRatio}
              fitMode={imageFitMode}
              enableLightbox={!item.linkSlug}
            />
            <div className="mt-2.5">
              {item.linkSlug ? (
                <button
                  type="button"
                  onClick={() => onNavigatePage(item.linkSlug!)}
                  className="aap-wiki-link text-left text-xs font-semibold text-[var(--page-link,#5CD62E)] hover:underline cursor-pointer"
                >
                  {item.label}
                </button>
              ) : (
                <p className="text-xs font-semibold">{item.label}</p>
              )}
              {item.caption && (
                <p className="mt-0.5 text-[11px] opacity-65">{item.caption}</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function CalloutBlockRenderer({
  block,
  knownSlugs,
  onNavigatePage,
  knownCategories,
  onNavigateCategory,
}: {
  block: Extract<WikiBlock, { type: 'callout' }>;
  knownSlugs: Map<string, string>;
  onNavigatePage: (slug: string, missingTitle?: string) => void;
  knownCategories?: string[] | Map<string, string>;
  onNavigateCategory?: (categoryName: string) => void;
}) {
  const isSummary = block.kind === 'summary';
  const defaultCollapsed = isSummary ? (block.collapsedByDefault ?? true) : Boolean(block.collapsedByDefault);
  const [expanded, setExpanded] = useState(!defaultCollapsed);

  const toneStyles =
    block.kind === 'summary'
      ? 'aap-themed-summary border-[#4AB91E]/35 bg-[#4AB91E]/[0.07]'
      : block.kind === 'lore'
      ? 'aap-themed-card border-[#C4170A]/35 bg-[#C4170A]/[0.07]'
      : 'aap-themed-card aap-shadow-panel bg-[#0A0908]/80';

  const kickerColor =
    block.kind === 'summary'
      ? 'aap-themed-accent text-[#5CD62E]'
      : block.kind === 'lore'
      ? 'text-[#F0715E]'
      : 'opacity-70';

  const kindLabel =
    block.kind === 'summary'
      ? 'Zusammenfassung'
      : block.kind === 'lore'
      ? 'Lore-Kontext'
      : 'Hinweis';

  const canCollapse = isSummary || block.collapsedByDefault !== undefined;

  return (
    <div className={`my-6 clear-both rounded-xl border p-5 shadow-lg ${toneStyles}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <span className={`block text-[11px] font-semibold uppercase tracking-wider ${kickerColor}`}>
            {kindLabel}
          </span>
          {block.title && (
            <h4 className="mt-1 font-display text-xl font-semibold">
              {block.title}
            </h4>
          )}
        </div>
        {canCollapse && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            className="aap-shadow-control inline-flex items-center gap-1.5 rounded-lg bg-black/45 px-3 py-1.5 text-[11px] font-semibold hover:border-[#4AB91E] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform duration-200 ${
                expanded ? 'rotate-180' : ''
              }`}
            />
            <span>{expanded ? 'Zuklappen' : 'Aufklappen'}</span>
          </button>
        )}
      </div>

      {(!canCollapse || expanded) && (
        <div className="mt-3 opacity-88">
          <RichBoxContent
            text={block.text}
            knownSlugs={knownSlugs}
            onNavigatePage={onNavigatePage}
            knownCategories={knownCategories}
            onNavigateCategory={onNavigateCategory}
          />
        </div>
      )}
    </div>
  );
}

function CustomLoreGraphRenderer({
  block,
  onNavigatePage,
}: {
  block: Extract<WikiBlock, { type: 'lore_graph' }>;
  onNavigatePage: (slug: string) => void;
}) {
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const heightPx = Math.max(240, Math.min(640, block.heightPx || 360));

  const positionedNodes = useMemo(() => {
    const count = Math.max(1, block.nodes.length);
    return block.nodes.map((node, idx) => {
      const angle = (idx / count) * Math.PI * 2 - Math.PI / 2;
      const defaultX = 50 + Math.cos(angle) * 34;
      const defaultY = 50 + Math.sin(angle) * 34;
      return {
        ...node,
        px: typeof node.x === 'number' ? node.x : defaultX,
        py: typeof node.y === 'number' ? node.y : defaultY,
      };
    });
  }, [block.nodes]);

  const nodeMap = useMemo(
    () => new Map(positionedNodes.map((n) => [n.id, n])),
    [positionedNodes]
  );

  const selectedNode = selectedNodeId ? nodeMap.get(selectedNodeId) || null : null;

  return (
    <section className="aap-themed-card aap-shadow-panel my-7 clear-both rounded-2xl bg-[#0A0908]/92 p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Network className="h-4 w-4 aap-themed-accent text-[#5CD62E]" />
          <h4 className="font-display text-xl font-semibold">
            {block.title || 'Beziehungs- und Lore-Graph'}
          </h4>
        </div>
        <span className="text-[11px] opacity-60 tabular-nums">
          {block.nodes.length} Knoten · {block.edges.length} Verbindungen
        </span>
      </div>

      <div
        style={{ height: `${heightPx}px` }}
        className="aap-shadow-inset relative w-full overflow-hidden rounded-xl bg-[#070605]"
      >
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full">
          {block.edges.map((edge) => {
            const from = nodeMap.get(edge.sourceId);
            const to = nodeMap.get(edge.targetId);
            if (!from || !to) return null;
            const midX = (from.px + to.px) / 2;
            const midY = (from.py + to.py) / 2;
            const strokeColor = edge.color || '#5CD62E';
            return (
              <g key={edge.id}>
                <line
                  x1={from.px}
                  y1={from.py}
                  x2={to.px}
                  y2={to.py}
                  stroke={strokeColor}
                  strokeWidth="0.65"
                  strokeOpacity="0.72"
                  strokeDasharray={edge.dashed ? '2 1.4' : undefined}
                />
                {edge.label && (
                  <text
                    x={midX}
                    y={midY - 1}
                    textAnchor="middle"
                    fill="#F2EDE8"
                    fillOpacity="0.82"
                    fontSize="2.7"
                    fontWeight="600"
                  >
                    {edge.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {positionedNodes.map((node) => {
          const isSelected = selectedNodeId === node.id;
          return (
            <button
              key={node.id}
              type="button"
              onClick={() => {
                if (node.linkSlug && (!node.note || isSelected)) {
                  onNavigatePage(node.linkSlug);
                } else {
                  setSelectedNodeId(isSelected ? null : node.id);
                }
              }}
              style={{
                left: `${node.px}%`,
                top: `${node.py}%`,
                borderColor: node.color || '#4AB91E',
              }}
              className={`aap-shadow-control absolute -translate-x-1/2 -translate-y-1/2 rounded-xl border-2 bg-[#131110]/95 px-3 py-1.5 text-center transition-transform hover:scale-105 cursor-pointer ${
                isSelected ? 'ring-2 ring-white/70 scale-105 z-20' : 'z-10'
              }`}
            >
              <span
                className="mr-1.5 inline-block h-2 w-2 rounded-full align-middle"
                style={{ backgroundColor: node.color || '#4AB91E' }}
              />
              <span className="text-xs font-semibold text-[#F2EDE8] whitespace-nowrap">
                {node.label}
              </span>
            </button>
          );
        })}
      </div>

      {selectedNode && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-black/80 bg-black/35 px-4 py-2.5 text-xs">
          <div className="min-w-0">
            <span className="font-semibold">{selectedNode.label}</span>
            {selectedNode.note && (
              <p className="mt-0.5 opacity-75">{selectedNode.note}</p>
            )}
          </div>
          {selectedNode.linkSlug && (
            <button
              type="button"
              onClick={() => onNavigatePage(selectedNode.linkSlug!)}
              className="aap-gradient-bg rounded-lg px-3 py-1.5 text-[11px] font-semibold text-white whitespace-nowrap cursor-pointer"
            >
              Artikel öffnen
            </button>
          )}
        </div>
      )}
    </section>
  );
}

function TabsBlockRenderer({
  block,
  knownSlugs,
  onNavigatePage,
  knownCategories,
  onNavigateCategory,
}: {
  block: Extract<WikiBlock, { type: 'tabs' }>;
  knownSlugs: Map<string, string>;
  onNavigatePage: (slug: string, missingTitle?: string) => void;
  knownCategories?: string[] | Map<string, string>;
  onNavigateCategory?: (categoryName: string) => void;
}) {
  const [activeIdx, setActiveIdx] = useState(0);
  if (block.tabs.length === 0) return null;
  const safeIdx = Math.min(activeIdx, block.tabs.length - 1);
  const current = block.tabs[safeIdx] || block.tabs[0];

  return (
    <section className="aap-themed-card aap-shadow-panel my-7 clear-both rounded-2xl bg-[#0A0908]/90 p-5">
      {block.title && (
        <div className="mb-3 flex items-center gap-2">
          <Layers className="h-4 w-4 aap-themed-accent text-[#5CD62E]" />
          <h4 className="font-display text-xl font-semibold">
            {block.title}
          </h4>
        </div>
      )}
      <div
        role="tablist"
        className="aap-shadow-inset mb-4 flex flex-wrap gap-1.5 rounded-xl bg-[#131110] p-1"
      >
        {block.tabs.map((t, idx) => {
          const active = idx === safeIdx;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveIdx(idx)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'aap-gradient-bg text-white shadow'
                  : 'text-[#F2EDE8]/65 hover:text-[#F2EDE8]'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      <div className="space-y-2">
        {current.heading && (
          <h5 className="font-display text-lg font-semibold">
            {current.heading}
          </h5>
        )}
        <div className="opacity-86">
          <RichBoxContent
            text={current.body}
            knownSlugs={knownSlugs}
            onNavigatePage={onNavigatePage}
            knownCategories={knownCategories}
            onNavigateCategory={onNavigateCategory}
          />
        </div>
      </div>
    </section>
  );
}

function VideoPlayerBlock({
  block,
}: {
  block: Extract<WikiBlock, { type: 'video' }>;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [, setIsPlaying] = useState(false);

  const posClass =
    block.align === 'wide'
      ? 'w-full clear-both'
      : block.align === 'left'
      ? `${block.widthPx ? '' : 'max-w-xl'} clear-both mr-auto`
      : block.align === 'right'
      ? `${block.widthPx ? '' : 'max-w-xl'} clear-both ml-auto`
      : `${block.widthPx ? 'mx-auto' : 'mx-auto max-w-2xl'} clear-both`;

  return (
    <figure
      style={
        block.align !== 'wide' && block.widthPx
          ? { width: `${block.widthPx}px`, maxWidth: '100%' }
          : undefined
      }
      className={`aap-themed-card aap-shadow-panel my-7 overflow-hidden rounded-2xl bg-[#0A0908]/95 p-3 sm:p-4 ${posClass}`}
    >
      <div className="mb-2.5 flex items-center justify-between gap-2 px-1 text-xs">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-[#1a1715] text-[#5CD62E]">
            <VideoIcon className="h-3.5 w-3.5" />
          </span>
          <span className="font-semibold text-[#F2EDE8]">
            {block.title || 'Videoaufnahme'}
          </span>
        </div>
        <span className="rounded-md bg-[#131110] px-2 py-0.5 text-[10px] font-mono tracking-wider text-[#F2EDE8]/60 uppercase">
          AAP Media
        </span>
      </div>

      <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-black">
        {block.url && block.url.trim() && !/\.svg(\?.*)?$/i.test(block.url.trim()) ? (
          <video
            ref={videoRef}
            src={withBasePath(block.url)}
            poster={block.posterUrl ? withBasePath(block.posterUrl) : undefined}
            controls
            playsInline
            loop={block.loop}
            muted={block.muted}
            autoPlay={block.autoplay}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            className="h-full w-full object-contain"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-6 text-center text-xs text-[#F2EDE8]/55">
            <VideoIcon className="h-7 w-7 text-[#5CD62E]/70" />
            <span>Noch keine Videodatei verknüpft.</span>
          </div>
        )}
      </div>

      {block.caption && (
        <figcaption className="mt-2.5 px-1 text-xs text-[#F2EDE8]/70">
          {block.caption}
        </figcaption>
      )}
    </figure>
  );
}

function AudioPlayerBlock({
  block,
}: {
  block: Extract<WikiBlock, { type: 'audio' }>;
}) {
  return <AudioPlayerBlockInner key={block.url || block.id} block={block} />;
}

function AudioPlayerBlockInner({
  block,
}: {
  block: Extract<WikiBlock, { type: 'audio' }>;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const hasValidAudioUrl = Boolean(
    block.url && block.url.trim() && !/\.svg(\?.*)?$/i.test(block.url.trim())
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [isLoop, setIsLoop] = useState(Boolean(block.loop));
  const [playbackError, setPlaybackError] = useState<string | null>(null);

  const posClass =
    block.align === 'wide'
      ? 'w-full clear-both'
      : block.align === 'left'
      ? `${block.widthPx ? '' : 'max-w-lg'} clear-both mr-auto`
      : block.align === 'right'
      ? `${block.widthPx ? '' : 'max-w-lg'} clear-both ml-auto`
      : `${block.widthPx ? 'mx-auto' : 'mx-auto max-w-xl'} clear-both`;

  const formatTime = (seconds: number) => {
    if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const togglePlay = async () => {
    if (!audioRef.current) return;
    if (audioRef.current.paused) {
      setPlaybackError(null);
      try {
        await audioRef.current.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
        setPlaybackError('Audio konnte nicht abgespielt werden (Quelle oder Format prüfen).');
      }
    } else {
      audioRef.current.pause();
      setIsPlaying(false);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    setCurrentTime(val);
    if (audioRef.current) {
      audioRef.current.currentTime = val;
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    setVolume(val);
    if (audioRef.current) {
      audioRef.current.volume = val;
      audioRef.current.muted = val === 0;
      setIsMuted(val === 0);
    }
  };

  const toggleMute = () => {
    if (!audioRef.current) return;
    const next = !isMuted;
    setIsMuted(next);
    audioRef.current.muted = next;
  };

  const toggleLoop = () => {
    const next = !isLoop;
    setIsLoop(next);
    if (audioRef.current) {
      audioRef.current.loop = next;
    }
  };

  return (
    <div
      style={
        block.align !== 'wide' && block.widthPx
          ? { width: `${block.widthPx}px`, maxWidth: '100%' }
          : undefined
      }
      className={`aap-themed-card aap-shadow-panel my-6 clear-both rounded-2xl bg-[#0A0908]/95 p-4 sm:p-5 ${posClass}`}
    >
      {hasValidAudioUrl && (
        <audio
          ref={audioRef}
          src={withBasePath(block.url)}
          preload="metadata"
          loop={isLoop}
          onTimeUpdate={() => {
            if (audioRef.current) {
              setCurrentTime(audioRef.current.currentTime);
            }
          }}
          onLoadedMetadata={() => {
            if (audioRef.current) {
              setDuration(audioRef.current.duration);
            }
          }}
          onCanPlay={() => setPlaybackError(null)}
          onError={() => {
            setIsPlaying(false);
            setPlaybackError('Audiodatei konnte nicht geladen werden.');
          }}
          onEnded={() => {
            if (!isLoop) setIsPlaying(false);
          }}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
        />
      )}

      <div className="flex items-center gap-3.5">
        <button
          type="button"
          onClick={togglePlay}
          disabled={!hasValidAudioUrl}
          aria-label={isPlaying ? 'Pause' : 'Abspielen'}
          className="aap-gradient-bg relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-white shadow-lg transition-transform hover:scale-105 active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
        >
          {isPlaying ? (
            <Pause className="h-5 w-5 fill-current" />
          ) : (
            <Play className="ml-0.5 h-5 w-5 fill-current" />
          )}
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <h4 className="truncate font-display text-base font-semibold text-[#F2EDE8]">
              {block.title || 'Audiotrack'}
            </h4>
            <span className="shrink-0 font-mono text-[11px] tabular-nums text-[#F2EDE8]/60">
              {formatTime(currentTime)} / {formatTime(duration)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 text-xs text-[#F2EDE8]/60">
            <span className="truncate">{block.artist || 'Kollektiv-Aufnahme'}</span>
            <div className="flex items-center gap-1.5">
              {isPlaying && (
                <div className="flex h-3 items-end gap-0.5">
                  <span className="h-2 w-0.5 animate-pulse rounded-full bg-[#5CD62E]" />
                  <span className="h-3 w-0.5 animate-pulse rounded-full bg-[#5CD62E] delay-75" />
                  <span className="h-1.5 w-0.5 animate-pulse rounded-full bg-[#5CD62E] delay-150" />
                  <span className="h-2.5 w-0.5 animate-pulse rounded-full bg-[#5CD62E] delay-100" />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-3.5 space-y-2">
        <input
          type="range"
          min="0"
          max={duration || 100}
          step="0.1"
          value={currentTime}
          onChange={handleSeek}
          aria-label="Audioposition"
          className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-[#1a1715] accent-[#5CD62E]"
        />

        <div className="flex items-center justify-between gap-3 text-xs text-[#F2EDE8]/60">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted ? 'Stummschaltung aufheben' : 'Stummschalten'}
              className="text-[#F2EDE8]/60 hover:text-[#F2EDE8] cursor-pointer"
            >
              {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={isMuted ? 0 : volume}
              onChange={handleVolumeChange}
              aria-label="Lautstärke"
              className="h-1 w-16 cursor-pointer appearance-none rounded-lg bg-[#1a1715] accent-[#5CD62E]"
            />
          </div>

          <button
            type="button"
            onClick={toggleLoop}
            aria-label="Wiederholen"
            className={`flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] transition-colors cursor-pointer ${
              isLoop
                ? 'bg-[#5CD62E]/20 text-[#5CD62E] font-medium'
                : 'text-[#F2EDE8]/50 hover:text-[#F2EDE8]'
            }`}
          >
            <Repeat className="h-3 w-3" />
            <span>Endlosschleife</span>
          </button>
        </div>
      </div>

      {playbackError && (
        <p className="mt-2.5 rounded-lg border border-[#C4170A]/40 bg-[#C4170A]/15 px-3 py-1.5 text-xs text-[#F0715E]">
          {playbackError}
        </p>
      )}

      {block.caption && (
        <p className="mt-2.5 border-t border-white/5 pt-2 text-xs text-[#F2EDE8]/60">
          {block.caption}
        </p>
      )}
    </div>
  );
}

export function ArticleReader({
  page,
  allPages,
  categories,
  pageTypes,
  hotspotMaps,
  knownSlugs,
  recommendedMode = 'interest_random',
  recommendedSlugs,
  recommendationNonce = 0,
  activeFlameVoterKey,
  activeEditors,
  onRefreshPage,
  theaterMode = false,
  onToggleTheaterMode,
  onEditPage,
  onRestoreRevision,
  onNavigatePage,
  onFlamePage,
  onNavigateCategory,
}: ArticleReaderProps) {
  const { canEdit } = useWikiAuth();
  const knownCategoriesMap = useMemo(() => {
    const map = new Map<string, string>();
    (categories || []).forEach((c) => {
      if (c.name.trim()) map.set(slugifyTitle(c.name), c.name);
    });
    allPages.forEach((p) => {
      p.categories.forEach((cat) => {
        const s = slugifyTitle(cat);
        if (s && !map.has(s)) map.set(s, cat);
      });
    });
    return map;
  }, [categories, allPages]);
  const [shuffleTick, setShuffleTick] = useState(0);
  const [spoilersRevealed, setSpoilersRevealed] = useState(false);
  const [tocExpanded, setTocExpanded] = useState(true);
  const [tocOverride, setTocOverride] = useState<{
    key: string;
    pos: WikiTocPosition;
  } | null>(null);
  const tocKey = `${page.slug}::${page.tocPosition || 'inline'}`;
  const tocPosition: WikiTocPosition =
    tocOverride && tocOverride.key === tocKey
      ? tocOverride.pos
      : page.tocPosition || 'inline';
  const [copiedSlug, setCopiedSlug] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const serverHasFlamed = Boolean(
    activeFlameVoterKey && (page.flamedBy || []).includes(activeFlameVoterKey)
  );
  const [optimisticFlame, setOptimisticFlame] = useState<{
    flames: number;
    hasFlamed: boolean;
  } | null>(null);
  const [flamePending, setFlamePending] = useState(false);
  const [flameAnimating, setFlameAnimating] = useState(false);
  const [flameToast, setFlameToast] = useState<string | null>(null);

  const hasFlamed = optimisticFlame ? optimisticFlame.hasFlamed : serverHasFlamed;
  const localFlames = optimisticFlame ? optimisticFlame.flames : page.flames || 0;

  const handleGiveFlame = async () => {
    if (flamePending) return;
    setFlameAnimating(true);
    setTimeout(() => setFlameAnimating(false), 750);

    const prevState = { flames: localFlames, hasFlamed };
    const nextHasFlamed = !hasFlamed;
    const nextFlames = Math.max(0, localFlames + (nextHasFlamed ? 1 : -1));
    setOptimisticFlame({ flames: nextFlames, hasFlamed: nextHasFlamed });
    setFlamePending(true);

    if (onFlamePage) {
      try {
        const res = await onFlamePage(page.slug);
        if (typeof res === 'number') {
          setOptimisticFlame({ flames: res, hasFlamed: nextHasFlamed });
        } else if (res && typeof res.flames === 'number') {
          setOptimisticFlame({ flames: res.flames, hasFlamed: res.hasFlamed });
        }
        setFlameToast(
          nextHasFlamed
            ? 'Flamme geschenkt! Pro Konto & Seite zählt genau eine Flamme.'
            : 'Flamme zurückgezogen.'
        );
      } catch {
        setOptimisticFlame(prevState);
        setFlameToast('Flamme konnte nicht gespeichert werden.');
      } finally {
        setFlamePending(false);
        setTimeout(() => setFlameToast(null), 2600);
      }
    } else {
      setFlamePending(false);
    }
  };

  const spoilerIdx = page.blocks.findIndex((b) => b.type === 'spoiler');
  const publicSection =
    spoilerIdx === -1 ? page.blocks : page.blocks.slice(0, spoilerIdx);
  const spoilerBlock =
    spoilerIdx === -1
      ? null
      : (page.blocks[spoilerIdx] as Extract<WikiBlock, { type: 'spoiler' }>);
  const spoilerSection =
    spoilerIdx === -1 ? ([] as WikiBlock[]) : page.blocks.slice(spoilerIdx + 1);
  const publicHasInfobox = useMemo(
    () => publicSection.some((b) => b.type === 'infobox'),
    [publicSection]
  );
  const effectiveTocPosition: WikiTocPosition =
    tocPosition === 'sidebar' && !publicHasInfobox ? 'inline' : tocPosition;

  const headings = useMemo(() => {
    const raw = page.blocks
      .map((b, blockIdx) => ({ block: b, blockIdx }))
      .filter(
        (
          entry
        ): entry is {
          block: Extract<WikiBlock, { type: 'heading' }>;
          blockIdx: number;
        } => entry.block.type === 'heading'
      );

    if (raw.length === 0) return [];

    const minLevel = raw.reduce<number>(
      (min, item) => Math.min(min, item.block.level),
      raw[0].block.level
    );
    const counters: Record<number, number> = {};

    return raw.map(({ block: h, blockIdx }) => {
      for (const lvlKey of Object.keys(counters)) {
        const lvl = Number(lvlKey);
        if (lvl > h.level) {
          counters[lvl] = 0;
        }
      }
      counters[h.level] = (counters[h.level] || 0) + 1;

      return {
        id: h.id,
        level: h.level,
        depth: Math.max(0, h.level - minLevel),
        numberLabel: counters[h.level],
        text: stripInlineMarkup(h.text),
        inSpoiler: spoilerIdx !== -1 && blockIdx > spoilerIdx,
      };
    });
  }, [page.blocks, spoilerIdx]);

  const backlinks = useMemo(() => {
    const targetSlugs = new Set(
      [page.slug, slugifyTitle(page.title), slugifyTitle(page.slug)].filter(Boolean)
    );
    const hasMatchInText = (text?: string) =>
      Boolean(text && extractWikiLinksFromText(text).some((s) => targetSlugs.has(s)));
    const matchesSlug = (slug?: string) =>
      Boolean(slug && (targetSlugs.has(slug) || targetSlugs.has(slugifyTitle(slug))));

    return allPages.filter((other) => {
      if (other.slug === page.slug) return false;
      if (hasMatchInText(other.summary)) return true;
      for (const b of other.blocks) {
        if (b.type === 'paragraph' || b.type === 'quote' || b.type === 'callout') {
          if (hasMatchInText(b.text)) return true;
          if (b.type === 'callout' && hasMatchInText(b.title)) return true;
        } else if (b.type === 'list') {
          if (b.items.some((it) => hasMatchInText(it))) {
            return true;
          }
        } else if (b.type === 'infobox') {
          if (b.fields.some((f) => hasMatchInText(f.value))) {
            return true;
          }
        } else if (b.type === 'gallery') {
          if (b.items.some((it) => matchesSlug(it.linkSlug))) {
            return true;
          }
        } else if (b.type === 'tabs') {
          if (b.tabs.some((t) => hasMatchInText(t.body))) {
            return true;
          }
        } else if (b.type === 'timeline') {
          if (
            b.entries.some(
              (en) => matchesSlug(en.linkSlug) || hasMatchInText(en.detail)
            )
          ) {
            return true;
          }
        } else if (b.type === 'lore_graph') {
          if (b.nodes.some((n) => matchesSlug(n.linkSlug))) {
            return true;
          }
        } else if (b.type === 'table') {
          if (
            b.headers.some((h) => hasMatchInText(h)) ||
            b.rows.some((r) => r.some((cell) => hasMatchInText(cell)))
          ) {
            return true;
          }
        }
      }
      return false;
    });
  }, [allPages, page.slug, page.title]);

  const newestPages = useMemo(() => {
    return allPages
      .filter((p) => p.slug !== page.slug)
      .sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      )
      .slice(0, 4);
  }, [allPages, page.slug]);

  const connectedSlugs = useMemo(() => {
    const slugs = new Set<string>(backlinks.map((b) => b.slug));
    const addLinksFrom = (text?: string) => {
      if (!text) return;
      for (const linkSlug of extractWikiLinksFromText(text)) {
        if (linkSlug) slugs.add(linkSlug);
      }
    };
    addLinksFrom(page.summary);
    for (const b of page.blocks) {
      if (b.type === 'paragraph' || b.type === 'quote' || b.type === 'callout') {
        addLinksFrom(b.text);
        if (b.type === 'callout') addLinksFrom(b.title);
      } else if (b.type === 'infobox') {
        for (const f of b.fields) {
          addLinksFrom(f.value);
        }
      } else if (b.type === 'lore_graph') {
        for (const n of b.nodes) {
          if (n.linkSlug) slugs.add(n.linkSlug);
        }
      } else if (b.type === 'timeline') {
        for (const e of b.entries) {
          addLinksFrom(e.detail);
          if (e.linkSlug) slugs.add(e.linkSlug);
        }
      } else if (b.type === 'table') {
        for (const h of b.headers) addLinksFrom(h);
        for (const r of b.rows) {
          for (const cell of r) addLinksFrom(cell);
        }
      }
    }
    return slugs;
  }, [backlinks, page.blocks, page.summary]);

  const { recommendedPages, usesAutoRecommendations } = useMemo(() => {
    const pool = allPages.filter((p) => p.slug !== page.slug);
    if (pool.length === 0) {
      return { recommendedPages: [] as WikiPage[], usesAutoRecommendations: false };
    }
    const bySlug = new Map(pool.map((p) => [p.slug, p]));
    const chosen: WikiPage[] = [];
    const seen = new Set<string>();

    const preferredSlugs = [
      ...(page.recommendedSlugs || []),
      ...(recommendedSlugs || []),
    ].filter(Boolean);

    for (const s of preferredSlugs) {
      if (chosen.length >= 4) break;
      const match = bySlug.get(s);
      if (match && !seen.has(match.slug)) {
        seen.add(match.slug);
        chosen.push(match);
      }
    }

    const usesAuto = chosen.length < 4 && pool.length > chosen.length;

    if (chosen.length < 4) {
      const newestSet = new Set(newestPages.map((n) => n.slug));
      const pageCats = new Set(page.categories);
      const scored = pool
        .filter((p) => !seen.has(p.slug))
        .map((p) => {
          const notInNewest = newestSet.has(p.slug) ? 0 : 1;
          const catOverlap = p.categories.filter((c) => pageCats.has(c)).length;
          const sameType = p.pageType === page.pageType ? 1 : 0;
          const isLinked = connectedSlugs.has(p.slug) ? 1 : 0;
          const flameInterest = Math.min(12, (p.flames || 0) * 1.5);
          const interestScore =
            catOverlap * 5 +
            isLinked * 8 +
            sameType * 3 +
            flameInterest;
          const noise = seededNoise(
            `${page.slug}|${recommendationNonce}|${shuffleTick}|${p.slug}`
          );

          let totalScore = 0;
          if (recommendedMode === 'random') {
            totalScore = notInNewest * 100 + noise * 50;
          } else if (recommendedMode === 'interest') {
            totalScore = notInNewest * 12 + interestScore + noise * 0.25;
          } else {
            // Standard: 'interest_random' — combines real reader interest (flames, links, topics) + randomness
            totalScore = notInNewest * 16 + interestScore + noise * 16;
          }
          return { page: p, totalScore };
        })
        .sort((a, b) => b.totalScore - a.totalScore);

      for (const item of scored) {
        if (chosen.length >= 4) break;
        seen.add(item.page.slug);
        chosen.push(item.page);
      }
    }

    return {
      recommendedPages: chosen.slice(0, 4),
      usesAutoRecommendations: usesAuto,
    };
  }, [
    allPages,
    page.slug,
    page.recommendedSlugs,
    page.categories,
    page.pageType,
    recommendedSlugs,
    recommendedMode,
    recommendationNonce,
    shuffleTick,
    newestPages,
    connectedSlugs,
  ]);

  const handleCopyLink = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href).catch(() => {});
    }
    setCopiedSlug(true);
    setTimeout(() => setCopiedSlug(false), 1800);
  };

  const renderBlock = (block: WikiBlock, fullWidth = false) => {
    switch (block.type) {
      case 'heading': {
        if (block.level === 1) {
          return (
            <h1
              key={block.id}
              id={block.id}
              className="mt-10 mb-5 border-b-2 border-black/85 pb-2.5 font-display text-4xl font-bold sm:text-5xl scroll-mt-32"
            >
              <InlineWikiText
                text={block.text}
                knownSlugs={knownSlugs}
                onNavigatePage={onNavigatePage}
                knownCategories={knownCategoriesMap}
                onNavigateCategory={onNavigateCategory}
              />
            </h1>
          );
        }
        if (block.level === 2) {
          return (
            <h2
              key={block.id}
              id={block.id}
              className="mt-10 mb-4 flex items-center gap-3 border-b border-black/80 pb-2 font-display text-3xl font-semibold sm:text-4xl scroll-mt-32"
            >
              <InlineWikiText
                text={block.text}
                knownSlugs={knownSlugs}
                onNavigatePage={onNavigatePage}
                knownCategories={knownCategoriesMap}
                onNavigateCategory={onNavigateCategory}
              />
            </h2>
          );
        }
        if (block.level === 4) {
          return (
            <h4
              key={block.id}
              id={block.id}
              className="mt-5 mb-2 font-display text-lg font-semibold uppercase tracking-wide opacity-90 scroll-mt-32"
            >
              <InlineWikiText
                text={block.text}
                knownSlugs={knownSlugs}
                onNavigatePage={onNavigatePage}
                knownCategories={knownCategoriesMap}
                onNavigateCategory={onNavigateCategory}
              />
            </h4>
          );
        }
        return (
          <h3
            key={block.id}
            id={block.id}
            className="mt-7 mb-3 font-display text-2xl font-semibold scroll-mt-32"
          >
            <InlineWikiText
              text={block.text}
              knownSlugs={knownSlugs}
              onNavigatePage={onNavigatePage}
              knownCategories={knownCategoriesMap}
              onNavigateCategory={onNavigateCategory}
            />
          </h3>
        );
      }

      case 'paragraph':
        return (
          <div key={block.id} className="my-4 space-y-4">
            {block.text.split(/\n{2,}/).map((para, i) => (
              <p
                key={i}
                className={`${
                  fullWidth ? 'w-full max-w-none' : 'max-w-[68ch]'
                } text-[15.5px] leading-[1.82] tracking-[0.005em] opacity-90 whitespace-pre-line`}
              >
                <InlineWikiText
                  text={para}
                  knownSlugs={knownSlugs}
                  onNavigatePage={onNavigatePage}
                  knownCategories={knownCategoriesMap}
                  onNavigateCategory={onNavigateCategory}
                />
              </p>
            ))}
          </div>
        );

      case 'quote':
        return (
          <blockquote
            key={block.id}
            className={`aap-themed-card aap-shadow-panel my-7 clear-both ${
              fullWidth ? 'w-full max-w-none' : 'max-w-[64ch]'
            } rounded-xl bg-[#0A0908]/90 px-6 py-5`}
          >
            <p className="font-display text-xl leading-relaxed opacity-95">
              „
              <InlineWikiText
                text={block.text}
                knownSlugs={knownSlugs}
                onNavigatePage={onNavigatePage}
                knownCategories={knownCategoriesMap}
                onNavigateCategory={onNavigateCategory}
              />
              “
            </p>
            {block.attribution && (
              <footer className="mt-2.5 text-xs font-semibold opacity-60">
                - {block.attribution}
              </footer>
            )}
          </blockquote>
        );

      case 'list': {
        const ListTag = block.ordered ? 'ol' : 'ul';
        return (
          <ListTag
            key={block.id}
            className={`my-4 ${
              fullWidth ? 'w-full max-w-none' : 'max-w-[68ch]'
            } space-y-2.5 pl-5 text-[15px] leading-[1.75] opacity-90 ${
              block.ordered ? 'list-decimal' : 'list-disc marker:text-[#C4170A]'
            }`}
          >
            {block.items.map((item, idx) => (
              <li key={idx}>
                <InlineWikiText
                  text={item}
                  knownSlugs={knownSlugs}
                  onNavigatePage={onNavigatePage}
                  knownCategories={knownCategoriesMap}
                  onNavigateCategory={onNavigateCategory}
                />
              </li>
            ))}
          </ListTag>
        );
      }

      case 'image': {
        const wrapText = block.wrapText === true;
        const posClass =
          block.align === 'wide'
            ? 'w-full clear-both'
            : wrapText && block.align === 'left'
            ? `${block.widthPx ? '' : 'max-w-sm'} sm:float-left sm:mr-6 sm:mb-4`
            : wrapText && block.align === 'right'
            ? `${block.widthPx ? '' : 'max-w-sm'} sm:float-right sm:ml-6 sm:mb-4`
            : block.align === 'left'
            ? `${block.widthPx ? '' : 'max-w-md'} clear-both mr-auto`
            : block.align === 'right'
            ? `${block.widthPx ? '' : 'max-w-md'} clear-both ml-auto`
            : `${block.widthPx ? 'mx-auto' : 'mx-auto max-w-md'} clear-both`;

        return (
          <div
            key={block.id}
            style={
              block.align !== 'wide' && block.widthPx
                ? { width: `${block.widthPx}px`, maxWidth: '100%' }
                : undefined
            }
            className={`my-5 ${posClass}`}
          >
            <WikiImage
              src={block.url}
              alt={block.alt || page.title}
              caption={block.caption}
              aspectClass={block.align === 'wide' ? 'aspect-[16/9]' : 'aspect-[4/3]'}
              aspectRatio={block.aspectRatio}
              customHeightPx={block.customHeightPx}
              fitMode={block.fitMode}
              noBackground={block.noBackground}
              hideCaption={block.hideCaption}
            />
          </div>
        );
      }

      case 'video':
        return <VideoPlayerBlock key={block.id} block={block} />;

      case 'audio':
        return <AudioPlayerBlock key={block.id} block={block} />;

      case 'callout':
        return (
          <CalloutBlockRenderer
            key={block.id}
            block={block}
            knownSlugs={knownSlugs}
            onNavigatePage={onNavigatePage}
            knownCategories={knownCategoriesMap}
            onNavigateCategory={onNavigateCategory}
          />
        );

      case 'gallery':
        return (
          <GalleryRenderer
            key={block.id}
            block={block}
            onNavigatePage={(slug) => onNavigatePage(slug)}
          />
        );

      case 'stats':
        return (
          <section
            key={block.id}
            className="aap-themed-card aap-shadow-panel my-7 clear-both rounded-2xl bg-[#0A0908]/92 p-5"
          >
            <div className="mb-4 flex items-center gap-2">
              <BarChart3 className="h-4 w-4 aap-themed-accent text-[#5CD62E]" />
              <h4 className="font-display text-xl font-semibold">
                {block.title || 'Fähigkeiten & Werte'}
              </h4>
            </div>
            <div className="space-y-3.5">
              {block.items.map((item) => {
                const maxVal = item.max || 100;
                const pct = Math.max(0, Math.min(100, Math.round((item.value / maxVal) * 100)));
                return (
                  <div key={item.id}>
                    <div className="mb-1 flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-semibold">{item.label}</span>
                      <span className="font-mono text-[11px] aap-themed-accent text-[#5CD62E] tabular-nums">
                        {item.value} / {maxVal}
                      </span>
                    </div>
                    <div className="aap-shadow-inset h-2.5 w-full overflow-hidden rounded-full bg-[#131110]">
                      <div
                        className="aap-gradient-bg h-full rounded-full transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    {item.note && (
                      <p className="mt-1 text-[11px] opacity-60">{item.note}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        );

      case 'timeline':
        return (
          <VerticalTimelineRenderer
            key={block.id}
            title={block.title}
            layout={block.layout}
            entries={block.entries}
            knownSlugs={knownSlugs}
            onNavigatePage={onNavigatePage}
            knownCategories={knownCategoriesMap}
            onNavigateCategory={onNavigateCategory}
          />
        );

      case 'tabs':
        return (
          <TabsBlockRenderer
            key={block.id}
            block={block}
            knownSlugs={knownSlugs}
            onNavigatePage={onNavigatePage}
            knownCategories={knownCategoriesMap}
            onNavigateCategory={onNavigateCategory}
          />
        );

      case 'lore_graph':
        return (
          <CustomLoreGraphRenderer
            key={block.id}
            block={block}
            onNavigatePage={(slug) => onNavigatePage(slug)}
          />
        );

      case 'table': {
        const scale = block.scale || 'md';
        const cellPadClass =
          scale === 'sm'
            ? 'px-2.5 py-1.5 text-xs'
            : scale === 'lg'
            ? 'px-4 py-3 text-[15px]'
            : 'px-3.5 py-2.5 text-sm';
        const headPadClass =
          scale === 'sm'
            ? 'px-2.5 py-2 text-[11px]'
            : scale === 'lg'
            ? 'px-4 py-3 text-sm'
            : 'px-3.5 py-2.5 text-xs';

        const defaultWidthPct =
          block.widthMode === 'compact'
            ? 55
            : block.widthMode === 'normal'
            ? 78
            : block.widthMode === 'wide'
            ? 92
            : 100;
        const resolvedWidthPct =
          typeof block.widthPercent === 'number'
            ? Math.max(35, Math.min(100, block.widthPercent))
            : defaultWidthPct;
        const alignMarginClass =
          resolvedWidthPct >= 100
            ? 'w-full'
            : block.align === 'left'
            ? 'mr-auto'
            : block.align === 'right'
            ? 'ml-auto'
            : 'mx-auto';
        const showHeaderRow = block.hasHeaderRow !== false && block.headers.length > 0;
        const isStriped = block.striped !== false;
        const isBordered = block.bordered !== false;

        return (
          <section
            key={block.id}
            style={
              resolvedWidthPct < 100
                ? { width: `${resolvedWidthPct}%`, maxWidth: '100%' }
                : undefined
            }
            className={`aap-themed-card aap-shadow-panel my-7 clear-both overflow-hidden rounded-2xl bg-[#0A0908]/92 ${alignMarginClass}`}
          >
            {block.title && (
              <div className="flex items-center gap-2 border-b border-black/80 bg-black/25 px-4 py-3">
                <TableIcon className="h-4 w-4 shrink-0 aap-themed-accent text-[#5CD62E]" />
                <h4 className="font-display text-xl font-semibold text-[#F2EDE8]">
                  {block.title}
                </h4>
              </div>
            )}

            <div className="w-full overflow-x-auto">
              <table className="w-full border-collapse text-left">
                {showHeaderRow && (
                  <thead>
                    <tr className="border-b border-black/90 bg-white/[0.04]">
                      {block.headers.map((headerText, colIdx) => {
                        const colAlign = block.colAligns?.[colIdx] || 'left';
                        const alignCls =
                          colAlign === 'center'
                            ? 'text-center'
                            : colAlign === 'right'
                            ? 'text-right'
                            : 'text-left';
                        return (
                          <th
                            key={colIdx}
                            className={`font-semibold uppercase tracking-wider text-[#5CD62E] aap-themed-accent ${headPadClass} ${alignCls} ${
                              isBordered && colIdx > 0 ? 'border-l border-black/60' : ''
                            }`}
                          >
                            <InlineWikiText
                              text={headerText}
                              knownSlugs={knownSlugs}
                              onNavigatePage={onNavigatePage}
                              knownCategories={knownCategoriesMap}
                              onNavigateCategory={onNavigateCategory}
                            />
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                )}
                <tbody className="divide-y divide-black/70">
                  {block.rows.map((row, rowIdx) => (
                    <tr
                      key={rowIdx}
                      className={
                        isStriped && rowIdx % 2 === 1
                          ? 'bg-white/[0.025] transition-colors hover:bg-white/[0.045]'
                          : 'transition-colors hover:bg-white/[0.04]'
                      }
                    >
                      {row.map((cell, colIdx) => {
                        const colAlign = block.colAligns?.[colIdx] || 'left';
                        const alignCls =
                          colAlign === 'center'
                            ? 'text-center'
                            : colAlign === 'right'
                            ? 'text-right'
                            : 'text-left';
                        const isFirstColHighlighted =
                          Boolean(block.highlightFirstCol) && colIdx === 0;
                        return (
                          <td
                            key={colIdx}
                            className={`align-top leading-relaxed ${cellPadClass} ${alignCls} ${
                              isBordered && colIdx > 0 ? 'border-l border-black/55' : ''
                            } ${
                              isFirstColHighlighted
                                ? 'font-semibold text-[#F2EDE8] bg-white/[0.02]'
                                : 'text-[#F2EDE8]/88'
                            }`}
                          >
                            <InlineWikiText
                              text={cell}
                              knownSlugs={knownSlugs}
                              onNavigatePage={onNavigatePage}
                              knownCategories={knownCategoriesMap}
                              onNavigateCategory={onNavigateCategory}
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {block.caption && (
              <div className="border-t border-black/80 bg-black/20 px-4 py-2 text-xs text-[#F2EDE8]/60">
                <InlineWikiText
                  text={block.caption}
                  knownSlugs={knownSlugs}
                  onNavigatePage={onNavigatePage}
                  knownCategories={knownCategoriesMap}
                  onNavigateCategory={onNavigateCategory}
                />
              </div>
            )}
          </section>
        );
      }

      case 'hotspot_map': {
        const customOrGlobalMap =
          block.mapMode === 'custom' && block.customMap
            ? block.customMap
            : hotspotMaps.find((m) => m.id === block.mapId) || hotspotMaps[0];
        if (!customOrGlobalMap) return null;
        return (
          <div key={block.id} className="my-8 clear-both">
            <HotspotMapView
              hotspotMaps={[customOrGlobalMap]}
              hotspotMap={customOrGlobalMap}
              pages={allPages}
              onNavigatePage={(slug) => onNavigatePage(slug)}
            />
          </div>
        );
      }

      default:
        return null;
    }
  };

  const cycleTocPosition = () => {
    const nextPos: WikiTocPosition =
      tocPosition === 'inline'
        ? 'top'
        : tocPosition === 'top' && publicHasInfobox
        ? 'sidebar'
        : 'inline';
    setTocOverride({ key: tocKey, pos: nextPos });
  };

  const renderToc = (inSidebar = false) => {
    if (headings.length <= 1 || effectiveTocPosition === 'hidden') return null;
    const positionLabel =
      effectiveTocPosition === 'top'
        ? 'Oben'
        : effectiveTocPosition === 'sidebar'
        ? 'Seitenleiste'
        : 'Im Text';
    return (
      <nav
        id="article-toc"
        aria-label="Inhaltsverzeichnis"
        className={`aap-themed-card aap-shadow-panel rounded-xl bg-[#0A0908]/92 px-4 py-3 scroll-mt-32 border border-black/80 ${
          inSidebar ? 'w-full my-0' : 'my-5 max-w-md'
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ListTree className="h-3.5 w-3.5 aap-themed-accent text-[#5CD62E]" />
            <span className="text-xs font-semibold">Inhaltsverzeichnis</span>
          </div>
          <div className="flex items-center gap-2 text-[11px]">
            <button
              type="button"
              onClick={cycleTocPosition}
              title="Position des Inhaltsverzeichnisses wechseln"
              className="opacity-65 hover:opacity-100 cursor-pointer"
            >
              [{positionLabel}]
            </button>
            <button
              type="button"
              onClick={() => setTocExpanded((v) => !v)}
              className="font-medium aap-themed-accent text-[#5CD62E] hover:underline cursor-pointer"
            >
              [{tocExpanded ? 'Ausblenden' : 'Anzeigen'}]
            </button>
          </div>
        </div>
        {tocExpanded && (
          <ol className="mt-3 space-y-1.5 border-t border-black/80 pt-2.5 text-xs">
            {headings
              .filter((h) => spoilersRevealed || !h.inSpoiler)
              .map((h) => {
                const indentClass =
                  h.depth === 0
                    ? 'font-semibold'
                    : h.depth === 1
                    ? 'pl-4 opacity-85'
                    : h.depth === 2
                    ? 'pl-8 opacity-75'
                    : 'pl-12 opacity-65';
                return (
                  <li key={h.id} className={indentClass}>
                    <a
                      href={`#${h.id}`}
                      className="hover:underline tabular-nums inline-flex items-baseline gap-1.5"
                    >
                      <span className="opacity-70">{h.numberLabel}.</span>
                      <span>{h.text}</span>
                      {h.inSpoiler && (
                        <span className="rounded bg-[#C4170A]/25 px-1.5 py-0.2 text-[9px] font-semibold uppercase tracking-wider text-[#F0715E]">
                          Spoiler
                        </span>
                      )}
                    </a>
                  </li>
                );
              })}

            {!spoilersRevealed && headings.some((h) => h.inSpoiler) && (
              <li className="pt-1">
                <button
                  type="button"
                  onClick={() => setSpoilersRevealed(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#C4170A]/40 bg-[#C4170A]/12 px-2.5 py-1 text-[11px] font-medium text-[#F0715E] transition-colors hover:bg-[#C4170A]/20 cursor-pointer"
                >
                  <ShieldAlert className="h-3 w-3 shrink-0" />
                  <span>
                    {headings.filter((h) => h.inSpoiler).length}{' '}
                    {headings.filter((h) => h.inSpoiler).length === 1
                      ? 'Abschnitt im Spoiler-Bereich'
                      : 'Abschnitte im Spoiler-Bereich'}{' '}
                    (aufdecken)
                  </span>
                </button>
              </li>
            )}
          </ol>
        )}
      </nav>
    );
  };

  const renderSectionWithInfoboxes = (
    blocks: WikiBlock[],
    includeRelatedRail = false
  ) => {
    const infoboxes = blocks.filter(
      (b): b is Extract<WikiBlock, { type: 'infobox' }> => b.type === 'infobox'
    );
    const bodyBlocks = blocks.filter((b) => b.type !== 'infobox');

    const shouldEmbedTocInline =
      includeRelatedRail && headings.length > 1 && effectiveTocPosition === 'inline';

    const buildBodyContent = (fullWidth: boolean) => {
      if (shouldEmbedTocInline) {
        if (bodyBlocks.length > 0) {
          const first = bodyBlocks[0];
          const rest = bodyBlocks.slice(1);
          return (
            <>
              {renderBlock(first, fullWidth)}
              {renderToc(false)}
              {rest.map((b) => renderBlock(b, fullWidth))}
            </>
          );
        }
        return (
          <>
            {renderToc(false)}
            {bodyBlocks.map((b) => renderBlock(b, fullWidth))}
          </>
        );
      }
      return bodyBlocks.map((b) => renderBlock(b, fullWidth));
    };

    if (infoboxes.length === 0) {
      return (
        <div className="flow-root min-w-0 w-full">{buildBodyContent(true)}</div>
      );
    }

    const maxInfoboxWidth = infoboxes.reduce(
      (max, b) => Math.max(max, b.widthPx || 320),
      320
    );

    return (
      <div
        style={{ '--infobox-col-width': `${maxInfoboxWidth}px` } as React.CSSProperties}
        className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[1fr_var(--infobox-col-width,320px)]"
      >
        <div className="order-2 flow-root min-w-0 lg:order-1">
          {buildBodyContent(false)}
        </div>
        <aside
          style={{ width: `${maxInfoboxWidth}px`, maxWidth: '100%' }}
          className="order-1 space-y-6 lg:order-2 lg:sticky lg:top-28"
        >
          {infoboxes.map((box) => (
            <InfoboxCard
              key={box.id}
              templateName={box.templateName}
              title={box.title}
              tabs={box.tabs}
              fields={box.fields}
              imageDisplayMode={box.imageDisplayMode}
              knownSlugs={knownSlugs}
              onNavigatePage={onNavigatePage}
              knownCategories={knownCategoriesMap}
              onNavigateCategory={onNavigateCategory}
            />
          ))}

          {includeRelatedRail &&
            headings.length > 1 &&
            effectiveTocPosition === 'sidebar' &&
            renderToc(true)}

          {includeRelatedRail && newestPages.length > 0 && (
            <div className="aap-themed-card aap-shadow-panel rounded-xl bg-[#0A0908]/90 p-4">
              <p className="text-[11px] font-semibold tracking-[0.18em] uppercase opacity-55">
                Neuste Artikel
              </p>
              <ul className="mt-3 divide-y divide-black/75 text-xs">
                {newestPages.map((rp) => (
                  <li key={rp.slug} className="py-2 first:pt-0 last:pb-0">
                    <button
                      type="button"
                      onClick={() => onNavigatePage(rp.slug)}
                      className="group flex w-full items-center justify-between gap-2 text-left cursor-pointer"
                    >
                      <div className="min-w-0">
                        <span className="block truncate font-semibold group-hover:text-[#5CD62E]">
                          {rp.title}
                        </span>
                        <span className="block truncate text-[11px] opacity-55">
                          {getPageTypeLabel(rp.pageType, pageTypes)}
                        </span>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#4AB91E] opacity-70 group-hover:opacity-100" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {includeRelatedRail && recommendedPages.length > 0 && (
            <div className="aap-themed-card aap-shadow-panel rounded-xl bg-[#0A0908]/90 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#5CD62E]/85">
                  Das könnte dich interessieren
                </p>
                {usesAutoRecommendations && recommendedMode !== 'interest' && (
                  <button
                    type="button"
                    onClick={() => setShuffleTick((t) => t + 1)}
                    title="Vorschläge neu mischen"
                    aria-label="Vorschläge neu mischen"
                    className="rounded-md p-1 text-[#F2EDE8]/50 transition-colors hover:bg-white/5 hover:text-[#5CD62E] cursor-pointer"
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <ul className="mt-3 divide-y divide-black/75 text-xs">
                {recommendedPages.map((rp) => (
                  <li key={rp.slug} className="py-2 first:pt-0 last:pb-0">
                    <button
                      type="button"
                      onClick={() => onNavigatePage(rp.slug)}
                      className="group flex w-full items-center justify-between gap-2 text-left cursor-pointer"
                    >
                      <div className="min-w-0">
                        <span className="block truncate font-semibold group-hover:text-[#5CD62E]">
                          {rp.title}
                        </span>
                        <span className="block truncate text-[11px] opacity-55">
                          {getPageTypeLabel(rp.pageType, pageTypes)}
                        </span>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#4AB91E] opacity-70 group-hover:opacity-100" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>
    );
  };

  const formattedDate = new Date(page.updatedAt).toLocaleDateString('de-AT', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  return (
    <div className="flex items-start gap-4">
      {/* Floating Sticky Quick-Rail */}
      <aside
        aria-label="Schnellaktionen"
        className="hidden lg:flex flex-col items-center gap-2.5 sticky top-28 pt-3 shrink-0"
      >
        {onToggleTheaterMode && (
          <button
            type="button"
            onClick={onToggleTheaterMode}
            title={theaterMode ? 'Standardbreite' : 'Breitbild-Modus'}
            className={`aap-shadow-control flex h-10 w-10 items-center justify-center rounded-xl transition-colors cursor-pointer ${
              theaterMode
                ? 'aap-gradient-bg text-white'
                : 'bg-[#131110]/95 text-[#5CD62E] hover:border-[#4AB91E]'
            }`}
          >
            {theaterMode ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </button>
        )}

        {headings.length > 1 && effectiveTocPosition !== 'hidden' && (
          <a
            href="#article-toc"
            title="Zum Inhaltsverzeichnis"
            className="aap-shadow-control flex h-10 w-10 items-center justify-center rounded-xl bg-[#131110]/95 text-[#F2EDE8]/80 transition-colors hover:border-[#4AB91E] hover:text-[#5CD62E]"
          >
            <ListTree className="h-4 w-4" />
          </a>
        )}

        <button
          type="button"
          onClick={handleCopyLink}
          title={copiedSlug ? 'Link kopiert!' : 'Seitenlink kopieren'}
          className="aap-shadow-control flex h-10 w-10 items-center justify-center rounded-xl bg-[#131110]/95 text-[#F2EDE8]/80 transition-colors hover:border-[#4AB91E] hover:text-[#5CD62E] cursor-pointer"
        >
          {copiedSlug ? (
            <Check className="h-4 w-4 text-[#5CD62E]" />
          ) : (
            <Bookmark className="h-4 w-4" />
          )}
        </button>

        {canEdit && onEditPage && (
          <button
            type="button"
            onClick={onEditPage}
            title="Seite bearbeiten"
            className="aap-gradient-bg aap-shadow-control flex h-10 w-10 items-center justify-center rounded-xl text-white transition-transform hover:scale-105 cursor-pointer"
          >
            <Pencil className="h-4 w-4" />
          </button>
        )}
      </aside>

      {/* Main Elevated Fandom Article Sheet */}
      <article className="aap-top-accent aap-themed-sheet aap-shadow-panel min-w-0 flex-1 overflow-hidden rounded-2xl bg-[#131110]/94 p-6 backdrop-blur-md sm:p-9">
        {activeEditors && activeEditors.filter((e) => !e.isOwnSession).length > 0 && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/45 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
            <div className="flex items-center gap-2.5">
              <span className="relative flex h-2.5 w-2.5 shrink-0">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-amber-400" />
              </span>
              <Pencil className="h-3.5 w-3.5 shrink-0 text-amber-300" />
              <span>
                <strong className="font-semibold text-amber-100">Aktuell in Bearbeitung:</strong>{' '}
                {activeEditors
                  .filter((e) => !e.isOwnSession)
                  .map((e) => {
                    const since = e.startedAt
                      ? new Date(e.startedAt).toLocaleTimeString('de-AT', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : '';
                    return since
                      ? `${e.editorDisplayName} (seit ${since} Uhr)`
                      : e.editorDisplayName;
                  })
                  .join(', ')}{' '}
                arbeitet gerade an dieser Seite.
              </span>
            </div>
            {onRefreshPage && (
              <button
                type="button"
                onClick={onRefreshPage}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-100 hover:bg-amber-500/25 cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" /> Stand neu laden
              </button>
            )}
          </div>
        )}

        {/* Header Row */}
        <header className="border-b border-black/80 pb-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-xs opacity-70">
                <span className="font-semibold text-[#F0715E]">
                  {getPageTypeLabel(page.pageType, pageTypes)}
                </span>
                {page.categories.length > 0 && <span aria-hidden="true">·</span>}
                {page.categories.map((cat, idx) => (
                  <React.Fragment key={cat}>
                    {idx > 0 && <span aria-hidden="true">·</span>}
                    <button
                      type="button"
                      onClick={() => onNavigateCategory(cat)}
                      className="hover:underline cursor-pointer"
                    >
                      {cat}
                    </button>
                  </React.Fragment>
                ))}
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">Kanon-Stand {formattedDate}</span>
                {page.status === 'draft' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-[#F0715E]">Entwurf</span>
                  </>
                )}
              </div>

              <h1
                className={`headline-balance mt-3 ${
                  publicHasInfobox ? 'max-w-3xl' : 'max-w-none'
                } font-display text-4xl font-semibold tracking-tight sm:text-5xl`}
              >
                {page.title}
              </h1>
              {page.subtitle && (
                <p
                  className={`mt-2 ${
                    publicHasInfobox ? 'max-w-2xl' : 'max-w-none'
                  } text-base opacity-75`}
                >
                  {page.subtitle}
                </p>
              )}
            </div>

            {/* Right-aligned Action Cluster */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {canEdit && onEditPage && (
                <button
                  type="button"
                  onClick={onEditPage}
                  className="aap-gradient-bg aap-shadow-control inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white transition-transform hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Seite bearbeiten</span>
                </button>
              )}

              {canEdit && page.revisions.length > 0 && (
                <button
                  type="button"
                  onClick={() => setHistoryOpen((v) => !v)}
                  className={`aap-shadow-control inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                    historyOpen
                      ? 'border-[#4AB91E] bg-[#4AB91E]/15 text-[#5CD62E]'
                      : 'bg-[#0A0908] text-[#F2EDE8]/80 hover:border-[#4AB91E]/60'
                  }`}
                >
                  <History className="h-3.5 w-3.5" />
                  <span className="tabular-nums">Verlauf ({page.revisions.length})</span>
                </button>
              )}

              {onToggleTheaterMode && (
                <button
                  type="button"
                  onClick={onToggleTheaterMode}
                  className="aap-shadow-control inline-flex lg:hidden items-center gap-1.5 rounded-xl bg-[#0A0908] px-3.5 py-2 text-xs font-medium text-[#F2EDE8] whitespace-nowrap cursor-pointer"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span>{theaterMode ? 'Kompakt' : 'Breitbild'}</span>
                </button>
              )}

              {spoilerBlock && (
                <button
                  type="button"
                  onClick={() => setSpoilersRevealed((s) => !s)}
                  className="aap-shadow-control inline-flex items-center gap-1.5 rounded-xl bg-[#0A0908] px-3.5 py-2 text-xs font-medium text-[#F2EDE8] hover:border-[#4AB91E]/60 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {spoilersRevealed ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" />
                      <span>Spoiler aus</span>
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" />
                      <span>Spoiler an</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Member-Only Revision History Drawer */}
          {canEdit && historyOpen && page.revisions.length > 0 && (
            <div className="aap-themed-card aap-shadow-panel mt-5 rounded-xl bg-[#0A0908]/90 p-4">
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#5CD62E]">
                  <Shield className="h-3.5 w-3.5" />
                  <span>Versionsverlauf ({page.revisions.length} Stände)</span>
                </span>
                <button
                  type="button"
                  onClick={() => setHistoryOpen(false)}
                  className="text-xs opacity-60 hover:opacity-100 cursor-pointer"
                >
                  Schließen
                </button>
              </div>
              <ul className="divide-y divide-black/75 text-xs">
                {page.revisions.map((rev) => (
                  <li
                    key={rev.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="font-medium">{rev.note || 'Überarbeitung'}</p>
                      <p className="text-[11px] opacity-55 tabular-nums">
                        {new Date(rev.createdAt).toLocaleString('de-AT')} · {rev.blocks.length} Blöcke
                      </p>
                    </div>
                    {onRestoreRevision && (
                      <button
                        type="button"
                        onClick={() => {
                          onRestoreRevision(rev);
                          setHistoryOpen(false);
                        }}
                        className="aap-shadow-control inline-flex items-center gap-1.5 rounded-lg bg-[#131110] px-3 py-1.5 text-[11px] font-medium text-[#5CD62E] hover:border-[#4AB91E] cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>Wiederherstellen</span>
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </header>

        {/* Top-aligned Inhaltsverzeichnis (TOC) if chosen over inline */}
        {headings.length > 1 && effectiveTocPosition === 'top' && (
          <div className="my-6">{renderToc(false)}</div>
        )}

        {/* Pre-Spoiler Content */}
        <div className="mt-6">{renderSectionWithInfoboxes(publicSection, true)}</div>

        {/* Interactive Spoiler Gate & Spoiler Section */}
        {spoilerBlock && (
          <section className="my-12 border-t border-black/80 pt-8">
            <div className="aap-top-accent aap-themed-card aap-shadow-panel overflow-hidden rounded-2xl border border-[#C4170A]/45 bg-[#0A0908] p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#E62310]" />
                  <div>
                    <h2 className="font-display text-2xl font-semibold">
                      {spoilerBlock.title}
                    </h2>
                    <p className="mt-1 text-sm opacity-70">
                      {spoilerBlock.warningText}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSpoilersRevealed((s) => !s)}
                  className="aap-gradient-bg aap-shadow-control inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {spoilersRevealed ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" />
                      <span>Bereich wieder verbergen</span>
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" />
                      <span>Spoiler-Bereich aufdecken</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {spoilersRevealed && (
              <div className="mt-8">{renderSectionWithInfoboxes(spoilerSection, false)}</div>
            )}
          </section>
        )}

        {/* AAP Kanon-Flamme Widget (1x pro User/Konto pro Seite) */}
        <section className="aap-top-accent aap-themed-card aap-shadow-panel my-10 overflow-hidden rounded-2xl border border-[#C4170A]/35 bg-gradient-to-r from-[#170E0A]/95 via-[#0D0B0A]/95 to-[#15110B]/95 p-6 backdrop-blur-md">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-5">
            <div className="flex items-center gap-4 text-center sm:text-left">
              <div
                className={`relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#0A0908] text-3xl transition-transform ${
                  flameAnimating ? 'scale-125 rotate-6' : 'hover:scale-105'
                }`}
              >
                <span className="select-none filter drop-shadow-[0_0_12px_rgba(240,113,94,0.6)]">
                  🔥
                </span>
                {flameAnimating && (
                  <span className="absolute inset-0 animate-ping rounded-2xl bg-[#C4170A]/30 pointer-events-none" />
                )}
              </div>
              <div>
                <div className="flex items-center justify-center sm:justify-start gap-2">
                  <span className="font-display text-2xl font-bold tabular-nums">
                    {localFlames}
                  </span>
                  <span className="font-display text-lg font-semibold text-[#F0715E]">
                    {localFlames === 1 ? 'Kanon-Flamme' : 'Kanon-Flammen'}
                  </span>
                </div>
                <p className="mt-0.5 text-xs opacity-70">
                  {hasFlamed
                    ? 'Du hast dieser Seite bereits deine Flamme geschenkt (1x pro User).'
                    : 'Zolle diesem Eintrag Respekt und entzünde eine Flamme (1x pro User).'}
                </p>
              </div>
            </div>

            <div className="flex flex-col items-center sm:items-end gap-2 shrink-0">
              <button
                type="button"
                disabled={flamePending}
                onClick={handleGiveFlame}
                className={`aap-shadow-control inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold transition-all active:scale-95 cursor-pointer disabled:opacity-60 ${
                  hasFlamed
                    ? 'border-[#4AB91E]/60 bg-[#4AB91E]/20 text-[#5CD62E] hover:bg-[#4AB91E]/30'
                    : 'bg-gradient-to-r from-[#C4170A] to-[#D97706] text-white hover:scale-105 hover:shadow-[0_0_24px_rgba(196,23,10,0.4)]'
                }`}
              >
                <span className="text-base select-none">🔥</span>
                <span>{hasFlamed ? 'Flamme geschenkt ✓' : 'Flamme schenken'}</span>
              </button>
              {flameToast && (
                <span className="text-[11px] font-semibold text-[#5CD62E]">
                  {flameToast}
                </span>
              )}
            </div>
          </div>
        </section>

        {/* Neuste Artikel & Das könnte dich interessieren (when no Infobox right rail is active) */}
        {!publicHasInfobox && newestPages.length > 0 && (
          <section className="mt-12 border-t border-black/80 pt-6">
            <p className="text-[11px] font-semibold tracking-[0.18em] uppercase opacity-55">
              Neuste Artikel
            </p>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {newestPages.map((rp) => (
                <button
                  key={rp.slug}
                  type="button"
                  onClick={() => onNavigatePage(rp.slug)}
                  className="aap-themed-card aap-shadow-control group flex items-center justify-between gap-2 rounded-xl bg-[#0A0908]/90 px-4 py-3 text-left transition-colors hover:border-[#4AB91E]/65 cursor-pointer"
                >
                  <div className="min-w-0">
                    <span className="block truncate text-xs font-semibold group-hover:text-[#5CD62E]">
                      {rp.title}
                    </span>
                    <span className="block truncate text-[11px] opacity-55">
                      {getPageTypeLabel(rp.pageType, pageTypes)}
                    </span>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#4AB91E] opacity-70 group-hover:opacity-100" />
                </button>
              ))}
            </div>
          </section>
        )}

        {!publicHasInfobox && recommendedPages.length > 0 && (
          <section className="mt-6 rounded-2xl border border-black/80 bg-[#0A0908]/65 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#5CD62E]/90">
                Das könnte dich interessieren
              </p>
              {usesAutoRecommendations && recommendedMode !== 'interest' && (
                <button
                  type="button"
                  onClick={() => setShuffleTick((t) => t + 1)}
                  title="Vorschläge neu mischen"
                  aria-label="Vorschläge neu mischen"
                  className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] text-[#F2EDE8]/55 transition-colors hover:bg-white/5 hover:text-[#5CD62E] cursor-pointer"
                >
                  <Shuffle className="h-3 w-3" />
                  <span>Neu mischen</span>
                </button>
              )}
            </div>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {recommendedPages.map((rp) => (
                <button
                  key={rp.slug}
                  type="button"
                  onClick={() => onNavigatePage(rp.slug)}
                  className="aap-themed-card aap-shadow-control group flex items-center justify-between gap-2 rounded-xl bg-[#0A0908]/90 px-4 py-3 text-left transition-colors hover:border-[#4AB91E]/65 cursor-pointer"
                >
                  <div className="min-w-0">
                    <span className="block truncate text-xs font-semibold group-hover:text-[#5CD62E]">
                      {rp.title}
                    </span>
                    <span className="block truncate text-[11px] opacity-55">
                      {getPageTypeLabel(rp.pageType, pageTypes)}
                    </span>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#4AB91E] opacity-70 group-hover:opacity-100" />
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Backlinks */}
        {backlinks.length > 0 && (
          <aside className="mt-14 border-t border-black/80 pt-6">
            <p className="text-xs font-semibold opacity-60">
              Verlinkt von ({backlinks.length})
            </p>
            <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-2">
              {backlinks.map((b) => (
                <button
                  key={b.slug}
                  type="button"
                  onClick={() => onNavigatePage(b.slug)}
                  className="aap-wiki-link text-sm font-medium hover:underline cursor-pointer"
                >
                  {b.title}
                </button>
              ))}
            </div>
          </aside>
        )}

        {/* Categories Footer */}
        <footer className="mt-8 border-t border-black/80 pt-4 text-xs opacity-65">
          <span>Kategorien: </span>
          {page.categories.length > 0 ? (
            page.categories.map((cat, idx) => (
              <React.Fragment key={slugifyTitle(cat) || cat}>
                {idx > 0 && <span aria-hidden="true"> · </span>}
                <button
                  type="button"
                  onClick={() => onNavigateCategory(cat)}
                  className="font-medium hover:text-[#5CD62E] hover:underline cursor-pointer"
                >
                  {cat}
                </button>
              </React.Fragment>
            ))
          ) : (
            <span>Keine Kategorie zugewiesen</span>
          )}
        </footer>
      </article>
    </div>
  );
}
