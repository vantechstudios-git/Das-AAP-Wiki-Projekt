'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  LoreRelation,
  PageTypeDefinition,
  WikiCategory,
  WikiPage,
  WikiPageType,
} from '@/types/wiki';
import { DEFAULT_PAGE_TYPES, getPageTypeLabel } from '@/lib/site-config';
import { extractWikiLinksFromText, slugifyTitle } from '@/lib/inline-markup';
import { useWikiAuth } from '@/lib/auth-context';
import {
  ArrowRight,
  Check,
  Eye,
  Focus,
  Layers,
  Lock,
  Maximize2,
  Move,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Unlock,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

function createRelId(): string {
  return `rel-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
}

interface LoreGraphViewProps {
  pages: WikiPage[];
  categories?: WikiCategory[];
  pageTypes?: PageTypeDefinition[];
  relations: LoreRelation[];
  selectedCategoryFilter?: string;
  onChangeCategoryFilter?: (category: string) => void;
  onNavigatePage: (slug: string) => void;
  onAddRelation?: (relation: LoreRelation) => void;
  onUpdateRelation?: (relation: LoreRelation) => void;
  onDeleteRelation?: (id: string) => void;
}

type ClusterMode = 'connections' | 'category' | 'type';
type LabelMode = 'auto' | 'all' | 'focus';

const TYPE_COLORS: Record<string, string> = {
  character: '#E62310',
  location: '#4AB91E',
  work: '#9C5A24',
  system: '#C4170A',
  hub: '#F2EDE8',
};

const CLUSTER_PALETTE = [
  '#4AB91E',
  '#E62310',
  '#38BDF8',
  '#F59E0B',
  '#A855F7',
  '#10B981',
  '#F43F5E',
  '#EC4899',
  '#14B8A6',
  '#F97316',
];

const VIEWPORT_W = 1080;
const VIEWPORT_H = 660;

interface ClusterDefinition {
  id: string;
  label: string;
  color: string;
  pages: WikiPage[];
  cx: number;
  cy: number;
  radius: number;
}

type DragSession =
  | {
      kind: 'pan';
      startClientX: number;
      startClientY: number;
      originPanX: number;
      originPanY: number;
    }
  | {
      kind: 'cluster';
      clusterId: string;
      startClientX: number;
      startClientY: number;
      originDx: number;
      originDy: number;
    }
  | {
      kind: 'node';
      slug: string;
      startClientX: number;
      startClientY: number;
      originDx: number;
      originDy: number;
      moved: boolean;
    };

export function LoreGraphView({
  pages,
  categories,
  pageTypes,
  relations,
  selectedCategoryFilter,
  onChangeCategoryFilter,
  onNavigatePage,
  onAddRelation,
  onUpdateRelation,
  onDeleteRelation,
}: LoreGraphViewProps) {
  const { permissions } = useWikiAuth();
  const canEditRelations = permissions.canManageRelations && !!onAddRelation;

  const [filterType, setFilterType] = useState<'all' | WikiPageType>('all');
  const [internalCategoryFilter, setInternalCategoryFilter] = useState<string>('all');
  const filterCategory = selectedCategoryFilter ?? internalCategoryFilter;
  const setFilterCategory = useCallback(
    (next: string) => {
      if (onChangeCategoryFilter) {
        onChangeCategoryFilter(next);
      } else {
        setInternalCategoryFilter(next);
      }
    },
    [onChangeCategoryFilter]
  );

  const [clusterMode, setClusterMode] = useState<ClusterMode>('connections');
  const [labelMode, setLabelMode] = useState<LabelMode>('auto');
  const [searchQuery, setSearchQuery] = useState('');
  const [focusedClusterId, setFocusedClusterId] = useState<string | null>(null);
  const [selectedSlug, setSelectedSlug] = useState<string>(
    pages[0]?.slug || 'rodriguez-sanchez'
  );
  const [hoveredSlug, setHoveredSlug] = useState<string | null>(null);

  // Interactive transform & drag offsets
  const [cameraOverride, setCameraOverride] = useState<{
    key: string;
    zoom: number;
    pan: { x: number; y: number };
  } | null>(null);
  const [wheelZoomEnabled, setWheelZoomEnabled] = useState(true);
  const [clusterOffsets, setClusterOffsets] = useState<
    Record<string, { dx: number; dy: number }>
  >({});
  const [nodeOffsets, setNodeOffsets] = useState<
    Record<string, { dx: number; dy: number }>
  >({});
  const [isDraggingCanvas, setIsDraggingCanvas] = useState(false);

  const svgViewportRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragSession | null>(null);
  const zoomRef = useRef(1);
  const panRef = useRef({ x: 0, y: 0 });

  // Relation editing state
  const [newTargetSlug, setNewTargetSlug] = useState<string>(
    pages[1]?.slug || pages[0]?.slug || ''
  );
  const [targetFilterQuery, setTargetFilterQuery] = useState('');
  const [newRelLabel, setNewRelLabel] = useState('');
  const [editingRelId, setEditingRelId] = useState<string | null>(null);
  const [editingSourceSlug, setEditingSourceSlug] = useState('');
  const [editingTargetSlug, setEditingTargetSlug] = useState('');
  const [editingLabel, setEditingLabel] = useState('');

  const resolvedPageTypes = useMemo(
    () => (pageTypes && pageTypes.length > 0 ? pageTypes : DEFAULT_PAGE_TYPES),
    [pageTypes]
  );

  const pageTypeColorMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const pt of resolvedPageTypes) {
      map.set(pt.id, pt.color || TYPE_COLORS[pt.id] || '#5CD62E');
    }
    return map;
  }, [resolvedPageTypes]);

  const categoryColorMap = useMemo(() => {
    const map = new Map<string, string>();
    (categories || []).forEach((c, idx) => {
      map.set(
        c.name.trim().toLowerCase(),
        CLUSTER_PALETTE[idx % CLUSTER_PALETTE.length]
      );
    });
    return map;
  }, [categories]);

  const availableCategoryOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories || []) {
      const clean = c.name.trim();
      if (clean) map.set(clean.toLowerCase(), clean);
    }
    for (const p of pages) {
      for (const c of p.categories) {
        const clean = c.trim();
        if (clean && !map.has(clean.toLowerCase())) {
          map.set(clean.toLowerCase(), clean);
        }
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      a.localeCompare(b, 'de', { sensitivity: 'base' })
    );
  }, [categories, pages]);

  const visiblePages = useMemo(() => {
    const catNeedle = filterCategory.trim().toLowerCase();
    return pages.filter((p) => {
      if (filterType !== 'all' && p.pageType !== filterType) return false;
      if (catNeedle !== 'all') {
        const matchesCat = p.categories.some(
          (c) => c.trim().toLowerCase() === catNeedle
        );
        if (!matchesCat) return false;
      }
      return true;
    });
  }, [pages, filterType, filterCategory]);

  const pageBySlug = useMemo(
    () => new Map(pages.map((p) => [p.slug, p])),
    [pages]
  );

  // Fast O(V + E) edge extraction + deduplication across blocks
  const edges = useMemo(() => {
    const aliasToSlug = new Map<string, string>();
    for (const p of visiblePages) {
      aliasToSlug.set(p.slug, p.slug);
      const titleSlug = slugifyTitle(p.title);
      if (titleSlug && !aliasToSlug.has(titleSlug)) aliasToSlug.set(titleSlug, p.slug);
      const normSlug = slugifyTitle(p.slug);
      if (normSlug && !aliasToSlug.has(normSlug)) aliasToSlug.set(normSlug, p.slug);
    }
    const resolveSlug = (raw?: string) =>
      raw ? aliasToSlug.get(raw) || aliasToSlug.get(slugifyTitle(raw)) : undefined;

    const pairSeen = new Set<string>();
    const list: {
      id?: string;
      source: string;
      target: string;
      label: string;
      curated: boolean;
    }[] = [];

    const pairKey = (a: string, b: string) => (a < b ? `${a}::${b}` : `${b}::${a}`);

    for (const rel of relations) {
      const src = resolveSlug(rel.sourceSlug);
      const tgt = resolveSlug(rel.targetSlug);
      if (src && tgt && src !== tgt) {
        pairSeen.add(pairKey(src, tgt));
        list.push({
          id: rel.id,
          source: src,
          target: tgt,
          label: rel.label,
          curated: true,
        });
      }
    }

    for (const page of visiblePages) {
      const autoTargets = new Set<string>();
      for (const block of page.blocks) {
        if (block.type === 'paragraph' || block.type === 'quote' || block.type === 'callout') {
          extractWikiLinksFromText(block.text).forEach((t) => autoTargets.add(t));
        } else if (block.type === 'list') {
          block.items.forEach((item) =>
            extractWikiLinksFromText(item).forEach((t) => autoTargets.add(t))
          );
        } else if (block.type === 'infobox') {
          block.fields.forEach((f) =>
            extractWikiLinksFromText(f.value).forEach((t) => autoTargets.add(t))
          );
        } else if (block.type === 'tabs') {
          block.tabs.forEach((tb) =>
            extractWikiLinksFromText(tb.body).forEach((t) => autoTargets.add(t))
          );
        } else if (block.type === 'timeline') {
          block.entries.forEach((en) => {
            if (en.linkSlug) autoTargets.add(en.linkSlug);
            extractWikiLinksFromText(en.detail).forEach((t) => autoTargets.add(t));
          });
        } else if (block.type === 'table') {
          block.headers.forEach((h) =>
            extractWikiLinksFromText(h).forEach((t) => autoTargets.add(t))
          );
          block.rows.forEach((row) =>
            row.forEach((cell) =>
              extractWikiLinksFromText(cell).forEach((t) => autoTargets.add(t))
            )
          );
        } else if (block.type === 'lore_graph') {
          block.nodes.forEach((n) => {
            if (n.linkSlug) autoTargets.add(n.linkSlug);
          });
        }
      }

      for (const rawTarget of autoTargets) {
        const target = resolveSlug(rawTarget);
        if (!target || target === page.slug) continue;
        const key = pairKey(page.slug, target);
        if (pairSeen.has(key)) continue;
        pairSeen.add(key);
        list.push({
          source: page.slug,
          target,
          label: 'verlinkt mit',
          curated: false,
        });
      }
    }

    return list;
  }, [visiblePages, relations]);

  // Degree map for sorting hubs to cluster centers
  const degrees = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of visiblePages) map.set(p.slug, 0);
    for (const e of edges) {
      map.set(e.source, (map.get(e.source) || 0) + 1);
      map.set(e.target, (map.get(e.target) || 0) + 1);
    }
    return map;
  }, [visiblePages, edges]);

  // Build clusters of connected entries + organic force-directed layout (no single-center bullseye)
  const { clusters, baseNodePositions, worldBounds } = useMemo(() => {
    const groups = new Map<string, { id: string; label: string; color: string; pages: WikiPage[]; isIsolatedPool?: boolean }>();

    // Weighted undirected adjacency map for community clustering & local spring forces
    const weightedAdj = new Map<string, Map<string, number>>();
    for (const p of visiblePages) weightedAdj.set(p.slug, new Map());
    for (const e of edges) {
      const w = e.curated ? 2.0 : 1.0;
      const mA = weightedAdj.get(e.source);
      const mB = weightedAdj.get(e.target);
      if (mA) mA.set(e.target, (mA.get(e.target) || 0) + w);
      if (mB) mB.set(e.source, (mB.get(e.source) || 0) + w);
    }

    if (clusterMode === 'type') {
      for (const p of visiblePages) {
        const pt = resolvedPageTypes.find((t) => t.id === p.pageType);
        const id = `type:${p.pageType}`;
        const existing = groups.get(id);
        if (existing) {
          existing.pages.push(p);
        } else {
          groups.set(id, {
            id,
            label: pt?.pluralLabel || pt?.label || p.pageType,
            color: pt?.color || TYPE_COLORS[p.pageType] || '#5CD62E',
            pages: [p],
          });
        }
      }
    } else if (clusterMode === 'category') {
      let fallbackColorIdx = 0;
      for (const p of visiblePages) {
        const primaryCat = p.categories[0]?.trim() || 'Ohne Kategorie';
        const id = `cat:${primaryCat.toLowerCase()}`;
        const existing = groups.get(id);
        if (existing) {
          existing.pages.push(p);
        } else {
          const matchedColor =
            primaryCat === 'Ohne Kategorie'
              ? '#9CA3AF'
              : categoryColorMap.get(primaryCat.toLowerCase()) ||
                CLUSTER_PALETTE[fallbackColorIdx++ % CLUSTER_PALETTE.length];
          groups.set(id, {
            id,
            label: primaryCat,
            color: matchedColor,
            pages: [p],
          });
        }
      }
    } else {
      // 'connections' mode (default):
      // Group connected entries into communities of tightly linked people/nodes
      // so large connected graphs split into natural clusters instead of 1 giant wheel.
      const visited = new Set<string>();
      const isolated: WikiPage[] = [];
      let clusterIdx = 0;

      const sortedSeeds = [...visiblePages].sort((a, b) => {
        const degDiff = (degrees.get(b.slug) || 0) - (degrees.get(a.slug) || 0);
        if (degDiff !== 0) return degDiff;
        return a.slug.localeCompare(b.slug);
      });

      for (const seed of sortedSeeds) {
        if (visited.has(seed.slug)) continue;
        const queue = [seed.slug];
        const compPages: WikiPage[] = [];
        visited.add(seed.slug);

        while (queue.length > 0) {
          const cur = queue.shift()!;
          const pg = pageBySlug.get(cur);
          if (pg) compPages.push(pg);
          const nbs = weightedAdj.get(cur);
          if (nbs) {
            for (const nb of nbs.keys()) {
              if (!visited.has(nb)) {
                visited.add(nb);
                queue.push(nb);
              }
            }
          }
        }

        if (compPages.length === 1 && (weightedAdj.get(compPages[0].slug)?.size || 0) === 0) {
          isolated.push(compPages[0]);
          continue;
        }

        // Small/medium connected component stays one clean cluster
        if (compPages.length <= 14) {
          compPages.sort(
            (a, b) =>
              (degrees.get(b.slug) || 0) - (degrees.get(a.slug) || 0) ||
              a.title.localeCompare(b.title, 'de', { sensitivity: 'base' })
          );
          const topHub = compPages[0];
          const secondHub = compPages[1];
          const label =
            compPages.length >= 4 && secondHub
              ? `${topHub.title.slice(0, 13)} & ${secondHub.title.slice(0, 12)}`
              : topHub.title;
          groups.set(`comm:${topHub.slug}`, {
            id: `comm:${topHub.slug}`,
            label,
            color: CLUSTER_PALETTE[clusterIdx++ % CLUSTER_PALETTE.length],
            pages: compPages,
          });
          continue;
        }

        // Large connected component (> 14 nodes):
        // Deterministic size-regularized weighted label propagation to find tight sub-clusters
        const compOrder = [...compPages].sort(
          (a, b) =>
            (degrees.get(b.slug) || 0) - (degrees.get(a.slug) || 0) ||
            a.slug.localeCompare(b.slug)
        );
        const labelOf = new Map<string, string>();
        for (const p of compOrder) labelOf.set(p.slug, p.slug);

        for (let iter = 0; iter < 18; iter += 1) {
          const commSizes = new Map<string, number>();
          for (const lbl of labelOf.values()) {
            commSizes.set(lbl, (commSizes.get(lbl) || 0) + 1);
          }

          let changed = false;
          for (const p of compOrder) {
            const nbs = weightedAdj.get(p.slug);
            if (!nbs || nbs.size === 0) continue;

            const scores = new Map<string, number>();
            for (const [nbSlug, w] of nbs.entries()) {
              const nbLbl = labelOf.get(nbSlug);
              if (!nbLbl) continue;
              scores.set(nbLbl, (scores.get(nbLbl) || 0) + w);
            }

            let bestLbl = labelOf.get(p.slug)!;
            let bestScore = -1;
            const entries = Array.from(scores.entries()).sort((a, b) =>
              a[0].localeCompare(b[0])
            );
            for (const [candLbl, rawScore] of entries) {
              const sz = commSizes.get(candLbl) || 1;
              // Penalty keeps communities compact (~5-18 nodes) so no mega-blob absorbs all nodes
              const penalized = rawScore / (1 + 0.085 * sz);
              if (penalized > bestScore + 1e-6) {
                bestScore = penalized;
                bestLbl = candLbl;
              }
            }

            if (bestLbl !== labelOf.get(p.slug)) {
              labelOf.set(p.slug, bestLbl);
              changed = true;
            }
          }
          if (!changed) break;
        }

        // Collect communities and merge tiny fragments (<= 2 nodes) into strongest connected neighbor community
        const subMap = new Map<string, WikiPage[]>();
        for (const p of compOrder) {
          const lbl = labelOf.get(p.slug) || p.slug;
          const arr = subMap.get(lbl);
          if (arr) arr.push(p);
          else subMap.set(lbl, [p]);
        }

        for (const [lbl, members] of Array.from(subMap.entries())) {
          if (members.length > 2) continue;
          const neighborCommWeight = new Map<string, number>();
          for (const m of members) {
            for (const [nbSlug, w] of (weightedAdj.get(m.slug) || new Map()).entries()) {
              const nbLbl = labelOf.get(nbSlug);
              if (nbLbl && nbLbl !== lbl && (subMap.get(nbLbl)?.length || 0) > 2) {
                neighborCommWeight.set(
                  nbLbl,
                  (neighborCommWeight.get(nbLbl) || 0) + w
                );
              }
            }
          }
          if (neighborCommWeight.size > 0) {
            const targetLbl = Array.from(neighborCommWeight.entries()).sort(
              (a, b) => b[1] - a[1] || a[0].localeCompare(b[0])
            )[0][0];
            const targetList = subMap.get(targetLbl);
            if (targetList) {
              for (const m of members) {
                targetList.push(m);
                labelOf.set(m.slug, targetLbl);
              }
              subMap.delete(lbl);
            }
          }
        }

        for (const [, members] of subMap.entries()) {
          members.sort(
            (a, b) =>
              (degrees.get(b.slug) || 0) - (degrees.get(a.slug) || 0) ||
              a.title.localeCompare(b.title, 'de', { sensitivity: 'base' })
          );
          const topHub = members[0];
          const secondHub = members[1];
          const label =
            members.length >= 4 && secondHub
              ? `${topHub.title.slice(0, 13)} & ${secondHub.title.slice(0, 12)}`
              : topHub.title;
          groups.set(`comm:${topHub.slug}`, {
            id: `comm:${topHub.slug}`,
            label,
            color: CLUSTER_PALETTE[clusterIdx++ % CLUSTER_PALETTE.length],
            pages: members,
          });
        }
      }

      if (isolated.length > 0) {
        groups.set('comm:__isolated', {
          id: 'comm:__isolated',
          label: 'Ohne Verbindungen',
          color: '#9CA3AF',
          pages: isolated,
          isIsolatedPool: true,
        });
      }
    }

    // Sort clusters: largest connected clusters first, "Ohne Kategorie" / "Ohne Verbindungen" last
    const orderedGroups = Array.from(groups.values()).sort((a, b) => {
      const aLast = Boolean(a.isIsolatedPool) || a.label === 'Ohne Kategorie';
      const bLast = Boolean(b.isIsolatedPool) || b.label === 'Ohne Kategorie';
      if (aLast !== bLast) return aLast ? 1 : -1;
      if (b.pages.length !== a.pages.length) return b.pages.length - a.pages.length;
      return a.label.localeCompare(b.label, 'de', { sensitivity: 'base' });
    });

    // Compute organic force-directed positions inside each cluster (no single central bullseye)
    interface LocalClusterLayout {
      id: string;
      label: string;
      color: string;
      pages: WikiPage[];
      radius: number;
      localPos: Map<string, { x: number; y: number }>;
    }

    const localLayouts: LocalClusterLayout[] = orderedGroups.map((grp) => {
      const sortedPages = [...grp.pages].sort((a, b) => {
        const dDiff = (degrees.get(b.slug) || 0) - (degrees.get(a.slug) || 0);
        if (dDiff !== 0) return dDiff;
        return a.title.localeCompare(b.title, 'de', { sensitivity: 'base' });
      });

      const localPos = new Map<string, { x: number; y: number }>();
      const n = sortedPages.length;
      if (n === 1) {
        localPos.set(sortedPages[0].slug, { x: 0, y: 0 });
        return {
          ...grp,
          pages: sortedPages,
          radius: 86,
          localPos,
        };
      }

      if (n === 2) {
        localPos.set(sortedPages[0].slug, { x: -46, y: -10 });
        localPos.set(sortedPages[1].slug, { x: 46, y: 10 });
        return {
          ...grp,
          pages: sortedPages,
          radius: 112,
          localPos,
        };
      }

      // Isolated nodes pool: clean grid inside hull instead of orbiting a single point
      if (grp.isIsolatedPool) {
        const colsGrid = Math.ceil(Math.sqrt(n * 1.2));
        const rowsGrid = Math.ceil(n / colsGrid);
        const stepX = 68;
        const stepY = 58;
        let maxR = 90;
        sortedPages.forEach((p, idx) => {
          const col = idx % colsGrid;
          const row = Math.floor(idx / colsGrid);
          const x = (col - (colsGrid - 1) / 2) * stepX + (row % 2 === 1 ? 14 : -14);
          const y = (row - (rowsGrid - 1) / 2) * stepY;
          localPos.set(p.slug, { x: Math.round(x), y: Math.round(y) });
          maxR = Math.max(maxR, Math.hypot(x, y));
        });
        return {
          ...grp,
          pages: sortedPages,
          radius: Math.max(120, Math.round(maxR + 54)),
          localPos,
        };
      }

      // Deterministic Fruchterman-Reingold spring layout for organic sub-grouping
      const memberSet = new Set(sortedPages.map((p) => p.slug));
      const internalEdges: { i: number; j: number; w: number }[] = [];
      const indexBySlug = new Map(sortedPages.map((p, idx) => [p.slug, idx]));

      for (let i = 0; i < n; i += 1) {
        const nbs = weightedAdj.get(sortedPages[i].slug);
        if (!nbs) continue;
        for (const [nbSlug, w] of nbs.entries()) {
          if (!memberSet.has(nbSlug)) continue;
          const j = indexBySlug.get(nbSlug);
          if (j !== undefined && j > i) {
            internalEdges.push({ i, j, w });
          }
        }
      }

      // Golden-angle initial spread (offset from origin so no node is locked to 0,0)
      const px = new Float64Array(n);
      const py = new Float64Array(n);
      const goldenAngle = Math.PI * (3 - Math.sqrt(5));
      for (let i = 0; i < n; i += 1) {
        const r = 34 * Math.sqrt(i + 1.2);
        const theta = i * goldenAngle;
        px[i] = Math.cos(theta) * r;
        py[i] = Math.sin(theta) * r;
      }

      const k = 64;
      const iters = n > 60 ? 55 : 80;
      const dxArr = new Float64Array(n);
      const dyArr = new Float64Array(n);

      for (let iter = 0; iter < iters; iter += 1) {
        dxArr.fill(0);
        dyArr.fill(0);
        const temp = Math.max(4, 34 * (1 - iter / iters));

        // Pairwise repulsion
        for (let i = 0; i < n; i += 1) {
          for (let j = i + 1; j < n; j += 1) {
            let vx = px[i] - px[j];
            let vy = py[i] - py[j];
            let dist = Math.hypot(vx, vy);
            if (dist < 0.01) {
              vx = 0.7;
              vy = 0.5;
              dist = Math.hypot(vx, vy);
            }
            const rep = (k * k) / dist;
            const fx = (vx / dist) * rep;
            const fy = (vy / dist) * rep;
            dxArr[i] += fx;
            dyArr[i] += fy;
            dxArr[j] -= fx;
            dyArr[j] -= fy;
          }
        }

        // Spring attraction along connected pairs
        for (const ed of internalEdges) {
          const vx = px[ed.i] - px[ed.j];
          const vy = py[ed.i] - py[ed.j];
          const dist = Math.max(0.01, Math.hypot(vx, vy));
          const att = ((dist * dist) / k) * Math.min(1.8, 0.75 + 0.35 * ed.w);
          const fx = (vx / dist) * att;
          const fy = (vy / dist) * att;
          dxArr[ed.i] -= fx;
          dyArr[ed.i] -= fy;
          dxArr[ed.j] += fx;
          dyArr[ed.j] += fy;
        }

        // Mild gravity keeps disconnected nodes in the same category/type cluster together
        for (let i = 0; i < n; i += 1) {
          dxArr[i] -= px[i] * 0.045;
          dyArr[i] -= py[i] * 0.045;

          const disp = Math.hypot(dxArr[i], dyArr[i]);
          if (disp > 0.001) {
            const step = Math.min(disp, temp);
            px[i] += (dxArr[i] / disp) * step;
            py[i] += (dyArr[i] / disp) * step;
          }
        }
      }

      // Normalize centroid so hull frames the cluster evenly
      let minLx = Infinity;
      let maxLx = -Infinity;
      let minLy = Infinity;
      let maxLy = -Infinity;
      for (let i = 0; i < n; i += 1) {
        if (px[i] < minLx) minLx = px[i];
        if (px[i] > maxLx) maxLx = px[i];
        if (py[i] < minLy) minLy = py[i];
        if (py[i] > maxLy) maxLy = py[i];
      }
      const shiftX = (minLx + maxLx) / 2;
      const shiftY = (minLy + maxLy) / 2;

      let maxDist = 0;
      for (let i = 0; i < n; i += 1) {
        const x = Math.round(px[i] - shiftX);
        const y = Math.round(py[i] - shiftY);
        localPos.set(sortedPages[i].slug, { x, y });
        maxDist = Math.max(maxDist, Math.hypot(x, y));
      }

      return {
        ...grp,
        pages: sortedPages,
        radius: Math.max(115, Math.round(maxDist + 56)),
        localPos,
      };
    });

    // Pack clusters into balanced rows with generous inter-cluster spacing
    const cols =
      localLayouts.length <= 1
        ? 1
        : localLayouts.length <= 4
        ? 2
        : localLayouts.length <= 9
        ? 3
        : 4;
    const gap = 90;

    const rows: LocalClusterLayout[][] = [];
    for (let i = 0; i < localLayouts.length; i += cols) {
      rows.push(localLayouts.slice(i, i + cols));
    }

    const clusterList: ClusterDefinition[] = [];
    const nodePos = new Map<string, { x: number; y: number; clusterId: string }>();

    let currentY = 80;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (const row of rows) {
      const rowMaxRadius = row.reduce((m, c) => Math.max(m, c.radius), 100);
      const cy = currentY + rowMaxRadius;
      let currentX = 80;

      for (const c of row) {
        const cx = currentX + c.radius;
        clusterList.push({
          id: c.id,
          label: c.label,
          color: c.color,
          pages: c.pages,
          cx,
          cy,
          radius: c.radius,
        });

        for (const p of c.pages) {
          const lp = c.localPos.get(p.slug) || { x: 0, y: 0 };
          nodePos.set(p.slug, {
            x: cx + lp.x,
            y: cy + lp.y,
            clusterId: c.id,
          });
        }

        minX = Math.min(minX, cx - c.radius);
        maxX = Math.max(maxX, cx + c.radius);
        minY = Math.min(minY, cy - c.radius);
        maxY = Math.max(maxY, cy + c.radius);

        currentX += c.radius * 2 + gap;
      }
      currentY += rowMaxRadius * 2 + gap + 34;
    }

    if (clusterList.length === 0) {
      minX = 0;
      maxX = VIEWPORT_W;
      minY = 0;
      maxY = VIEWPORT_H;
    }

    return {
      clusters: clusterList,
      baseNodePositions: nodePos,
      worldBounds: { minX, maxX, minY, maxY },
    };
  }, [
    visiblePages,
    edges,
    degrees,
    clusterMode,
    resolvedPageTypes,
    categoryColorMap,
    pageBySlug,
  ]);

  // Resolved cluster centers including user drag offsets
  const resolvedClusters = useMemo(
    () =>
      clusters.map((c) => {
        const off = clusterOffsets[c.id] || { dx: 0, dy: 0 };
        return {
          ...c,
          cx: c.cx + off.dx,
          cy: c.cy + off.dy,
        };
      }),
    [clusters, clusterOffsets]
  );

  // Resolved node positions = base position + cluster offset + individual node offset
  const nodePositions = useMemo(() => {
    const map = new Map<string, { x: number; y: number; clusterId: string }>();
    for (const [slug, base] of baseNodePositions.entries()) {
      const cOff = clusterOffsets[base.clusterId] || { dx: 0, dy: 0 };
      const nOff = nodeOffsets[slug] || { dx: 0, dy: 0 };
      map.set(slug, {
        x: base.x + cOff.dx + nOff.dx,
        y: base.y + cOff.dy + nOff.dy,
        clusterId: base.clusterId,
      });
    }
    return map;
  }, [baseNodePositions, clusterOffsets, nodeOffsets]);

  const cameraKey = `${clusterMode}:${filterType}:${filterCategory}:${visiblePages.length}`;

  const defaultCamera = useMemo(() => {
    const contentW = Math.max(200, worldBounds.maxX - worldBounds.minX + 60);
    const contentH = Math.max(200, worldBounds.maxY - worldBounds.minY + 80);
    const nextZoom = Math.max(
      0.2,
      Math.min(1.25, Math.min(VIEWPORT_W / contentW, VIEWPORT_H / contentH) * 0.9)
    );
    const centerX = (worldBounds.minX + worldBounds.maxX) / 2;
    const centerY = (worldBounds.minY + worldBounds.maxY) / 2;
    return {
      zoom: nextZoom,
      pan: {
        x: VIEWPORT_W / 2 - centerX * nextZoom,
        y: VIEWPORT_H / 2 - centerY * nextZoom,
      },
    };
  }, [worldBounds]);

  const activeCamera =
    cameraOverride && cameraOverride.key === cameraKey ? cameraOverride : defaultCamera;
  const zoom = activeCamera.zoom;
  const pan = activeCamera.pan;

  useEffect(() => {
    zoomRef.current = zoom;
    panRef.current = pan;
  }, [zoom, pan]);

  const setCamera = useCallback(
    (nextZoom: number, nextPan: { x: number; y: number }) => {
      setCameraOverride({
        key: cameraKey,
        zoom: nextZoom,
        pan: nextPan,
      });
    },
    [cameraKey]
  );

  // Fit all clusters cleanly into viewport
  const fitAllToView = useCallback(() => {
    if (resolvedClusters.length === 0) {
      setCamera(1, { x: 0, y: 0 });
      return;
    }
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const c of resolvedClusters) {
      minX = Math.min(minX, c.cx - c.radius - 20);
      maxX = Math.max(maxX, c.cx + c.radius + 20);
      minY = Math.min(minY, c.cy - c.radius - 36);
      maxY = Math.max(maxY, c.cy + c.radius + 20);
    }
    const contentW = Math.max(200, maxX - minX);
    const contentH = Math.max(200, maxY - minY);
    const nextZoom = Math.max(
      0.18,
      Math.min(1.35, Math.min(VIEWPORT_W / contentW, VIEWPORT_H / contentH) * 0.92)
    );
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;
    setCamera(nextZoom, {
      x: VIEWPORT_W / 2 - centerX * nextZoom,
      y: VIEWPORT_H / 2 - centerY * nextZoom,
    });
  }, [resolvedClusters, setCamera]);

  // Native wheel zoom listener with { passive: false } for Mausrad-Lock
  useEffect(() => {
    const el = svgViewportRef.current;
    if (!el || !wheelZoomEnabled) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();

      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const svgX = ((e.clientX - rect.left) / rect.width) * VIEWPORT_W;
      const svgY = ((e.clientY - rect.top) / rect.height) * VIEWPORT_H;

      const curZoom = zoomRef.current;
      const curPan = panRef.current;
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      const nextZoom = Math.max(0.16, Math.min(3.2, curZoom * factor));

      const worldX = (svgX - curPan.x) / curZoom;
      const worldY = (svgY - curPan.y) / curZoom;

      setCamera(nextZoom, {
        x: svgX - worldX * nextZoom,
        y: svgY - worldY * nextZoom,
      });
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [wheelZoomEnabled, setCamera]);

  // Convert screen client deltas to SVG world coordinates
  const clientDeltaToWorld = useCallback((dxClient: number, dyClient: number) => {
    const el = svgViewportRef.current;
    if (!el) return { dx: dxClient, dy: dyClient };
    const rect = el.getBoundingClientRect();
    const scaleX = rect.width > 0 ? VIEWPORT_W / rect.width : 1;
    const scaleY = rect.height > 0 ? VIEWPORT_H / rect.height : 1;
    return {
      dx: (dxClient * scaleX) / zoomRef.current,
      dy: (dyClient * scaleY) / zoomRef.current,
    };
  }, []);

  const handleViewportPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag) return;

    const dxClient = e.clientX - drag.startClientX;
    const dyClient = e.clientY - drag.startClientY;

    if (drag.kind === 'pan') {
      const el = svgViewportRef.current;
      const rect = el?.getBoundingClientRect();
      const scaleX = rect && rect.width > 0 ? VIEWPORT_W / rect.width : 1;
      const scaleY = rect && rect.height > 0 ? VIEWPORT_H / rect.height : 1;
      setCamera(zoomRef.current, {
        x: drag.originPanX + dxClient * scaleX,
        y: drag.originPanY + dyClient * scaleY,
      });
      return;
    }

    if (drag.kind === 'cluster') {
      const { dx, dy } = clientDeltaToWorld(dxClient, dyClient);
      setClusterOffsets((prev) => ({
        ...prev,
        [drag.clusterId]: {
          dx: drag.originDx + dx,
          dy: drag.originDy + dy,
        },
      }));
      return;
    }

    if (drag.kind === 'node') {
      if (!drag.moved && Math.hypot(dxClient, dyClient) < 4) {
        return;
      }
      drag.moved = true;
      const { dx, dy } = clientDeltaToWorld(dxClient, dyClient);
      setNodeOffsets((prev) => ({
        ...prev,
        [drag.slug]: {
          dx: drag.originDx + dx,
          dy: drag.originDy + dy,
        },
      }));
    }
  };

  const handleViewportPointerUp = () => {
    const drag = dragRef.current;
    if (drag && drag.kind === 'node' && !drag.moved) {
      setSelectedSlug(drag.slug);
    }
    dragRef.current = null;
    setIsDraggingCanvas(false);
  };

  const focusNodeInViewport = useCallback(
    (slug: string) => {
      setSelectedSlug(slug);
      const pos = nodePositions.get(slug);
      if (!pos) return;
      const targetZoom = Math.max(zoomRef.current, 1.05);
      setCamera(targetZoom, {
        x: VIEWPORT_W / 2 - pos.x * targetZoom,
        y: VIEWPORT_H / 2 - pos.y * targetZoom,
      });
    },
    [nodePositions, setCamera]
  );

  const focusClusterInViewport = useCallback(
    (clusterId: string) => {
      const c = resolvedClusters.find((cl) => cl.id === clusterId);
      if (!c) return;
      const targetZoom = Math.max(
        0.35,
        Math.min(1.4, Math.min(VIEWPORT_W / (c.radius * 2.4), VIEWPORT_H / (c.radius * 2.4)))
      );
      setCamera(targetZoom, {
        x: VIEWPORT_W / 2 - c.cx * targetZoom,
        y: VIEWPORT_H / 2 - c.cy * targetZoom,
      });
    },
    [resolvedClusters, setCamera]
  );

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [] as WikiPage[];
    return visiblePages
      .filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.slug.toLowerCase().includes(q) ||
          p.categories.some((c) => c.toLowerCase().includes(q))
      )
      .slice(0, 12);
  }, [visiblePages, searchQuery]);

  const searchMatchSlugs = useMemo(
    () => new Set(searchMatches.map((p) => p.slug)),
    [searchMatches]
  );

  const activePage = pageBySlug.get(selectedSlug) || visiblePages[0];
  const focusSlug = hoveredSlug || activePage?.slug || null;

  const activeEdges = useMemo(
    () =>
      activePage
        ? edges.filter(
            (e) => e.source === activePage.slug || e.target === activePage.slug
          )
        : [],
    [edges, activePage]
  );

  const neighborSlugs = useMemo(() => {
    const set = new Set<string>();
    if (!focusSlug) return set;
    for (const e of edges) {
      if (e.source === focusSlug) set.add(e.target);
      else if (e.target === focusSlug) set.add(e.source);
    }
    return set;
  }, [edges, focusSlug]);

  const focusedClusterSlugs = useMemo(() => {
    if (!focusedClusterId) return null;
    const c = resolvedClusters.find((cl) => cl.id === focusedClusterId);
    return c ? new Set(c.pages.map((p) => p.slug)) : null;
  }, [focusedClusterId, resolvedClusters]);

  const shouldShowNodeLabel = useCallback(
    (slug: string) => {
      if (labelMode === 'all') return true;
      if (slug === activePage?.slug || slug === hoveredSlug || neighborSlugs.has(slug)) {
        return true;
      }
      if (searchMatchSlugs.has(slug)) return true;
      if (labelMode === 'focus') return false;
      // 'auto': show all labels when <= 45 nodes or zoomed in nicely
      if (visiblePages.length <= 45) return true;
      return zoom >= 1.1;
    },
    [
      labelMode,
      activePage?.slug,
      hoveredSlug,
      neighborSlugs,
      searchMatchSlugs,
      visiblePages.length,
      zoom,
    ]
  );

  const filteredTargetOptions = useMemo(() => {
    const q = targetFilterQuery.trim().toLowerCase();
    return pages
      .filter((p) => p.slug !== activePage?.slug)
      .filter((p) => !q || p.title.toLowerCase().includes(q))
      .sort((a, b) => a.title.localeCompare(b.title, 'de', { sensitivity: 'base' }));
  }, [pages, activePage?.slug, targetFilterQuery]);

  const effectiveTargetSlug = filteredTargetOptions.some((p) => p.slug === newTargetSlug)
    ? newTargetSlug
    : filteredTargetOptions[0]?.slug || '';

  const beginEditEdge = (edge: (typeof edges)[number]) => {
    if (!canEditRelations) return;
    if (edge.curated && edge.id) {
      setEditingRelId(edge.id);
      setEditingSourceSlug(edge.source);
      setEditingTargetSlug(edge.target);
      setEditingLabel(edge.label);
    } else if (onAddRelation) {
      const promoted: LoreRelation = {
        id: createRelId(),
        sourceSlug: edge.source,
        targetSlug: edge.target,
        label: edge.label,
      };
      onAddRelation(promoted);
      setEditingRelId(promoted.id);
      setEditingSourceSlug(promoted.sourceSlug);
      setEditingTargetSlug(promoted.targetSlug);
      setEditingLabel(promoted.label);
    }
  };

  const commitEditEdge = () => {
    if (!editingRelId || !onUpdateRelation || !editingLabel.trim()) return;
    onUpdateRelation({
      id: editingRelId,
      sourceSlug: editingSourceSlug,
      targetSlug: editingTargetSlug,
      label: editingLabel.trim(),
    });
    setEditingRelId(null);
  };

  const nodeRadiusScale = visiblePages.length > 120 ? 0.8 : visiblePages.length > 50 ? 0.9 : 1;

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-black/80 pb-5">
        <div>
          <p className="grad-text inline-block text-xs font-semibold tracking-[0.2em] uppercase">
            Verknüpfungen &amp; Cluster-Netzwerk ·{' '}
            <span className="tabular-nums">{visiblePages.length} Einträge</span>
          </p>
          <h1 className="mt-1 font-display text-4xl font-semibold text-[#F2EDE8]">
            Lore Overview Graph
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Cluster Mode */}
          <div className="aap-shadow-inset flex items-center gap-1 rounded-xl bg-[#131110] p-1 text-xs">
            <span className="inline-flex items-center gap-1 px-2 text-[10px] font-semibold uppercase tracking-wider text-[#F2EDE8]/55">
              <Layers className="h-3 w-3 text-[#5CD62E]" />
              Cluster:
            </span>
            {(
              [
                ['connections', 'Verbundene'],
                ['category', 'Kategorien'],
                ['type', 'Typen'],
              ] as const
            ).map(([modeKey, lbl]) => (
              <button
                key={modeKey}
                type="button"
                onClick={() => {
                  setClusterMode(modeKey);
                  setFocusedClusterId(null);
                }}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap cursor-pointer ${
                  clusterMode === modeKey
                    ? 'aap-gradient-bg text-white'
                    : 'text-[#F2EDE8]/65 hover:text-[#F2EDE8]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          {/* Type Filter */}
          <div className="aap-shadow-inset flex flex-wrap items-center gap-1 rounded-xl bg-[#131110] p-1">
            {[
              ['all', 'Alle'] as const,
              ...resolvedPageTypes.map((pt) => [pt.id, pt.pluralLabel || pt.label] as const),
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setFilterType(key);
                  setFocusedClusterId(null);
                }}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  filterType === key
                    ? 'aap-gradient-bg text-white'
                    : 'text-[#F2EDE8]/65 hover:text-[#F2EDE8]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Category Filter */}
          {availableCategoryOptions.length > 0 && (
            <div className="flex items-center gap-1">
              <select
                aria-label="Kategorie für Graph filtern"
                value={filterCategory}
                onChange={(e) => {
                  setFilterCategory(e.target.value);
                  setFocusedClusterId(null);
                }}
                className="aap-shadow-inset rounded-xl bg-[#131110] px-3 py-1.5 text-xs font-medium text-[#F2EDE8] focus:outline-none cursor-pointer"
              >
                <option value="all">Alle Kategorien</option>
                {availableCategoryOptions.map((catName) => (
                  <option key={catName} value={catName}>
                    Kategorie: {catName}
                  </option>
                ))}
              </select>
              {filterCategory !== 'all' && (
                <button
                  type="button"
                  onClick={() => {
                    setFilterCategory('all');
                    setFocusedClusterId(null);
                  }}
                  title="Kategoriefilter zurücksetzen"
                  className="aap-shadow-control rounded-lg bg-[#0A0908] p-1.5 text-[#F0715E] hover:text-white cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Main Split: Interactive Clustered Graph + Inspector */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_360px]">
        <div className="aap-shadow-panel flex flex-col gap-3 rounded-2xl bg-[#131110] p-4">
          {/* Graph Controls Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-black/80 pb-3">
            {/* Search Entry */}
            <div className="relative min-w-[200px] flex-1 max-w-xs">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#F2EDE8]/45" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && searchMatches.length > 0) {
                    focusNodeInViewport(searchMatches[0].slug);
                  }
                }}
                placeholder="Knoten suchen & zentrieren..."
                className="aap-shadow-inset w-full rounded-full bg-[#0A0908] py-1.5 pr-3 pl-8 text-xs text-[#F2EDE8] placeholder:text-[#F2EDE8]/40 focus:outline-none"
              />
            </div>

            {/* Label Visibility & Zoom Controls */}
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="aap-shadow-inset flex items-center gap-0.5 rounded-lg bg-[#0A0908] p-0.5 text-[11px]">
                {(
                  [
                    ['auto', 'Auto-Labels'],
                    ['all', 'Alle'],
                    ['focus', 'Nur Fokus'],
                  ] as const
                ).map(([lKey, lbl]) => (
                  <button
                    key={lKey}
                    type="button"
                    onClick={() => setLabelMode(lKey)}
                    className={`rounded-md px-2 py-1 font-medium cursor-pointer ${
                      labelMode === lKey
                        ? 'bg-[#4AB91E]/25 text-[#5CD62E]'
                        : 'text-[#F2EDE8]/60 hover:text-[#F2EDE8]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setWheelZoomEnabled((v) => !v)}
                title={
                  wheelZoomEnabled
                    ? 'Mausrad-Lock aktiv: Scrollen zoomt den Graph (Klicken zum Deaktivieren)'
                    : 'Mausrad-Zoom aktivieren (sperrt Seitenscroll über dem Graph)'
                }
                className={`aap-shadow-control inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer ${
                  wheelZoomEnabled
                    ? 'border-[#4AB91E]/60 bg-[#4AB91E]/18 text-[#5CD62E]'
                    : 'bg-[#0A0908] text-[#F2EDE8]/70 hover:text-white'
                }`}
              >
                {wheelZoomEnabled ? (
                  <Lock className="h-3 w-3" />
                ) : (
                  <Unlock className="h-3 w-3" />
                )}
                <span>{wheelZoomEnabled ? 'Mausrad-Lock' : 'Mausrad'}</span>
              </button>

              <div className="aap-shadow-inset flex items-center gap-1 rounded-lg bg-[#0A0908] px-1.5 py-1 text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    const nextZoom = Math.max(0.16, Number((zoom * 0.85).toFixed(2)));
                    const cx = (VIEWPORT_W / 2 - pan.x) / zoom;
                    const cy = (VIEWPORT_H / 2 - pan.y) / zoom;
                    setCamera(nextZoom, {
                      x: VIEWPORT_W / 2 - cx * nextZoom,
                      y: VIEWPORT_H / 2 - cy * nextZoom,
                    });
                  }}
                  title="Herauszoomen"
                  className="rounded p-0.5 text-[#F2EDE8]/75 hover:bg-white/10 cursor-pointer"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <span className="w-11 text-center font-mono text-[11px] text-[#5CD62E] tabular-nums">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const nextZoom = Math.min(3.2, Number((zoom * 1.18).toFixed(2)));
                    const cx = (VIEWPORT_W / 2 - pan.x) / zoom;
                    const cy = (VIEWPORT_H / 2 - pan.y) / zoom;
                    setCamera(nextZoom, {
                      x: VIEWPORT_W / 2 - cx * nextZoom,
                      y: VIEWPORT_H / 2 - cy * nextZoom,
                    });
                  }}
                  title="Hineinzoomen"
                  className="rounded p-0.5 text-[#F2EDE8]/75 hover:bg-white/10 cursor-pointer"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={fitAllToView}
                title="Alle Cluster einpassen"
                className="aap-shadow-control inline-flex items-center gap-1 rounded-lg bg-[#0A0908] px-2.5 py-1.5 text-[11px] text-[#F2EDE8]/85 hover:border-[#4AB91E] cursor-pointer"
              >
                <Maximize2 className="h-3 w-3 text-[#5CD62E]" />
                <span>Einpassen</span>
              </button>

              {(Object.keys(clusterOffsets).length > 0 ||
                Object.keys(nodeOffsets).length > 0 ||
                focusedClusterId) && (
                <button
                  type="button"
                  onClick={() => {
                    setClusterOffsets({});
                    setNodeOffsets({});
                    setFocusedClusterId(null);
                  }}
                  title="Cluster- und Knotenpositionen zurücksetzen"
                  className="aap-shadow-control inline-flex items-center gap-1 rounded-lg bg-[#0A0908] px-2.5 py-1.5 text-[11px] text-[#F0715E] hover:border-[#C4170A] cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          {/* Search quick hits */}
          {searchMatches.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#4AB91E]/30 bg-[#0A0908]/80 px-3 py-2 text-[11px]">
              <span className="font-semibold text-[#5CD62E]">Treffer:</span>
              {searchMatches.map((m) => (
                <button
                  key={m.slug}
                  type="button"
                  onClick={() => focusNodeInViewport(m.slug)}
                  className={`rounded-md px-2 py-0.5 transition-colors cursor-pointer ${
                    activePage?.slug === m.slug
                      ? 'aap-gradient-bg text-white font-semibold'
                      : 'bg-[#131110] text-[#F2EDE8]/85 hover:text-[#5CD62E]'
                  }`}
                >
                  {m.title}
                </button>
              ))}
            </div>
          )}

          {/* Cluster Strip (Quick Jump / Isolate) */}
          {resolvedClusters.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              <button
                type="button"
                onClick={() => {
                  setFocusedClusterId(null);
                  fitAllToView();
                }}
                className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                  !focusedClusterId
                    ? 'aap-gradient-bg text-white'
                    : 'bg-[#0A0908] text-[#F2EDE8]/70 hover:text-white'
                }`}
              >
                Alle Cluster ({resolvedClusters.length})
              </button>
              {resolvedClusters.map((c) => {
                const isFocused = focusedClusterId === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      if (isFocused) {
                        setFocusedClusterId(null);
                        fitAllToView();
                      } else {
                        setFocusedClusterId(c.id);
                        focusClusterInViewport(c.id);
                      }
                    }}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] transition-colors cursor-pointer ${
                      isFocused
                        ? 'border-white/50 bg-white/10 font-semibold text-white'
                        : 'border-black/80 bg-[#0A0908] text-[#F2EDE8]/75 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: c.color }}
                    />
                    <span className="max-w-[140px] truncate">{c.label}</span>
                    <span className="font-mono text-[10px] opacity-60 tabular-nums">
                      ({c.pages.length})
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* SVG Interactive World Viewport */}
          <div
            ref={svgViewportRef}
            className="aap-shadow-inset relative h-[520px] sm:h-[620px] w-full overflow-hidden rounded-xl bg-[#090807]"
          >
            <svg
              viewBox={`0 0 ${VIEWPORT_W} ${VIEWPORT_H}`}
              preserveAspectRatio="xMidYMid meet"
              onPointerDown={(e) => {
                dragRef.current = {
                  kind: 'pan',
                  startClientX: e.clientX,
                  startClientY: e.clientY,
                  originPanX: pan.x,
                  originPanY: pan.y,
                };
                setIsDraggingCanvas(true);
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={handleViewportPointerMove}
              onPointerUp={(e) => {
                handleViewportPointerUp();
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                }
              }}
              onPointerCancel={handleViewportPointerUp}
              className={`h-full w-full select-none touch-none ${
                isDraggingCanvas ? 'cursor-grabbing' : 'cursor-grab'
              }`}
              role="img"
              aria-label="Skalierbarer Beziehungsgraph mit beweglichen Clustern"
            >
              <defs>
                <pattern
                  id="aap-dark-grid-world"
                  width="60"
                  height="60"
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d="M 60 0 L 0 0 0 60"
                    fill="none"
                    stroke="rgba(255,255,255,0.045)"
                    strokeWidth="0.9"
                  />
                </pattern>
              </defs>

              <rect width={VIEWPORT_W} height={VIEWPORT_H} fill="#090807" />

              <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
                {/* World grid backdrop */}
                <rect
                  x={-4000}
                  y={-4000}
                  width={10000}
                  height={10000}
                  fill="url(#aap-dark-grid-world)"
                />

                {/* 1. Movable Cluster Hulls & Grab Headers */}
                {resolvedClusters.map((c) => {
                  const isDimmedCluster =
                    Boolean(focusedClusterId) && focusedClusterId !== c.id;
                  const cOff = clusterOffsets[c.id] || { dx: 0, dy: 0 };
                  const headerScale =
                    zoom > 1
                      ? 1 / zoom
                      : Math.min(1.85, 1 / Math.pow(Math.max(0.18, zoom), 0.55));
                  const clusterHeaderText = `${
                    c.label.length > 18 ? `${c.label.slice(0, 17)}…` : c.label
                  } (${c.pages.length})`;
                  const headerW = Math.max(120, Math.min(204, clusterHeaderText.length * 6.8 + 30));

                  const startClusterDrag = (e: React.PointerEvent<SVGGElement>) => {
                    e.stopPropagation();
                    dragRef.current = {
                      kind: 'cluster',
                      clusterId: c.id,
                      startClientX: e.clientX,
                      startClientY: e.clientY,
                      originDx: cOff.dx,
                      originDy: cOff.dy,
                    };
                    setIsDraggingCanvas(true);
                  };

                  return (
                    <g
                      key={c.id}
                      opacity={isDimmedCluster ? 0.22 : 1}
                    >
                      {/* Cluster Hull Circle (draggable background) */}
                      <circle
                        cx={c.cx}
                        cy={c.cy}
                        r={c.radius}
                        fill={c.color}
                        fillOpacity={0.05}
                        stroke={c.color}
                        strokeOpacity={0.34}
                        strokeWidth={1.6 / Math.sqrt(zoom)}
                        strokeDasharray="8 6"
                        onPointerDown={startClusterDrag}
                        className="cursor-move"
                      />

                      {/* Cluster Header Pill (clearly grabbable handle) */}
                      <g
                        transform={`translate(${c.cx}, ${c.cy - c.radius - 14 * headerScale}) scale(${headerScale})`}
                        onPointerDown={startClusterDrag}
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          if (focusedClusterId === c.id) {
                            setFocusedClusterId(null);
                            fitAllToView();
                          } else {
                            setFocusedClusterId(c.id);
                            focusClusterInViewport(c.id);
                          }
                        }}
                        className="cursor-grab active:cursor-grabbing"
                      >
                        <rect
                          x={-headerW / 2}
                          y={-12}
                          width={headerW}
                          height={24}
                          rx={12}
                          fill="#131110"
                          stroke={c.color}
                          strokeOpacity={0.7}
                          strokeWidth={1.2}
                        />
                        <circle cx={-headerW / 2 + 12} cy={0} r={3.8} fill={c.color} />
                        <text
                          textAnchor="middle"
                          x={5}
                          y={3.2}
                          fontSize="10.5"
                          fontWeight="700"
                          fill="#F2EDE8"
                        >
                          {clusterHeaderText}
                        </text>
                      </g>
                    </g>
                  );
                })}

                {/* 2. Edges */}
                {edges.map((edge, idx) => {
                  const a = nodePositions.get(edge.source);
                  const b = nodePositions.get(edge.target);
                  if (!a || !b) return null;

                  const isHighlighted =
                    Boolean(focusSlug) &&
                    (edge.source === focusSlug || edge.target === focusSlug);

                  if (
                    focusedClusterSlugs &&
                    !isHighlighted &&
                    !focusedClusterSlugs.has(edge.source) &&
                    !focusedClusterSlugs.has(edge.target)
                  ) {
                    return null;
                  }

                  const baseOpacity =
                    edges.length > 220 ? 0.06 : edges.length > 100 ? 0.1 : 0.16;
                  const midX = (a.x + b.x) / 2;
                  const midY = (a.y + b.y) / 2;

                  return (
                    <g
                      key={`${edge.source}-${edge.target}-${idx}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (canEditRelations) beginEditEdge(edge);
                      }}
                      className={canEditRelations ? 'cursor-pointer' : undefined}
                    >
                      {isHighlighted && (
                        <line
                          x1={a.x}
                          y1={a.y}
                          x2={b.x}
                          y2={b.y}
                          stroke="transparent"
                          strokeWidth={14}
                        />
                      )}
                      <line
                        x1={a.x}
                        y1={a.y}
                        x2={b.x}
                        y2={b.y}
                        stroke={
                          isHighlighted
                            ? edge.curated
                              ? '#E62310'
                              : '#5CD62E'
                            : `rgba(242, 237, 232, ${baseOpacity})`
                        }
                        strokeWidth={isHighlighted ? 2.4 : 1.05}
                        strokeDasharray={edge.curated ? undefined : '5 5'}
                      />
                      {isHighlighted && (
                        <g
                          transform={`translate(${midX}, ${midY}) scale(${
                            zoom > 1
                              ? 1 / zoom
                              : Math.min(1.65, 1 / Math.pow(Math.max(0.2, zoom), 0.48))
                          })`}
                        >
                          <rect
                            x={-54}
                            y={-8}
                            width={108}
                            height={16}
                            rx={5}
                            fill="#0A0908"
                            stroke={
                              edge.id === editingRelId
                                ? '#4AB91E'
                                : 'rgba(255,255,255,0.18)'
                            }
                            strokeWidth={0.8}
                          />
                          <text
                            textAnchor="middle"
                            y={2.8}
                            fontSize="8"
                            fill="#F2EDE8"
                            fontWeight="600"
                          >
                            {edge.label.slice(0, 22)}
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}

                {/* 3. Nodes (compact pins & labels that shrink further on zoom-in) */}
                {visiblePages.map((page) => {
                  const pt = nodePositions.get(page.slug);
                  if (!pt) return null;

                  const isSelected = activePage?.slug === page.slug;
                  const isHovered = hoveredSlug === page.slug;
                  const isNeighbor = neighborSlugs.has(page.slug);
                  const isSearchHit = searchMatchSlugs.has(page.slug);
                  const isDimmedByCluster =
                    focusedClusterSlugs !== null &&
                    !focusedClusterSlugs.has(page.slug) &&
                    !isSelected &&
                    !isNeighbor;

                  const color =
                    pageTypeColorMap.get(page.pageType) ||
                    TYPE_COLORS[page.pageType] ||
                    '#5CD62E';
                  const deg = degrees.get(page.slug) || 0;
                  const baseR =
                    (isSelected ? 11.5 : deg >= 5 ? 9 : 7.2) * nodeRadiusScale;
                  const nodeScale =
                    zoom > 1
                      ? 1 / zoom
                      : Math.min(1.85, 1 / Math.pow(Math.max(0.18, zoom), 0.52));
                  const showLabel = shouldShowNodeLabel(page.slug);
                  const nOff = nodeOffsets[page.slug] || { dx: 0, dy: 0 };

                  const labelText =
                    page.title.length > 18
                      ? `${page.title.slice(0, 17)}…`
                      : page.title;
                  const labelW = Math.max(42, Math.min(108, labelText.length * 5.1 + 12));

                  return (
                    <g
                      key={page.slug}
                      transform={`translate(${pt.x}, ${pt.y}) scale(${nodeScale})`}
                      opacity={isDimmedByCluster ? 0.2 : 1}
                      onPointerEnter={() => setHoveredSlug(page.slug)}
                      onPointerLeave={() =>
                        setHoveredSlug((cur) => (cur === page.slug ? null : cur))
                      }
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        dragRef.current = {
                          kind: 'node',
                          slug: page.slug,
                          startClientX: e.clientX,
                          startClientY: e.clientY,
                          originDx: nOff.dx,
                          originDy: nOff.dy,
                          moved: false,
                        };
                      }}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        onNavigatePage(page.slug);
                      }}
                      className="cursor-pointer"
                    >
                      {(isSelected || isSearchHit) && (
                        <circle
                          r={baseR + 4}
                          fill="none"
                          stroke={isSearchHit ? '#F59E0B' : color}
                          strokeOpacity={0.65}
                          strokeWidth={1.6}
                        />
                      )}
                      <circle
                        r={baseR}
                        fill={isSelected ? color : '#0A0908'}
                        stroke={isSearchHit ? '#F59E0B' : color}
                        strokeWidth={
                          isSelected ? 2.2 : isHovered || isNeighbor ? 1.8 : 1.2
                        }
                      />
                      <text
                        textAnchor="middle"
                        y={2.3}
                        fontSize={6.2 * nodeRadiusScale}
                        fontWeight="700"
                        fill={isSelected ? '#FFFFFF' : color}
                      >
                        {page.title.slice(0, 2).toUpperCase()}
                      </text>

                      {showLabel && (
                        <g transform={`translate(0, ${baseR + 9.5})`}>
                          <rect
                            x={-labelW / 2}
                            y={-7}
                            width={labelW}
                            height={14}
                            rx={4}
                            fill="#0A0908"
                            fillOpacity={0.94}
                            stroke={
                              isSelected
                                ? color
                                : isSearchHit
                                ? '#F59E0B'
                                : 'rgba(255,255,255,0.14)'
                            }
                            strokeWidth={isSelected ? 1.1 : 0.7}
                          />
                          <text
                            textAnchor="middle"
                            y={2.6}
                            fontSize="7.6"
                            fontWeight="600"
                            fill="#F2EDE8"
                          >
                            {labelText}
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}
              </g>
            </svg>

            {/* Overlay Controls Hint */}
            <div className="pointer-events-none absolute bottom-2.5 left-3 right-3 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#F2EDE8]/65">
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#0A0908]/88 px-2.5 py-1 backdrop-blur-sm">
                <Move className="h-3 w-3 text-[#5CD62E]" />
                <span>
                  Cluster-Kopf/Kreis ziehen = Cluster verschieben · Fläche ziehen = Kamera · Knoten ziehen = verschieben · Doppelklick = Artikel öffnen
                </span>
              </span>
              <span className="rounded-lg bg-[#0A0908]/88 px-2.5 py-1 tabular-nums backdrop-blur-sm">
                {resolvedClusters.length} Cluster · {visiblePages.length} Knoten · {edges.length} Linien
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#F2EDE8]/55">
            <span>
              Rot: Kuratierte Linie · Grün gestrichelt: Wiki-Link (Linie anklicken zum Bearbeiten)
            </span>
            <span className="inline-flex items-center gap-2">
              <Eye className="h-3.5 w-3.5 text-[#5CD62E]" />
              <span>
                {visiblePages.length > 45 && labelMode === 'auto'
                  ? 'Ab 45+ Einträgen: Labels erscheinen bei Zoom, Suche oder Auswahl'
                  : `${visiblePages.length} Einträge geladen`}
              </span>
            </span>
          </div>
        </div>

        {/* Right Panel: Selected Node & Relation Management */}
        <div className="space-y-6">
          {activePage && (
            <div className="aap-top-accent aap-shadow-panel overflow-hidden rounded-2xl bg-[#131110] p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#4AB91E]">
                    {getPageTypeLabel(activePage.pageType, resolvedPageTypes)}
                  </p>
                  <h3 className="mt-1 font-display text-2xl font-semibold text-[#F2EDE8]">
                    {activePage.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => focusNodeInViewport(activePage.slug)}
                  title="Knoten im Graph zentrieren"
                  className="aap-shadow-control rounded-lg bg-[#0A0908] p-2 text-[#5CD62E] hover:border-[#4AB91E] cursor-pointer"
                >
                  <Focus className="h-3.5 w-3.5" />
                </button>
              </div>

              {activePage.categories.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {activePage.categories.map((cat) => (
                    <span
                      key={cat}
                      className="rounded-md bg-[#0A0908] px-2 py-0.5 text-[10px] font-medium text-[#34D399]"
                    >
                      {cat}
                    </span>
                  ))}
                </div>
              )}

              <p className="mt-2.5 line-clamp-4 text-sm leading-relaxed text-[#F2EDE8]/68">
                {activePage.summary}
              </p>

              <div className="mt-4 border-t border-black/80 pt-4">
                <p className="mb-2 text-xs font-semibold text-[#F2EDE8]/60">
                  Verbindungslinien ({activeEdges.length})
                </p>
                <ul className="max-h-64 space-y-2 overflow-y-auto pr-1 text-xs">
                  {activeEdges.map((e, i) => {
                    const otherSlug =
                      e.source === activePage.slug ? e.target : e.source;
                    const otherPage = pageBySlug.get(otherSlug);
                    if (!otherPage) return null;
                    const isEditingThis = e.id && e.id === editingRelId;

                    if (isEditingThis) {
                      return (
                        <li
                          key={e.id}
                          className="aap-shadow-inset space-y-2 rounded-lg bg-[#0A0908] p-2.5"
                        >
                          <div className="grid grid-cols-2 gap-1.5">
                            <select
                              value={editingSourceSlug}
                              onChange={(ev) => setEditingSourceSlug(ev.target.value)}
                              className="aap-shadow-inset rounded bg-[#131110] px-2 py-1 text-[11px] text-[#F2EDE8]"
                            >
                              {pages.map((p) => (
                                <option key={p.slug} value={p.slug}>
                                  {p.title}
                                </option>
                              ))}
                            </select>
                            <select
                              value={editingTargetSlug}
                              onChange={(ev) => setEditingTargetSlug(ev.target.value)}
                              className="aap-shadow-inset rounded bg-[#131110] px-2 py-1 text-[11px] text-[#F2EDE8]"
                            >
                              {pages.map((p) => (
                                <option key={p.slug} value={p.slug}>
                                  {p.title}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={editingLabel}
                              onChange={(ev) => setEditingLabel(ev.target.value)}
                              className="aap-shadow-inset min-w-0 flex-1 rounded bg-[#131110] px-2 py-1 text-[11px] text-[#F2EDE8]"
                            />
                            <button
                              type="button"
                              onClick={commitEditEdge}
                              className="aap-gradient-bg rounded p-1.5 text-white cursor-pointer"
                              title="Speichern"
                            >
                              <Check className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingRelId(null)}
                              className="rounded bg-[#131110] p-1.5 text-[#F2EDE8]/70 cursor-pointer"
                              title="Abbrechen"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        </li>
                      );
                    }

                    return (
                      <li
                        key={`${otherSlug}-${i}`}
                        className="flex items-center justify-between gap-2 border-b border-black/80 pb-1.5"
                      >
                        <button
                          type="button"
                          onClick={() => focusNodeInViewport(otherSlug)}
                          className="min-w-0 flex-1 text-left hover:text-[#5CD62E] cursor-pointer"
                        >
                          <span className="text-[#F2EDE8]/50">{e.label}: </span>
                          <span className="font-semibold text-[#F2EDE8]">
                            {otherPage.title}
                          </span>
                        </button>
                        {canEditRelations && (
                          <div className="flex shrink-0 items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => beginEditEdge(e)}
                              title={
                                e.curated
                                  ? 'Verbindungslinie bearbeiten'
                                  : 'Als kuratierte Linie bearbeiten'
                              }
                              className="p-1 text-[#5CD62E] hover:text-white cursor-pointer"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            {e.curated && e.id && onDeleteRelation && (
                              <button
                                type="button"
                                onClick={() => onDeleteRelation(e.id!)}
                                title="Linie entfernen"
                                className="p-1 text-[#F0715E] hover:text-white cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
                  {activeEdges.length === 0 && (
                    <li className="py-1 text-[#F2EDE8]/45">
                      Noch keine direkten Verbindungen eingetragen.
                    </li>
                  )}
                </ul>
              </div>

              {canEditRelations && onAddRelation && (
                <form
                  onSubmit={(ev) => {
                    ev.preventDefault();
                    if (!effectiveTargetSlug || !newRelLabel.trim()) return;
                    if (effectiveTargetSlug === activePage.slug) return;
                    onAddRelation({
                      id: createRelId(),
                      sourceSlug: activePage.slug,
                      targetSlug: effectiveTargetSlug,
                      label: newRelLabel.trim(),
                    });
                    setNewRelLabel('');
                  }}
                  className="mt-4 space-y-2 border-t border-black/80 pt-4"
                >
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5CD62E]">
                    Neue Relation verknüpfen
                  </p>
                  {pages.length > 20 && (
                    <input
                      type="search"
                      value={targetFilterQuery}
                      onChange={(e) => setTargetFilterQuery(e.target.value)}
                      placeholder="Ziel-Artikel filtern..."
                      className="aap-shadow-inset w-full rounded-lg bg-[#0A0908] px-2.5 py-1 text-[11px] text-[#F2EDE8]"
                    />
                  )}
                  <select
                    value={effectiveTargetSlug}
                    onChange={(e) => setNewTargetSlug(e.target.value)}
                    className="aap-shadow-inset w-full rounded-lg bg-[#0A0908] px-2.5 py-1.5 text-xs text-[#F2EDE8]"
                  >
                    {filteredTargetOptions.map((p) => (
                      <option key={p.slug} value={p.slug}>
                        Ziel: {p.title}
                      </option>
                    ))}
                  </select>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={newRelLabel}
                      onChange={(e) => setNewRelLabel(e.target.value)}
                      placeholder="z. B. verbündet mit"
                      className="aap-shadow-inset min-w-0 flex-1 rounded-lg bg-[#0A0908] px-2.5 py-1.5 text-xs text-[#F2EDE8]"
                    />
                    <button
                      type="submit"
                      disabled={!effectiveTargetSlug || !newRelLabel.trim()}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#4AB91E]/50 bg-[#4AB91E]/20 px-3 py-1.5 text-xs font-semibold text-[#5CD62E] disabled:opacity-40 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </form>
              )}

              <button
                type="button"
                onClick={() => onNavigatePage(activePage.slug)}
                className="aap-gradient-bg aap-shadow-control mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold text-white cursor-pointer"
              >
                <span>Artikel im Wiki öffnen</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
