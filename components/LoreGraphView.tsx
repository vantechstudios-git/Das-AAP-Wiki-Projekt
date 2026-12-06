'use client';

import React, { useMemo, useState } from 'react';
import { LoreRelation, WikiPage, WikiPageType } from '@/types/wiki';
import { extractWikiLinksFromText } from '@/lib/inline-markup';
import { ArrowRight, Plus, Trash2 } from 'lucide-react';

interface LoreGraphViewProps {
  pages: WikiPage[];
  relations: LoreRelation[];
  onNavigatePage: (slug: string) => void;
  onAddRelation: (rel: Omit<LoreRelation, 'id'>) => Promise<void>;
  onDeleteRelation: (id: string) => Promise<void>;
  readOnly?: boolean;
}

const TYPE_LABELS: Record<WikiPageType, string> = {
  character: 'Charakter',
  location: 'Ort',
  work: 'Werk',
  system: 'System',
  hub: 'Portal',
};

const TYPE_COLORS: Record<WikiPageType, string> = {
  character: '#E62310',
  location: '#4AB91E',
  work: '#9C5A24',
  system: '#C4170A',
  hub: '#F2EDE8',
};

export function LoreGraphView({
  pages,
  relations,
  onNavigatePage,
  onAddRelation,
  onDeleteRelation,
  readOnly = false,
}: LoreGraphViewProps) {
  const [filterType, setFilterType] = useState<'all' | WikiPageType>('all');
  const [selectedSlug, setSelectedSlug] = useState<string>(
    pages[0]?.slug || 'rodriguez-sanchez'
  );
  const [sourceSlug, setSourceSlug] = useState<string>(pages[0]?.slug || '');
  const [targetSlug, setTargetSlug] = useState<string>(pages[1]?.slug || '');
  const [relLabel, setRelLabel] = useState<string>('');
  const [adding, setAdding] = useState(false);

  const visiblePages = useMemo(() => {
    if (filterType === 'all') return pages;
    return pages.filter((p) => p.pageType === filterType);
  }, [pages, filterType]);

  const edges = useMemo(() => {
    const slugSet = new Set(visiblePages.map((p) => p.slug));
    const list: {
      id?: string;
      source: string;
      target: string;
      label: string;
      curated: boolean;
    }[] = [];

    for (const rel of relations) {
      if (slugSet.has(rel.sourceSlug) && slugSet.has(rel.targetSlug)) {
        list.push({
          id: rel.id,
          source: rel.sourceSlug,
          target: rel.targetSlug,
          label: rel.label,
          curated: true,
        });
      }
    }

    for (const page of visiblePages) {
      const autoTargets = new Set<string>();
      for (const block of page.blocks) {
        if (block.type === 'paragraph' || block.type === 'quote') {
          extractWikiLinksFromText(block.text).forEach((t) => autoTargets.add(t));
        } else if (block.type === 'list') {
          block.items.forEach((item) =>
            extractWikiLinksFromText(item).forEach((t) => autoTargets.add(t))
          );
        } else if (block.type === 'infobox') {
          block.fields.forEach((f) =>
            extractWikiLinksFromText(f.value).forEach((t) => autoTargets.add(t))
          );
        }
      }
      for (const target of autoTargets) {
        if (
          target !== page.slug &&
          slugSet.has(target) &&
          !list.some(
            (e) =>
              (e.source === page.slug && e.target === target) ||
              (e.source === target && e.target === page.slug)
          )
        ) {
          list.push({
            source: page.slug,
            target,
            label: 'verlinkt mit',
            curated: false,
          });
        }
      }
    }

    return list;
  }, [visiblePages, relations]);

  const nodePositions = useMemo(() => {
    const pos = new Map<string, { x: number; y: number }>();
    const count = visiblePages.length;
    if (count === 0) return pos;

    const degrees = new Map<string, number>();
    visiblePages.forEach((p) => degrees.set(p.slug, 0));
    edges.forEach((e) => {
      degrees.set(e.source, (degrees.get(e.source) || 0) + 1);
      degrees.set(e.target, (degrees.get(e.target) || 0) + 1);
    });

    const sorted = [...visiblePages].sort(
      (a, b) => (degrees.get(b.slug) || 0) - (degrees.get(a.slug) || 0)
    );

    const cx = 460;
    const cy = 260;
    pos.set(sorted[0].slug, { x: cx, y: cy });

    const outer = sorted.slice(1);
    outer.forEach((page, i) => {
      const angle = (i / Math.max(1, outer.length)) * Math.PI * 2 - Math.PI / 2;
      const rx = 310;
      const ry = 180;
      pos.set(page.slug, {
        x: Math.round(cx + Math.cos(angle) * rx),
        y: Math.round(cy + Math.sin(angle) * ry),
      });
    });

    return pos;
  }, [visiblePages, edges]);

  const activePage = pages.find((p) => p.slug === selectedSlug) || visiblePages[0];
  const activeEdges = edges.filter(
    (e) => e.source === activePage?.slug || e.target === activePage?.slug
  );

  const handleCreateRelation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceSlug || !targetSlug || sourceSlug === targetSlug || !relLabel.trim()) {
      return;
    }
    setAdding(true);
    try {
      await onAddRelation({
        sourceSlug,
        targetSlug,
        label: relLabel.trim(),
      });
      setRelLabel('');
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <p className="grad-text inline-block text-xs font-semibold tracking-[0.2em] uppercase">
            Verknüpfungen &amp; Relationen
          </p>
          <h1 className="mt-1 font-display italic text-4xl font-semibold text-[#F2EDE8]">
            Lore Overview Graph
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-white/10 bg-[#131110] p-1">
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
              onClick={() => setFilterType(key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                filterType === key
                  ? 'aap-gradient-bg text-white'
                  : 'text-[#F2EDE8]/65 hover:text-[#F2EDE8]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
        <div className="rounded-2xl border border-white/10 bg-[#131110] p-4">
          <div className="w-full overflow-x-auto">
            <svg
              viewBox="0 0 920 520"
              className="h-auto min-w-[640px] w-full select-none"
              role="img"
              aria-label="Beziehungsgraph des AAP-Universums"
            >
              <defs>
                <pattern
                  id="aap-dark-grid"
                  width="40"
                  height="40"
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d="M 40 0 L 0 0 0 40"
                    fill="none"
                    stroke="rgba(255,255,255,0.06)"
                    strokeWidth="0.7"
                  />
                </pattern>
              </defs>
              <rect width="920" height="520" fill="url(#aap-dark-grid)" rx="12" />

              {edges.map((edge, idx) => {
                const a = nodePositions.get(edge.source);
                const b = nodePositions.get(edge.target);
                if (!a || !b) return null;
                const isHighlighted =
                  activePage &&
                  (edge.source === activePage.slug || edge.target === activePage.slug);
                const midX = (a.x + b.x) / 2;
                const midY = (a.y + b.y) / 2;

                return (
                  <g key={`${edge.source}-${edge.target}-${idx}`}>
                    <line
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke={
                        isHighlighted
                          ? edge.curated
                            ? '#E62310'
                            : '#4AB91E'
                          : 'rgba(255,255,255,0.14)'
                      }
                      strokeWidth={isHighlighted ? 2.2 : 1.1}
                      strokeDasharray={edge.curated ? undefined : '4 4'}
                    />
                    {isHighlighted && (
                      <g transform={`translate(${midX}, ${midY})`}>
                        <rect
                          x={-72}
                          y={-11}
                          width={144}
                          height={21}
                          rx={6}
                          fill="#0A0908"
                          stroke="rgba(255,255,255,0.22)"
                        />
                        <text
                          textAnchor="middle"
                          y={3}
                          fontSize="10"
                          fill="#F2EDE8"
                          fontWeight="600"
                        >
                          {edge.label.slice(0, 24)}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}

              {visiblePages.map((page) => {
                const pt = nodePositions.get(page.slug);
                if (!pt) return null;
                const isSelected = activePage?.slug === page.slug;
                const color = TYPE_COLORS[page.pageType];
                const isNeighbor = activeEdges.some(
                  (e) => e.source === page.slug || e.target === page.slug
                );

                return (
                  <g
                    key={page.slug}
                    transform={`translate(${pt.x}, ${pt.y})`}
                    onClick={() => setSelectedSlug(page.slug)}
                    className="cursor-pointer"
                  >
                    <circle
                      r={isSelected ? 24 : 18}
                      fill={isSelected ? color : '#0A0908'}
                      stroke={color}
                      strokeWidth={isSelected ? 3 : isNeighbor ? 2.4 : 1.5}
                    />
                    <text
                      textAnchor="middle"
                      y={4}
                      fontSize="11"
                      fontWeight="700"
                      fill={isSelected ? '#FFFFFF' : color}
                    >
                      {page.title.slice(0, 2).toUpperCase()}
                    </text>
                    <rect
                      x={-80}
                      y={isSelected ? 29 : 23}
                      width={160}
                      height={22}
                      rx={6}
                      fill="#0A0908"
                      stroke={isSelected ? color : 'rgba(255,255,255,0.16)'}
                    />
                    <text
                      textAnchor="middle"
                      y={isSelected ? 44 : 38}
                      fontSize="11"
                      fontWeight="600"
                      fill="#F2EDE8"
                    >
                      {page.title.length > 22
                        ? `${page.title.slice(0, 21)}…`
                        : page.title}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-3 text-xs text-[#F2EDE8]/55">
            <span>Rot: Kuratierte Beziehung · Grün gestrichelt: Automatischer Wiki-Link</span>
            <span className="tabular-nums">
              {visiblePages.length} Knoten · {edges.length} Verbindungen
            </span>
          </div>
        </div>

        <div className="space-y-6">
          {activePage && (
            <div className="aap-top-accent overflow-hidden rounded-2xl border border-white/10 bg-[#131110] p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#4AB91E]">
                {TYPE_LABELS[activePage.pageType]}
              </p>
              <h3 className="mt-1 font-display italic text-2xl font-semibold text-[#F2EDE8]">
                {activePage.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#F2EDE8]/68">
                {activePage.summary}
              </p>

              <div className="mt-4 border-t border-white/10 pt-4">
                <p className="mb-2 text-xs font-semibold text-[#F2EDE8]/60">
                  Verbindungen ({activeEdges.length})
                </p>
                <ul className="space-y-2 text-xs">
                  {activeEdges.map((e, i) => {
                    const otherSlug =
                      e.source === activePage.slug ? e.target : e.source;
                    const otherPage = pages.find((p) => p.slug === otherSlug);
                    if (!otherPage) return null;
                    return (
                      <li
                        key={`${otherSlug}-${i}`}
                        className="flex items-center justify-between gap-2 border-b border-white/10 pb-1.5"
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedSlug(otherSlug)}
                          className="text-left hover:text-[#5CD62E] cursor-pointer"
                        >
                          <span className="text-[#F2EDE8]/50">{e.label}: </span>
                          <span className="font-semibold text-[#F2EDE8]">
                            {otherPage.title}
                          </span>
                        </button>
                        {!readOnly && e.curated && e.id && (
                          <button
                            type="button"
                            onClick={() => onDeleteRelation(e.id!)}
                            aria-label="Beziehung entfernen"
                            className="text-[#F2EDE8]/45 hover:text-[#E62310] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => onNavigatePage(activePage.slug)}
                className="aap-gradient-bg mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold text-white cursor-pointer"
              >
                <span>Artikel öffnen</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {!readOnly && (
            <form
              onSubmit={handleCreateRelation}
              className="rounded-2xl border border-white/10 bg-[#131110] p-5 space-y-3"
            >
            <h4 className="font-display italic text-lg font-semibold text-[#F2EDE8]">
              Neue Beziehung verknüpfen
            </h4>
            <div>
              <label className="block text-xs font-medium text-[#F2EDE8]/65">Von</label>
              <select
                value={sourceSlug}
                onChange={(e) => setSourceSlug(e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/15 bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8]"
              >
                {pages.map((p) => (
                  <option key={p.slug} value={p.slug}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#F2EDE8]/65">
                Beziehungslabel
              </label>
              <input
                type="text"
                placeholder="z. B. Rivale von, erschaffen durch"
                value={relLabel}
                onChange={(e) => setRelLabel(e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/15 bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#F2EDE8]/65">Zu</label>
              <select
                value={targetSlug}
                onChange={(e) => setTargetSlug(e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/15 bg-[#0A0908] px-3 py-2 text-xs text-[#F2EDE8]"
              >
                {pages.map((p) => (
                  <option key={p.slug} value={p.slug}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              disabled={adding || !relLabel.trim() || sourceSlug === targetSlug}
              className="aap-gradient-bg inline-flex w-full items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Verbindung hinzufügen</span>
            </button>
          </form>
          )}
        </div>
      </div>
    </div>
  );
}
