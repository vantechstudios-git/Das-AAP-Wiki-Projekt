'use client';

import React from 'react';
import { FolderOpen } from 'lucide-react';
import { slugifyTitle, extractWikiLinksFromText } from '@/lib/slug';

export { slugifyTitle, extractWikiLinksFromText };

interface InlineMarkupProps {
  text: string;
  knownSlugs: Map<string, string>;
  onNavigatePage: (slug: string, missingTitle?: string) => void;
  knownCategories?: string[] | Map<string, string>;
  onNavigateCategory?: (categoryName: string) => void;
}

const COLOR_PRESETS: Record<string, string> = {
  gruen: '#4AB91E',
  green: '#4AB91E',
  smaragd: '#10B981',
  rot: '#C4170A',
  red: '#C4170A',
  blutrot: '#E11D48',
  gold: '#F59E0B',
  amber: '#D97706',
  gelb: '#FBBF24',
  blau: '#38BDF8',
  blue: '#2563EB',
  himmelblau: '#38BDF8',
  violett: '#A855F7',
  lila: '#9333EA',
  purple: '#A855F7',
  rosa: '#EC4899',
  pink: '#F43F5E',
  weiss: '#FFFFFF',
  white: '#FFFFFF',
  grau: '#9CA3AF',
  gray: '#9CA3AF',
  cyan: '#06B6D4',
  tuerkis: '#14B8A6',
};

function resolveSafeColor(input: string): string {
  const clean = input.trim().toLowerCase();
  if (COLOR_PRESETS[clean]) return COLOR_PRESETS[clean];
  if (/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(clean)) return clean;
  if (/^rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*(?:,\s*[\d.]+\s*)?\)$/i.test(clean)) return clean;
  return '#4AB91E';
}

function resolveCategoryTarget(
  rawCat: string,
  knownCategories?: string[] | Map<string, string>
): { resolved: string; exists: boolean } {
  const targetSlug = slugifyTitle(rawCat);
  const targetLower = rawCat.trim().toLowerCase();

  if (knownCategories instanceof Map) {
    const bySlug = knownCategories.get(targetSlug);
    if (bySlug) return { resolved: bySlug, exists: true };
    for (const val of knownCategories.values()) {
      if (val.trim().toLowerCase() === targetLower || slugifyTitle(val) === targetSlug) {
        return { resolved: val, exists: true };
      }
    }
    return { resolved: rawCat.trim(), exists: false };
  }

  if (Array.isArray(knownCategories)) {
    const match = knownCategories.find(
      (c) => c.trim().toLowerCase() === targetLower || slugifyTitle(c) === targetSlug
    );
    if (match) return { resolved: match, exists: true };
  }

  return { resolved: rawCat.trim(), exists: true };
}

/**
 * Strips inline AAP markup into plain readable text (e.g. for TOC entries).
 */
export function stripInlineMarkup(text: string): string {
  return text
    .replace(/\{\{(?:farbe|color):[^|}]+(?:\|([^}]*))?\}\}/gi, '$1')
    .replace(/\[\[[^\]|]+\|([^\]]+)\]\]/g, '$1')
    .replace(/\[\[(?:kategorie|category)\s*:([^\]]+)\]\]/gi, '$1')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/\[https?:\/\/[^\s\]]+\s+([^\]]+)\]/g, '$1')
    .replace(/\[https?:\/\/[^\s\]]+\]/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .trim();
}

/**
 * Safely renders inline wiki markup (**bold**, *italic*, [[Target|Label]], [[Kategorie:Name|Label]], [https://url Label], {{farbe:Color|Text}})
 * into React nodes without ever using innerHTML or raw HTML injection.
 */
export function InlineWikiText({
  text,
  knownSlugs,
  onNavigatePage,
  knownCategories,
  onNavigateCategory,
}: InlineMarkupProps) {
  if (!text) return null;

  const tokenRegex =
    /(\[\[[^\]|]+(?:\|[^\]]+)?\]\]|\[https?:\/\/[^\s\]]+(?:\s+[^\]]+)?\]|\*\*[^*]+\*\*|\*[^*]+\*|\{\{(?:farbe|color):[^|}]+(?:\|[^\}]+)?\}\})/gi;

  const parts = text.split(tokenRegex);

  return (
    <>
      {parts.map((part, idx) => {
        if (!part) return null;

        // {{farbe:#hex|Text}} or {{color:color|Text}}
        if (part.startsWith('{{') && part.endsWith('}}')) {
          const inner = part.slice(2, -2).trim();
          const colonIdx = inner.indexOf(':');
          const pipeIdx = inner.indexOf('|');
          if (colonIdx > 0 && pipeIdx > colonIdx) {
            const colorSpec = inner.slice(colonIdx + 1, pipeIdx);
            const textContent = inner.slice(pipeIdx + 1);
            const safeColor = resolveSafeColor(colorSpec);
            return (
              <span key={idx} style={{ color: safeColor }}>
                <InlineWikiText
                  text={textContent}
                  knownSlugs={knownSlugs}
                  onNavigatePage={onNavigatePage}
                  knownCategories={knownCategories}
                  onNavigateCategory={onNavigateCategory}
                />
              </span>
            );
          }
        }

        // [[Target|Label]] or [[Target]] (including [[Kategorie:Name|Label]])
        if (part.startsWith('[[') && part.endsWith(']]')) {
          const inner = part.slice(2, -2);
          const pipeIndex = inner.indexOf('|');
          const targetRaw = (pipeIndex >= 0 ? inner.slice(0, pipeIndex) : inner).trim();

          const catMatch = targetRaw.match(/^(?:kategorie|category)\s*:\s*(.+)$/i);
          if (catMatch) {
            const rawCatName = catMatch[1].trim();
            const { resolved, exists } = resolveCategoryTarget(rawCatName, knownCategories);
            const catLabel =
              pipeIndex >= 0 ? inner.slice(pipeIndex + 1).trim() || resolved : resolved;

            return (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  if (onNavigateCategory) {
                    onNavigateCategory(resolved);
                  }
                }}
                title={
                  exists
                    ? `Zur Kategorie "${resolved}"`
                    : `Kategorie "${rawCatName}" öffnen`
                }
                className="aap-wiki-category-link inline items-center font-medium text-[#34D399] underline decoration-[#34D399]/50 decoration-dashed underline-offset-3 transition-colors hover:text-[#F2EDE8] hover:decoration-[#5CD62E] cursor-pointer"
              >
                <FolderOpen className="mr-1 inline h-3 w-3 align-[-1.5px] opacity-85" />
                {catLabel}
              </button>
            );
          }

          const label = (pipeIndex >= 0 ? inner.slice(pipeIndex + 1) : inner).trim();
          const targetSlug = slugifyTitle(targetRaw);
          const exists = knownSlugs.has(targetSlug);

          return (
            <button
              key={idx}
              type="button"
              onClick={() => onNavigatePage(targetSlug, exists ? undefined : targetRaw)}
              title={
                exists
                  ? `Zur Seite "${knownSlugs.get(targetSlug)}"`
                  : `Entwurf anlegen: "${targetRaw}"`
              }
              className={
                exists
                  ? 'aap-wiki-link inline font-medium text-[var(--page-link,#5CD62E)] underline decoration-[#4AB91E]/45 underline-offset-3 transition-colors hover:text-[#F2EDE8] hover:decoration-[#C4170A] cursor-pointer'
                  : 'aap-wiki-link-missing inline font-medium text-[var(--page-missing-link,#F0715E)] underline decoration-dotted decoration-[#C4170A]/75 underline-offset-3 transition-colors hover:text-[#F2EDE8] cursor-pointer'
              }
            >
              {label}
            </button>
          );
        }

        // [https://url Label]
        if (part.startsWith('[http') && part.endsWith(']')) {
          const inner = part.slice(1, -1).trim();
          const firstSpace = inner.indexOf(' ');
          const url = firstSpace >= 0 ? inner.slice(0, firstSpace) : inner;
          const label = firstSpace >= 0 ? inner.slice(firstSpace + 1).trim() : url;
          return (
            <a
              key={idx}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="aap-wiki-link inline font-medium text-[var(--page-link,#5CD62E)] underline decoration-[#4AB91E]/45 underline-offset-3 hover:text-[#F2EDE8]"
            >
              {label}
            </a>
          );
        }

        // **bold**
        if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
          return (
            <strong key={idx} className="font-semibold">
              <InlineWikiText
                text={part.slice(2, -2)}
                knownSlugs={knownSlugs}
                onNavigatePage={onNavigatePage}
                knownCategories={knownCategories}
                onNavigateCategory={onNavigateCategory}
              />
            </strong>
          );
        }

        // *italic*
        if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
          return (
            <em key={idx} className="italic opacity-95">
              <InlineWikiText
                text={part.slice(1, -1)}
                knownSlugs={knownSlugs}
                onNavigatePage={onNavigatePage}
                knownCategories={knownCategories}
                onNavigateCategory={onNavigateCategory}
              />
            </em>
          );
        }

        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </>
  );
}

/**
 * Renders structured multiline text inside Summary/Callout/Spoiler boxes:
 * supports # H1, ## H2, ### H3, #### H4 headings, bullet/numbered lists, and paragraphs with inline markup.
 */
export function RichBoxContent({
  text,
  knownSlugs,
  onNavigatePage,
  knownCategories,
  onNavigateCategory,
  textClassName = 'text-sm leading-relaxed',
}: InlineMarkupProps & { textClassName?: string }) {
  if (!text) return null;

  const lines = text.split(/\r?\n/);
  const elements: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Markdown headings inside boxes (# .. ####)
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const content = headingMatch[2].trim();
      const cls =
        level === 1
          ? 'mt-3 mb-1.5 font-display text-2xl font-bold'
          : level === 2
          ? 'mt-3 mb-1.5 font-display text-xl font-semibold'
          : level === 3
          ? 'mt-2.5 mb-1 font-display text-lg font-semibold'
          : 'mt-2 mb-1 font-display text-base font-semibold uppercase tracking-wide opacity-90';
      elements.push(
        <div key={`h-${i}`} className={cls}>
          <InlineWikiText
            text={content}
            knownSlugs={knownSlugs}
            onNavigatePage={onNavigatePage}
            knownCategories={knownCategories}
            onNavigateCategory={onNavigateCategory}
          />
        </div>
      );
      i++;
      continue;
    }

    // Unordered list (* item or - item)
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ''));
        i++;
      }
      elements.push(
        <ul
          key={`ul-${i}`}
          className={`my-2 list-disc space-y-1.5 pl-5 marker:text-[#C4170A] ${textClassName}`}
        >
          {items.map((item, idx) => (
            <li key={idx}>
              <InlineWikiText
                text={item}
                knownSlugs={knownSlugs}
                onNavigatePage={onNavigatePage}
                knownCategories={knownCategories}
                onNavigateCategory={onNavigateCategory}
              />
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list (1. item)
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      elements.push(
        <ol
          key={`ol-${i}`}
          className={`my-2 list-decimal space-y-1.5 pl-5 ${textClassName}`}
        >
          {items.map((item, idx) => (
            <li key={idx}>
              <InlineWikiText
                text={item}
                knownSlugs={knownSlugs}
                onNavigatePage={onNavigatePage}
                knownCategories={knownCategories}
                onNavigateCategory={onNavigateCategory}
              />
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Collect contiguous paragraph lines until blank line, heading, or list
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(#{1,4})\s+/.test(lines[i].trim()) &&
      !/^[-*]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i]);
      i++;
    }

    elements.push(
      <p key={`p-${i}`} className={`${textClassName} whitespace-pre-line`}>
        <InlineWikiText
          text={paraLines.join('\n')}
          knownSlugs={knownSlugs}
          onNavigatePage={onNavigatePage}
          knownCategories={knownCategories}
          onNavigateCategory={onNavigateCategory}
        />
      </p>
    );
  }

  return <div className="space-y-2.5">{elements}</div>;
}
