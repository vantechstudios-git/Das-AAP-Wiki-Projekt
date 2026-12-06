'use client';

import React from 'react';
import { slugifyTitle, extractWikiLinksFromText } from '@/lib/slug';

export { slugifyTitle, extractWikiLinksFromText };

interface InlineMarkupProps {
  text: string;
  knownSlugs: Map<string, string>;
  onNavigatePage: (slug: string, missingTitle?: string) => void;
}

/**
 * Safely renders inline wiki markup (**bold**, *italic*, [[Target|Label]], [https://url Label])
 * into React nodes without ever using innerHTML or raw HTML injection.
 */
export function InlineWikiText({ text, knownSlugs, onNavigatePage }: InlineMarkupProps) {
  if (!text) return null;

  const tokenRegex =
    /(\[\[[^\]|]+(?:\|[^\]]+)?\]\]|\[https?:\/\/[^\s\]]+(?:\s+[^\]]+)?\]|\*\*[^*]+\*\*|\*[^*]+\*)/g;

  const parts = text.split(tokenRegex);

  return (
    <>
      {parts.map((part, idx) => {
        if (!part) return null;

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
