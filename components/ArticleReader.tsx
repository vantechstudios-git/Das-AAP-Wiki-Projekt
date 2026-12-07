'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  HotspotMap,
  WikiBlock,
  WikiPage,
  WikiPageType,
  WikiRevision,
} from '@/types/wiki';
import { extractWikiLinksFromText, InlineWikiText, slugifyTitle } from '@/lib/inline-markup';
import { withBasePath } from '@/lib/assets';
import { InfoboxCard } from './InfoboxCard';
import { WikiImage } from './WikiImage';
import { HotspotMapView } from './HotspotMapView';
import {
  ArrowRight,
  BarChart3,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  History,
  Layers,
  ListTree,
  Maximize2,
  Minimize2,
  Pencil,
  RotateCcw,
  Shield,
  ShieldAlert,
} from 'lucide-react';
import { useWikiAuth } from '@/lib/auth-context';

interface ArticleReaderProps {
  page: WikiPage;
  allPages: WikiPage[];
  hotspotMaps: HotspotMap[];
  knownSlugs: Map<string, string>;
  theaterMode?: boolean;
  onToggleTheaterMode?: () => void;
  onEditPage?: () => void;
  onRestoreRevision?: (revision: WikiRevision) => void;
  onNavigatePage: (slug: string, missingTitle?: string) => void;
  onFlamePage?: (slug: string) => number | Promise<number>;
  onNavigateCategory: (categoryName: string) => void;
}

const PAGE_TYPE_LABEL: Record<WikiPageType, string> = {
  character: 'Charakter',
  work: 'Werk',
  location: 'Schauplatz',
  system: 'System',
  hub: 'Portal',
};

function RotationGalleryBlock({
  block,
  onNavigatePage,
}: {
  block: Extract<WikiBlock, { type: 'gallery' }>;
  onNavigatePage: (slug: string) => void;
}) {
  const [angleDeg, setAngleDeg] = useState(0);
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; startAngle: number } | null>(null);
  const count = block.items.length;
  const stepDeg = count > 0 ? 360 / count : 360;

  const activeIdx = useMemo(() => {
    if (count === 0) return 0;
    const raw = Math.round(-angleDeg / stepDeg);
    return ((raw % count) + count) % count;
  }, [angleDeg, count, stepDeg]);

  const radius = Math.max(150, Math.min(260, count * 42));

  return (
    <div className="aap-themed-card aap-shadow-panel my-8 clear-both rounded-2xl bg-[#0A0908]/95 p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          {block.title && (
            <h4 className="font-display italic text-xl font-semibold text-[#F2EDE8]">
              {block.title}
            </h4>
          )}
          <p className="text-[11px] text-[#F2EDE8]/50">
            Ziehen oder Pfeile nutzen · {activeIdx + 1} / {count}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAngleDeg((a) => a + stepDeg)}
            aria-label="Vorheriges Objekt"
            className="aap-shadow-control inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#131110] text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setAngleDeg((a) => a - stepDeg)}
            aria-label="Nächstes Objekt"
            className="aap-shadow-control inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#131110] text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        onPointerDown={(e) => {
          dragStartRef.current = { x: e.clientX, startAngle: angleDeg };
          setDragging(true);
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!dragStartRef.current) return;
          const dx = e.clientX - dragStartRef.current.x;
          setAngleDeg(dragStartRef.current.startAngle + dx * 0.42);
        }}
        onPointerUp={() => {
          dragStartRef.current = null;
          setDragging(false);
        }}
        onPointerCancel={() => {
          dragStartRef.current = null;
          setDragging(false);
        }}
        className="relative h-[300px] w-full overflow-hidden rounded-xl bg-black/55 select-none touch-none cursor-grab active:cursor-grabbing"
        style={{ perspective: '950px' }}
      >
        <div
          className="absolute inset-0 flex items-center justify-center"
          style={{
            transformStyle: 'preserve-3d',
            transform: `translateZ(-${radius}px) rotateY(${angleDeg}deg)`,
            transition: dragging ? 'none' : 'transform 450ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          {block.items.map((item, idx) => {
            const itemAngle = idx * stepDeg;
            const isFront = idx === activeIdx;
            return (
              <div
                key={item.id}
                onClick={(e) => {
                  e.stopPropagation();
                  if (isFront && item.linkSlug) {
                    onNavigatePage(item.linkSlug);
                  } else {
                    setAngleDeg(-idx * stepDeg);
                  }
                }}
                style={{
                  transform: `rotateY(${itemAngle}deg) translateZ(${radius}px)`,
                  backfaceVisibility: 'hidden',
                }}
                className={`aap-shadow-panel absolute w-[190px] overflow-hidden rounded-xl bg-[#131110] p-2 transition-opacity cursor-pointer ${
                  isFront ? 'ring-2 ring-[#4AB91E]/75 opacity-100' : 'opacity-80 hover:opacity-100'
                }`}
              >
                <div className="aspect-[3/4] overflow-hidden rounded-lg bg-[#0A0908]">
                  <img
                    src={withBasePath(item.url)}
                    alt={item.label}
                    draggable={false}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
                <p className="mt-2 truncate text-center text-xs font-semibold text-[#F2EDE8]">
                  {item.label}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {block.items[activeIdx] && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="min-w-0">
            <span className="font-semibold text-[#F2EDE8]">
              {block.items[activeIdx].label}
            </span>
            {block.items[activeIdx].caption && (
              <span className="ml-2 text-[#F2EDE8]/60">
                — {block.items[activeIdx].caption}
              </span>
            )}
          </div>
          {block.items[activeIdx].linkSlug && (
            <button
              type="button"
              onClick={() => onNavigatePage(block.items[activeIdx].linkSlug!)}
              className="aap-gradient-bg a-button rounded-lg px-3 py-1 text-[11px] font-semibold text-white cursor-pointer"
            >
              Seite öffnen
            </button>
          )}
        </div>
      )}
    </div>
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
          <h4 className="mb-3 font-display italic text-xl font-semibold text-[#F2EDE8]">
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
              <p className="mt-1 font-display italic text-2xl font-semibold">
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

  return (
    <div className="my-8 clear-both">
      {block.title && (
        <h4 className="mb-3 font-display italic text-xl font-semibold text-[#F2EDE8]">
          {block.title}
        </h4>
      )}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {block.items.map((item) => (
          <div
            key={item.id}
            className="aap-themed-card aap-shadow-panel rounded-xl bg-[#0A0908] p-2.5 transition-colors hover:border-[#C4170A]/60"
          >
            <WikiImage
              src={item.url}
              alt={item.label}
              aspectClass="aspect-[3/4]"
              enableLightbox={!item.linkSlug}
            />
            <div className="mt-2.5">
              {item.linkSlug ? (
                <button
                  type="button"
                  onClick={() => onNavigatePage(item.linkSlug!)}
                  className="text-left text-xs font-semibold text-[#5CD62E] hover:text-[#F2EDE8] hover:underline cursor-pointer"
                >
                  {item.label}
                </button>
              ) : (
                <p className="text-xs font-semibold text-[#F2EDE8]">{item.label}</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function TabsBlockRenderer({
  block,
  knownSlugs,
  onNavigatePage,
}: {
  block: Extract<WikiBlock, { type: 'tabs' }>;
  knownSlugs: Map<string, string>;
  onNavigatePage: (slug: string, missingTitle?: string) => void;
}) {
  const [activeIdx, setActiveIdx] = useState(0);
  if (block.tabs.length === 0) return null;
  const safeIdx = Math.min(activeIdx, block.tabs.length - 1);
  const current = block.tabs[safeIdx] || block.tabs[0];

  return (
    <section className="aap-themed-card aap-shadow-panel my-7 clear-both rounded-2xl bg-[#0A0908]/90 p-5">
      {block.title && (
        <div className="mb-3 flex items-center gap-2">
          <Layers className="h-4 w-4 text-[#5CD62E]" />
          <h4 className="font-display italic text-xl font-semibold text-[#F2EDE8]">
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
          <h5 className="font-display italic text-lg font-semibold text-[#F2EDE8]">
            {current.heading}
          </h5>
        )}
        <p className="text-sm leading-relaxed text-[#F2EDE8]/84">
          <InlineWikiText
            text={current.body}
            knownSlugs={knownSlugs}
            onNavigatePage={onNavigatePage}
          />
        </p>
      </div>
    </section>
  );
}

export function ArticleReader({
  page,
  allPages,
  hotspotMaps,
  knownSlugs,
  theaterMode = false,
  onToggleTheaterMode,
  onEditPage,
  onRestoreRevision,
  onNavigatePage,
  onFlamePage,
  onNavigateCategory,
}: ArticleReaderProps) {
  const { canEdit } = useWikiAuth();
  const [spoilersRevealed, setSpoilersRevealed] = useState(false);
  const [tocExpanded, setTocExpanded] = useState(true);
  const [tocPosition, setTocPosition] = useState<'inline' | 'top'>('inline');
  const [copiedSlug, setCopiedSlug] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  // Flame emoji tribute counter
  const [flameDelta, setFlameDelta] = useState(0);
  const [hasFlamed, setHasFlamed] = useState(() => {
    if (typeof window !== 'undefined') {
      return Boolean(localStorage.getItem(`aap_flamed_${page.slug}`));
    }
    return false;
  });
  const [flameAnimating, setFlameAnimating] = useState(false);
  const [flameToast, setFlameToast] = useState<string | null>(null);

  const localFlames = (page.flames || 0) + flameDelta;

  const handleGiveFlame = async () => {
    setFlameAnimating(true);
    setTimeout(() => setFlameAnimating(false), 850);

    setFlameDelta((d) => d + 1);
    setHasFlamed(true);

    if (typeof window !== 'undefined') {
      const currentStored = parseInt(localStorage.getItem(`aap_flamed_${page.slug}`) || '0', 10);
      localStorage.setItem(`aap_flamed_${page.slug}`, String(currentStored + 1));
    }

    setFlameToast('🔥 Flamme entzündet! Dem Charakter Tribut gezollt.');
    setTimeout(() => setFlameToast(null), 3000);

    if (onFlamePage) {
      try {
        await onFlamePage(page.slug);
      } catch {
        // Handled gracefully
      }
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

  const headings = useMemo(() => {
    return page.blocks
      .filter((b): b is Extract<WikiBlock, { type: 'heading' }> => b.type === 'heading')
      .map((h) => ({
        id: h.id,
        level: h.level,
        text: h.text,
      }));
  }, [page.blocks]);

  const backlinks = useMemo(() => {
    return allPages.filter((other) => {
      if (other.slug === page.slug) return false;
      for (const b of other.blocks) {
        if (b.type === 'paragraph' || b.type === 'quote' || b.type === 'callout') {
          if (extractWikiLinksFromText(b.text).includes(page.slug)) return true;
        } else if (b.type === 'list') {
          if (b.items.some((it) => extractWikiLinksFromText(it).includes(page.slug))) {
            return true;
          }
        } else if (b.type === 'infobox') {
          if (b.fields.some((f) => extractWikiLinksFromText(f.value).includes(page.slug))) {
            return true;
          }
        } else if (b.type === 'tabs') {
          if (b.tabs.some((t) => extractWikiLinksFromText(t.body).includes(page.slug))) {
            return true;
          }
        } else if (b.type === 'timeline') {
          if (
            b.entries.some(
              (en) =>
                en.linkSlug === page.slug ||
                extractWikiLinksFromText(en.detail).includes(page.slug)
            )
          ) {
            return true;
          }
        }
      }
      return false;
    });
  }, [allPages, page.slug]);

  const relatedPages = useMemo(() => {
    return allPages
      .filter((p) => p.slug !== page.slug)
      .slice(0, 4);
  }, [allPages, page.slug]);

  const handleCopyLink = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href).catch(() => {});
    }
    setCopiedSlug(true);
    setTimeout(() => setCopiedSlug(false), 1800);
  };

  const renderBlock = (block: WikiBlock) => {
    switch (block.type) {
      case 'heading':
        if (block.level === 2) {
          return (
            <h2
              key={block.id}
              id={block.id}
              className="mt-10 mb-4 flex items-center gap-3 border-b border-black/80 pb-2 font-display italic text-3xl font-semibold text-[#F2EDE8] sm:text-4xl scroll-mt-32"
            >
              <span>{block.text}</span>
            </h2>
          );
        }
        return (
          <h3
            key={block.id}
            id={block.id}
            className="mt-7 mb-3 font-display italic text-2xl font-semibold text-[#F2EDE8] scroll-mt-32"
          >
            {block.text}
          </h3>
        );

      case 'paragraph':
        return (
          <div key={block.id} className="my-4 space-y-4">
            {block.text.split(/\n{2,}/).map((para, i) => (
              <p
                key={i}
                className="max-w-[68ch] text-[15.5px] leading-[1.82] tracking-[0.005em] text-[#F2EDE8]/84"
              >
                <InlineWikiText
                  text={para}
                  knownSlugs={knownSlugs}
                  onNavigatePage={onNavigatePage}
                />
              </p>
            ))}
          </div>
        );

      case 'quote':
        return (
          <blockquote
            key={block.id}
            className="aap-themed-card aap-shadow-panel my-7 clear-both max-w-[64ch] rounded-xl bg-[#0A0908]/90 px-6 py-5"
          >
            <p className="font-display italic text-xl leading-relaxed text-[#F2EDE8]/92">
              „
              <InlineWikiText
                text={block.text}
                knownSlugs={knownSlugs}
                onNavigatePage={onNavigatePage}
              />
              “
            </p>
            {block.attribution && (
              <footer className="mt-2.5 text-xs font-semibold text-[#F2EDE8]/55">
                — {block.attribution}
              </footer>
            )}
          </blockquote>
        );

      case 'list': {
        const ListTag = block.ordered ? 'ol' : 'ul';
        return (
          <ListTag
            key={block.id}
            className={`my-4 max-w-[68ch] space-y-2.5 pl-5 text-[15px] leading-[1.75] text-[#F2EDE8]/84 ${
              block.ordered ? 'list-decimal' : 'list-disc marker:text-[#C4170A]'
            }`}
          >
            {block.items.map((item, idx) => (
              <li key={idx}>
                <InlineWikiText
                  text={item}
                  knownSlugs={knownSlugs}
                  onNavigatePage={onNavigatePage}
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
            />
          </div>
        );
      }

      case 'callout': {
        const toneStyles =
          block.kind === 'summary'
            ? 'border-[#4AB91E]/35 bg-[#4AB91E]/[0.07]'
            : block.kind === 'lore'
            ? 'border-[#C4170A]/35 bg-[#C4170A]/[0.07]'
            : 'aap-themed-card aap-shadow-panel bg-[#0A0908]/80';
        const kickerColor =
          block.kind === 'summary'
            ? 'text-[#5CD62E]'
            : block.kind === 'lore'
            ? 'text-[#F0715E]'
            : 'text-[#F2EDE8]/70';
        const kindLabel =
          block.kind === 'summary'
            ? 'Zusammenfassung'
            : block.kind === 'lore'
            ? 'Lore-Kontext'
            : 'Hinweis';
        return (
          <div
            key={block.id}
            className={`my-6 clear-both rounded-xl border p-5 shadow-lg ${toneStyles}`}
          >
            <span className={`block text-[11px] font-semibold uppercase tracking-wider ${kickerColor}`}>
              {kindLabel}
            </span>
            {block.title && (
              <h4 className="mt-1 font-display italic text-xl font-semibold text-[#F2EDE8]">
                {block.title}
              </h4>
            )}
            <p className="mt-2 text-sm leading-relaxed text-[#F2EDE8]/80">
              <InlineWikiText
                text={block.text}
                knownSlugs={knownSlugs}
                onNavigatePage={onNavigatePage}
              />
            </p>
          </div>
        );
      }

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
              <BarChart3 className="h-4 w-4 text-[#5CD62E]" />
              <h4 className="font-display italic text-xl font-semibold text-[#F2EDE8]">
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
                      <span className="font-semibold text-[#F2EDE8]">{item.label}</span>
                      <span className="font-mono text-[11px] text-[#5CD62E] tabular-nums">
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
                      <p className="mt-1 text-[11px] text-[#F2EDE8]/55">{item.note}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        );

      case 'timeline':
        return (
          <section
            key={block.id}
            className="aap-themed-card aap-shadow-panel my-8 clear-both rounded-2xl bg-[#0A0908]/92 p-5"
          >
            <div className="mb-4 flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#F0715E]" />
              <h4 className="font-display italic text-xl font-semibold text-[#F2EDE8]">
                {block.title || 'Chronik & Wendepunkte'}
              </h4>
            </div>
            <ol className="relative space-y-5 border-l-2 border-black/90 pl-5">
              {block.entries.map((entry) => (
                <li key={entry.id} className="relative">
                  <span className="aap-gradient-bg absolute -left-[27px] top-1.5 h-3 w-3 rounded-full ring-2 ring-[#0A0908]" />
                  <span className="block text-[11px] font-semibold tracking-wider uppercase text-[#5CD62E] tabular-nums">
                    {entry.era}
                  </span>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2">
                    <h5 className="font-display italic text-lg font-semibold text-[#F2EDE8]">
                      {entry.title}
                    </h5>
                    {entry.linkSlug && (
                      <button
                        type="button"
                        onClick={() => onNavigatePage(entry.linkSlug!)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5CD62E] hover:underline cursor-pointer"
                      >
                        <span>Artikel</span>
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                  {entry.detail && (
                    <p className="mt-1 text-xs leading-relaxed text-[#F2EDE8]/78">
                      <InlineWikiText
                        text={entry.detail}
                        knownSlugs={knownSlugs}
                        onNavigatePage={onNavigatePage}
                      />
                    </p>
                  )}
                </li>
              ))}
            </ol>
          </section>
        );

      case 'tabs':
        return (
          <TabsBlockRenderer
            key={block.id}
            block={block}
            knownSlugs={knownSlugs}
            onNavigatePage={onNavigatePage}
          />
        );

      case 'hotspot_map': {
        const map = hotspotMaps.find((m) => m.id === block.mapId) || hotspotMaps[0];
        if (!map) return null;
        return (
          <div key={block.id} className="my-8 clear-both">
            <HotspotMapView
              hotspotMap={map}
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

  const renderToc = () => {
    if (headings.length <= 1) return null;
    return (
      <nav
        id="article-toc"
        aria-label="Inhaltsverzeichnis"
        className="aap-themed-card aap-shadow-panel my-5 max-w-md rounded-xl bg-[#0A0908]/92 px-4 py-3 scroll-mt-32 border border-black/80"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ListTree className="h-3.5 w-3.5 text-[#5CD62E]" />
            <span className="text-xs font-semibold text-[#F2EDE8]">Inhaltsverzeichnis</span>
          </div>
          <div className="flex items-center gap-2 text-[11px]">
            <button
              type="button"
              onClick={() => setTocPosition((p) => (p === 'inline' ? 'top' : 'inline'))}
              title="Position wechseln: Im Text auf Infobox-Höhe oder oben als Leiste"
              className="text-[#F2EDE8]/60 hover:text-[#5CD62E] cursor-pointer"
            >
              [{tocPosition === 'inline' ? 'Position: Im Text' : 'Position: Oben'}]
            </button>
            <button
              type="button"
              onClick={() => setTocExpanded((v) => !v)}
              className="font-medium text-[#5CD62E] hover:underline cursor-pointer"
            >
              [{tocExpanded ? 'Ausblenden' : 'Anzeigen'}]
            </button>
          </div>
        </div>
        {tocExpanded && (
          <ol className="mt-3 space-y-1.5 border-t border-black/80 pt-2.5 text-xs">
            {headings.map((h, i) => (
              <li
                key={h.id}
                className={
                  h.level === 3
                    ? 'pl-4 text-[#F2EDE8]/65'
                    : 'font-semibold text-[#F2EDE8]'
                }
              >
                <a
                  href={`#${h.id}`}
                  className="hover:text-[#5CD62E] hover:underline tabular-nums"
                >
                  {i + 1}. {h.text}
                </a>
              </li>
            ))}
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

    if (infoboxes.length === 0 && !includeRelatedRail) {
      return <div className="flow-root">{bodyBlocks.map(renderBlock)}</div>;
    }

    const maxInfoboxWidth = infoboxes.reduce(
      (max, b) => Math.max(max, b.widthPx || 320),
      320
    );

    const shouldEmbedToc = includeRelatedRail && headings.length > 1 && tocPosition === 'inline';

    let leftColumnContent: React.ReactNode;
    if (shouldEmbedToc) {
      if (bodyBlocks.length > 0) {
        const first = bodyBlocks[0];
        const rest = bodyBlocks.slice(1);
        leftColumnContent = (
          <>
            {renderBlock(first)}
            {renderToc()}
            {rest.map(renderBlock)}
          </>
        );
      } else {
        leftColumnContent = (
          <>
            {renderToc()}
            {bodyBlocks.map(renderBlock)}
          </>
        );
      }
    } else {
      leftColumnContent = bodyBlocks.map(renderBlock);
    }

    return (
      <div
        style={{ '--infobox-col-width': `${maxInfoboxWidth}px` } as React.CSSProperties}
        className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[1fr_var(--infobox-col-width,320px)]"
      >
        <div className="order-2 flow-root min-w-0 lg:order-1">
          {leftColumnContent}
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
              knownSlugs={knownSlugs}
              onNavigatePage={onNavigatePage}
            />
          ))}

          {includeRelatedRail && relatedPages.length > 0 && (
            <div className="aap-themed-card aap-shadow-panel rounded-xl bg-[#0A0908]/90 p-4">
              <p className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#F2EDE8]/50">
                Wichtige Artikel
              </p>
              <ul className="mt-3 divide-y divide-black/75 text-xs">
                {relatedPages.map((rp) => (
                  <li key={rp.slug} className="py-2 first:pt-0 last:pb-0">
                    <button
                      type="button"
                      onClick={() => onNavigatePage(rp.slug)}
                      className="group flex w-full items-center justify-between gap-2 text-left cursor-pointer"
                    >
                      <div className="min-w-0">
                        <span className="block truncate font-semibold text-[#F2EDE8] group-hover:text-[#5CD62E]">
                          {rp.title}
                        </span>
                        <span className="block truncate text-[11px] text-[#F2EDE8]/50">
                          {PAGE_TYPE_LABEL[rp.pageType]}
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

        <a
          href="#article-toc"
          title="Zum Inhaltsverzeichnis"
          className="aap-shadow-control flex h-10 w-10 items-center justify-center rounded-xl bg-[#131110]/95 text-[#F2EDE8]/80 transition-colors hover:border-[#4AB91E] hover:text-[#5CD62E]"
        >
          <ListTree className="h-4 w-4" />
        </a>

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
        {/* Header Row */}
        <header className="border-b border-black/80 pb-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#F2EDE8]/60">
                <span className="font-semibold text-[#F0715E]">
                  {PAGE_TYPE_LABEL[page.pageType]}
                </span>
                {page.categories.length > 0 && <span aria-hidden="true">·</span>}
                {page.categories.map((cat, idx) => (
                  <React.Fragment key={cat}>
                    {idx > 0 && <span aria-hidden="true">·</span>}
                    <button
                      type="button"
                      onClick={() => onNavigateCategory(cat)}
                      className="hover:text-[#5CD62E] hover:underline cursor-pointer"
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

              <h1 className="headline-balance mt-3 max-w-3xl font-display italic text-4xl font-semibold tracking-tight text-[#F2EDE8] sm:text-5xl">
                {page.title}
              </h1>
              {page.subtitle && (
                <p className="mt-2 max-w-2xl text-base text-[#F2EDE8]/68">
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
                  className="text-xs text-[#F2EDE8]/55 hover:text-[#F2EDE8] cursor-pointer"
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
                      <p className="font-medium text-[#F2EDE8]">{rev.note || 'Überarbeitung'}</p>
                      <p className="text-[11px] text-[#F2EDE8]/50 tabular-nums">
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
        {headings.length > 1 && tocPosition === 'top' && (
          <div className="my-6">{renderToc()}</div>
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
                    <h2 className="font-display italic text-2xl font-semibold text-[#F2EDE8]">
                      {spoilerBlock.title}
                    </h2>
                    <p className="mt-1 text-sm text-[#F2EDE8]/68">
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

        {/* AAP Kanon-Flamme 🔥 Widget */}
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
                  <span className="font-display italic text-2xl font-bold text-[#F2EDE8] tabular-nums">
                    {localFlames}
                  </span>
                  <span className="font-display italic text-lg font-semibold text-[#F0715E]">
                    {localFlames === 1 ? 'Kanon-Flamme' : 'Kanon-Flammen'}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[#F2EDE8]/68">
                  {hasFlamed
                    ? 'Du hast dieser Seite eine Flamme gewidmet! Klicke erneut, um mehr Energie hinzuzufügen.'
                    : 'Zolle diesem Eintrag Respekt und entzünde eine Flamme für die Community.'}
                </p>
              </div>
            </div>

            <div className="flex flex-col items-center sm:items-end gap-2 shrink-0">
              <button
                type="button"
                onClick={handleGiveFlame}
                className="aap-shadow-control inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#C4170A] to-[#D97706] px-5 py-2.5 text-xs font-bold text-white transition-all hover:scale-105 hover:shadow-[0_0_24px_rgba(196,23,10,0.4)] active:scale-95 cursor-pointer"
              >
                <span className="text-base select-none">🔥</span>
                <span>{hasFlamed ? 'Flamme weiter anfachen (+1)' : 'Flamme entzünden (+1)'}</span>
              </button>
              {flameToast && (
                <span className="text-[11px] font-semibold text-[#5CD62E] animate-fade-in">
                  {flameToast}
                </span>
              )}
            </div>
          </div>
        </section>

        {/* Backlinks */}
        {backlinks.length > 0 && (
          <aside className="mt-14 border-t border-black/80 pt-6">
            <p className="text-xs font-semibold text-[#F2EDE8]/55">
              Verlinkt von ({backlinks.length})
            </p>
            <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-2">
              {backlinks.map((b) => (
                <button
                  key={b.slug}
                  type="button"
                  onClick={() => onNavigatePage(b.slug)}
                  className="text-sm font-medium text-[#5CD62E] hover:text-[#F2EDE8] hover:underline cursor-pointer"
                >
                  {b.title}
                </button>
              ))}
            </div>
          </aside>
        )}

        {/* Categories Footer */}
        <footer className="mt-8 border-t border-black/80 pt-4 text-xs text-[#F2EDE8]/55">
          <span>Kategorien: </span>
          {page.categories.length > 0 ? (
            page.categories.map((cat, idx) => (
              <React.Fragment key={slugifyTitle(cat) || cat}>
                {idx > 0 && <span aria-hidden="true"> · </span>}
                <button
                  type="button"
                  onClick={() => onNavigateCategory(cat)}
                  className="font-medium text-[#F2EDE8] hover:text-[#5CD62E] hover:underline cursor-pointer"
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
