'use client';

import React from 'react';
import { slugifyTitle, extractWikiLinksFromText } from '@/lib/slug';

export { slugifyTitle, extractWikiLinksFromText };

interface InlineMarkupProps {
  text: string;
  knownSlugs: Map<string, string>;
  onNavigatePage: (slug: string, missingTitle?: string) => void;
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

/**
 * Safely renders inline wiki markup (**bold**, *italic*, [[Target|Label]], [https://url Label], {{farbe:Color|Text}})
 * into React nodes without ever using innerHTML or raw HTML injection.
 */
export function InlineWikiText({ text, knownSlugs, onNavigatePage }: InlineMarkupProps) {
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
                />
              </span>
            );
          }
        }

        // [[Target|Label]] or [[Target]]
        if (part.startsWith('[[') && part.endsWith(']]')) {
          const inner = part.slice(2, -2);
          const pipeIndex = inner.indexOf('|');
          const targetRaw = (pipeIndex >= 0 ? inner.slice(0, pipeIndex) : inner).trim();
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
                  ? `Zur Seite „${knownSlugs.get(targetSlug)}“`
                  : `Entwurf anlegen: „${targetRaw}“`
              }
              className={
                exists
                  ? 'inline font-medium text-[#5CD62E] underline decoration-[#4AB91E]/45 underline-offset-3 transition-colors hover:text-[#F2EDE8] hover:decoration-[#C4170A] cursor-pointer'
                  : 'inline font-medium text-[#F0715E] underline decoration-dotted decoration-[#C4170A]/75 underline-offset-3 transition-colors hover:text-[#F2EDE8] cursor-pointer'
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
              className="inline font-medium text-[#5CD62E] underline decoration-[#4AB91E]/45 underline-offset-3 hover:text-[#F2EDE8]"
            >
              {label}
            </a>
          );
        }

        // **bold**
        if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
          return (
            <strong key={idx} className="font-semibold text-[#F2EDE8]">
              <InlineWikiText
                text={part.slice(2, -2)}
                knownSlugs={knownSlugs}
                onNavigatePage={onNavigatePage}
              />
            </strong>
          );
        }

        // *italic*
        if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
          return (
            <em key={idx} className="italic text-[#F2EDE8]/95">
              <InlineWikiText
                text={part.slice(1, -1)}
                knownSlugs={knownSlugs}
                onNavigatePage={onNavigatePage}
              />
            </em>
          );
        }

        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </>
  );
}
