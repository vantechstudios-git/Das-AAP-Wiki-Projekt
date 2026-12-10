'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { WikiCategory, WikiPage } from '@/types/wiki';
import {
  Bold,
  FolderOpen,
  Italic,
  Link as LinkIcon,
  ListOrdered,
  Palette,
  Plus,
  Search,
} from 'lucide-react';

export interface ActiveSelectionField {
  element: HTMLInputElement | HTMLTextAreaElement;
  getValue: () => string;
  setValue: (nextVal: string) => void;
}

interface SelectionFormattingPopoverProps {
  activeFieldRef: React.MutableRefObject<ActiveSelectionField | null>;
  allPages: WikiPage[];
  categories?: WikiCategory[];
  onApplyTransform: (transform: (selected: string) => string) => void;
  enabled: boolean;
}

const POPOVER_COLOR_SWATCHES = [
  { name: 'Smaragdgrün', hex: '#4AB91E' },
  { name: 'Blutrot', hex: '#C4170A' },
  { name: 'Korallenrot', hex: '#F0715E' },
  { name: 'Gold', hex: '#F59E0B' },
  { name: 'Himmelblau', hex: '#38BDF8' },
  { name: 'Violett', hex: '#A855F7' },
  { name: 'Rosa', hex: '#EC4899' },
  { name: 'Weiß', hex: '#FFFFFF' },
];

interface PopoverCoords {
  x: number;
  y: number;
  placeBelow: boolean;
}

function measureSelectionCoords(
  el: HTMLInputElement | HTMLTextAreaElement,
  start: number,
  end: number
): PopoverCoords | null {
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;

  const computed = window.getComputedStyle(el);
  const mirror = document.createElement('div');
  mirror.style.position = 'fixed';
  mirror.style.visibility = 'hidden';
  mirror.style.pointerEvents = 'none';
  mirror.style.top = `${rect.top}px`;
  mirror.style.left = `${rect.left}px`;
  mirror.style.width = `${rect.width}px`;
  mirror.style.height = `${rect.height}px`;
  mirror.style.boxSizing = 'border-box';
  mirror.style.overflow = 'hidden';

  const copyProps = [
    'fontFamily',
    'fontSize',
    'fontWeight',
    'fontStyle',
    'fontVariant',
    'lineHeight',
    'letterSpacing',
    'wordSpacing',
    'textTransform',
    'textIndent',
    'paddingTop',
    'paddingRight',
    'paddingBottom',
    'paddingLeft',
    'borderTopWidth',
    'borderRightWidth',
    'borderBottomWidth',
    'borderLeftWidth',
    'borderStyle',
    'textAlign',
    'tabSize',
  ] as const;

  for (const prop of copyProps) {
    mirror.style[prop] = computed[prop];
  }

  if (el.tagName === 'TEXTAREA') {
    mirror.style.whiteSpace = 'pre-wrap';
    mirror.style.wordWrap = 'break-word';
    mirror.style.overflowWrap = 'break-word';
  } else {
    mirror.style.whiteSpace = 'pre';
  }

  const val = el.value;
  const before = document.createTextNode(val.slice(0, start));
  const selectedSpan = document.createElement('span');
  selectedSpan.textContent = val.slice(start, end) || '\u200b';
  const after = document.createTextNode(val.slice(end));

  mirror.appendChild(before);
  mirror.appendChild(selectedSpan);
  mirror.appendChild(after);
  document.body.appendChild(mirror);

  try {
    mirror.scrollTop = el.scrollTop;
    mirror.scrollLeft = el.scrollLeft;

    const spanRect = selectedSpan.getBoundingClientRect();
    const clampedLeft = Math.max(rect.left, Math.min(rect.right, spanRect.left));
    const clampedRight = Math.max(clampedLeft, Math.min(rect.right, spanRect.right));
    const centerX = (clampedLeft + clampedRight) / 2;

    const minX = 168;
    const maxX = Math.max(minX, window.innerWidth - 168);
    const x = Math.max(minX, Math.min(maxX, centerX));

    const clampedTop = Math.max(rect.top, Math.min(rect.bottom, spanRect.top));
    const clampedBottom = Math.max(clampedTop, Math.min(rect.bottom, spanRect.bottom));

    // Flip below if too close to sticky editor bar / viewport top
    const placeBelow = clampedTop < 128;
    const y = placeBelow ? clampedBottom + 10 : clampedTop - 10;

    if (y < 10 || y > window.innerHeight - 10) {
      return null;
    }

    return { x, y, placeBelow };
  } finally {
    document.body.removeChild(mirror);
  }
}

export function SelectionFormattingPopover({
  activeFieldRef,
  allPages,
  categories,
  onApplyTransform,
  enabled,
}: SelectionFormattingPopoverProps) {
  const popoverRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<PopoverCoords | null>(null);
  const [subPanel, setSubPanel] = useState<'none' | 'color' | 'link'>('none');
  const [linkMode, setLinkMode] = useState<'pages' | 'categories'>('pages');
  const [customColor, setCustomColor] = useState('#4AB91E');
  const [linkQuery, setLinkQuery] = useState('');
  const rafRef = useRef<number | null>(null);

  const availableCategories = useMemo(() => {
    const map = new Map<string, string>();
    (categories || []).forEach((c) => {
      if (c.name.trim()) map.set(c.name.trim().toLowerCase(), c.name.trim());
    });
    allPages.forEach((p) => {
      p.categories.forEach((cat) => {
        const clean = cat.trim();
        if (clean && !map.has(clean.toLowerCase())) {
          map.set(clean.toLowerCase(), clean);
        }
      });
    });
    return Array.from(map.values()).sort((a, b) =>
      a.localeCompare(b, 'de', { sensitivity: 'base' })
    );
  }, [categories, allPages]);

  const filteredPages = useMemo(() => {
    const q = linkQuery.trim().toLowerCase();
    const sorted = [...allPages].sort((a, b) =>
      a.title.localeCompare(b.title, 'de', { sensitivity: 'base' })
    );
    if (!q) return sorted.slice(0, 18);
    return sorted
      .filter(
        (p) =>
          p.title.toLowerCase().includes(q) || p.slug.toLowerCase().includes(q)
      )
      .slice(0, 18);
  }, [allPages, linkQuery]);

  const filteredCategories = useMemo(() => {
    const q = linkQuery.trim().toLowerCase();
    if (!q) return availableCategories.slice(0, 18);
    return availableCategories
      .filter((c) => c.toLowerCase().includes(q))
      .slice(0, 18);
  }, [availableCategories, linkQuery]);

  const recompute = useCallback(() => {
    if (!enabled) {
      setCoords(null);
      setSubPanel('none');
      return;
    }

    const active = activeFieldRef.current;
    if (!active || !document.contains(active.element)) {
      setCoords(null);
      setSubPanel('none');
      return;
    }

    const el = active.element;
    const activeDom = document.activeElement;
    const insidePopover = Boolean(
      activeDom && popoverRef.current?.contains(activeDom)
    );

    if (activeDom !== el && !insidePopover) {
      setCoords(null);
      setSubPanel('none');
      return;
    }

    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    if (end <= start || !el.value.slice(start, end).trim()) {
      setCoords(null);
      setSubPanel('none');
      return;
    }

    const measured = measureSelectionCoords(el, start, end);
    setCoords(measured);
  }, [activeFieldRef, enabled]);

  const scheduleRecompute = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
    }
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      recompute();
    });
  }, [recompute]);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const handleBlur = (e: FocusEvent) => {
      const nextTarget = e.relatedTarget as Node | null;
      if (nextTarget && popoverRef.current?.contains(nextTarget)) {
        return;
      }
      setTimeout(() => {
        recompute();
      }, 25);
    };

    document.addEventListener('selectionchange', scheduleRecompute);
    document.addEventListener('mouseup', scheduleRecompute);
    document.addEventListener('keyup', scheduleRecompute);
    document.addEventListener('focusout', handleBlur);
    window.addEventListener('scroll', scheduleRecompute, {
      passive: true,
      capture: true,
    });
    window.addEventListener('resize', scheduleRecompute);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
      document.removeEventListener('selectionchange', scheduleRecompute);
      document.removeEventListener('mouseup', scheduleRecompute);
      document.removeEventListener('keyup', scheduleRecompute);
      document.removeEventListener('focusout', handleBlur);
      window.removeEventListener('scroll', scheduleRecompute, true);
      window.removeEventListener('resize', scheduleRecompute);
    };
  }, [enabled, recompute, scheduleRecompute]);

  if (!enabled || !coords) return null;

  return (
    <div
      ref={popoverRef}
      style={{
        left: `${coords.x}px`,
        top: `${coords.y}px`,
      }}
      className={`fixed z-50 -translate-x-1/2 ${
        coords.placeBelow ? '' : '-translate-y-full'
      }`}
    >
      <div className="aap-top-accent aap-shadow-panel relative flex flex-wrap items-center gap-1 rounded-xl border border-[#4AB91E]/45 bg-[#131110]/98 px-2 py-1.5 backdrop-blur-md">
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            onApplyTransform((sel) => `**${sel}**`);
            setSubPanel('none');
          }}
          title="Fett (**Text**)"
          className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#0A0908] text-[#F2EDE8] hover:bg-[#4AB91E]/25 hover:text-[#5CD62E] cursor-pointer"
        >
          <Bold className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            onApplyTransform((sel) => `*${sel}*`);
            setSubPanel('none');
          }}
          title="Kursiv (*Text*)"
          className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#0A0908] text-[#F2EDE8] hover:bg-[#4AB91E]/25 hover:text-[#5CD62E] cursor-pointer"
        >
          <Italic className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setSubPanel((cur) => (cur === 'color' ? 'none' : 'color'))}
          title="Textfarbe"
          className={`inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-medium cursor-pointer ${
            subPanel === 'color'
              ? 'aap-gradient-bg text-white'
              : 'bg-[#0A0908] text-[#F2EDE8] hover:bg-[#4AB91E]/25'
          }`}
        >
          <Palette className="h-3.5 w-3.5" />
          <span
            className="h-2.5 w-2.5 rounded-full border border-white/40"
            style={{ backgroundColor: customColor }}
          />
        </button>

        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            onApplyTransform((sel) => `## ${sel}`);
            setSubPanel('none');
          }}
          title="Zwischenüberschrift (##)"
          className="inline-flex h-7 items-center justify-center rounded-lg bg-[#0A0908] px-2 text-[11px] font-bold text-[#F2EDE8] hover:bg-[#4AB91E]/25 hover:text-[#5CD62E] cursor-pointer"
        >
          ##
        </button>

        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            onApplyTransform((sel) =>
              sel
                .split('\n')
                .map((line) => (line.startsWith('- ') ? line : `- ${line}`))
                .join('\n')
            );
            setSubPanel('none');
          }}
          title="Aufzählung (- Punkt)"
          className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#0A0908] text-[#F2EDE8] hover:bg-[#4AB91E]/25 hover:text-[#5CD62E] cursor-pointer"
        >
          <ListOrdered className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            setLinkQuery('');
            setSubPanel((cur) => (cur === 'link' ? 'none' : 'link'));
          }}
          title="Als Wiki-Link verknüpfen"
          className={`inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold cursor-pointer ${
            subPanel === 'link'
              ? 'aap-gradient-bg text-white'
              : 'bg-[#0A0908] text-[#5CD62E] hover:bg-[#4AB91E]/25'
          }`}
        >
          <LinkIcon className="h-3 w-3" />
          <span>Link</span>
        </button>
      </div>

      {/* Color Swatch Sub-Popover */}
      {subPanel === 'color' && (
        <div
          onMouseDown={(e) => e.preventDefault()}
          className="aap-top-accent aap-shadow-panel mt-1.5 w-60 rounded-xl bg-[#131110] p-3 space-y-2.5"
        >
          <div className="grid grid-cols-4 gap-1.5">
            {POPOVER_COLOR_SWATCHES.map((sw) => (
              <button
                key={sw.hex}
                type="button"
                title={sw.name}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setCustomColor(sw.hex);
                  onApplyTransform((sel) => `{{farbe:${sw.hex}|${sel}}}`);
                  setSubPanel('none');
                }}
                style={{ backgroundColor: sw.hex }}
                className="h-6 rounded border border-black/80 transition-transform hover:scale-105 cursor-pointer"
              />
            ))}
          </div>
          <div className="flex items-center gap-2 border-t border-black/80 pt-2">
            <input
              type="color"
              value={customColor}
              onChange={(e) => setCustomColor(e.target.value)}
              className="h-7 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
            />
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onApplyTransform((sel) => `{{farbe:${customColor}|${sel}}}`);
                setSubPanel('none');
              }}
              className="aap-gradient-bg flex-1 rounded-lg py-1 text-[11px] font-semibold text-white cursor-pointer"
            >
              Farbe anwenden
            </button>
          </div>
        </div>
      )}

      {/* Wiki-Link & Kategorie-Link Sub-Popover */}
      {subPanel === 'link' && (
        <div className="aap-top-accent aap-shadow-panel mt-1.5 w-68 rounded-xl bg-[#131110] p-2 space-y-2">
          <div className="aap-shadow-inset grid grid-cols-2 gap-1 rounded-lg bg-[#0A0908] p-0.5 text-[10px] font-semibold">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setLinkMode('pages')}
              className={`rounded-md py-1 transition-colors cursor-pointer ${
                linkMode === 'pages'
                  ? 'aap-gradient-bg text-white'
                  : 'text-[#F2EDE8]/65 hover:text-[#F2EDE8]'
              }`}
            >
              Seiten ({allPages.length})
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setLinkMode('categories')}
              className={`inline-flex items-center justify-center gap-1 rounded-md py-1 transition-colors cursor-pointer ${
                linkMode === 'categories'
                  ? 'aap-gradient-bg text-white'
                  : 'text-[#34D399]/85 hover:text-[#F2EDE8]'
              }`}
            >
              <FolderOpen className="h-3 w-3" />
              <span>Kategorien ({availableCategories.length})</span>
            </button>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-[#F2EDE8]/45" />
            <input
              type="text"
              value={linkQuery}
              onChange={(e) => setLinkQuery(e.target.value)}
              placeholder={
                linkMode === 'pages' ? 'Zielseite suchen...' : 'Kategorie suchen...'
              }
              className="aap-shadow-inset w-full rounded-lg bg-[#0A0908] py-1.5 pl-7 pr-2.5 text-[11px] text-[#F2EDE8] focus:outline-none"
            />
          </div>

          {linkMode === 'pages' ? (
            <div className="max-h-48 overflow-y-auto space-y-0.5">
              {filteredPages.map((p) => (
                <button
                  key={p.slug}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onApplyTransform((sel) =>
                      sel && sel.trim() && sel.trim() !== p.title
                        ? `[[${p.title}|${sel}]]`
                        : `[[${p.title}]]`
                    );
                    setSubPanel('none');
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[11px] text-[#F2EDE8] hover:bg-white/[0.06] cursor-pointer"
                >
                  <span className="truncate">{p.title}</span>
                  <Plus className="h-3 w-3 shrink-0 text-[#4AB91E]" />
                </button>
              ))}
              {filteredPages.length === 0 && (
                <p className="px-2 py-2 text-[11px] text-[#F2EDE8]/50">
                  Keine passende Seite gefunden.
                </p>
              )}
            </div>
          ) : (
            <div className="max-h-48 overflow-y-auto space-y-0.5">
              {filteredCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onApplyTransform((sel) =>
                      sel && sel.trim() && sel.trim() !== cat
                        ? `[[Kategorie:${cat}|${sel}]]`
                        : `[[Kategorie:${cat}]]`
                    );
                    setSubPanel('none');
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-[11px] text-[#34D399] hover:bg-white/[0.06] cursor-pointer"
                >
                  <span className="inline-flex min-w-0 items-center gap-1.5">
                    <FolderOpen className="h-3 w-3 shrink-0 opacity-85" />
                    <span className="truncate text-[#F2EDE8]">{cat}</span>
                  </span>
                  <Plus className="h-3 w-3 shrink-0 text-[#34D399]" />
                </button>
              ))}
              {filteredCategories.length === 0 && (
                <p className="px-2 py-2 text-[11px] text-[#F2EDE8]/50">
                  Keine passende Kategorie gefunden.
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
