'use client';

import React, { useState } from 'react';
import { InfoboxField, InfoboxTab } from '@/types/wiki';
import { InlineWikiText } from '@/lib/inline-markup';
import { WikiImage } from './WikiImage';

interface InfoboxCardProps {
  templateName: string;
  title: string;
  tabs: InfoboxTab[];
  fields: InfoboxField[];
  imageDisplayMode?: 'crop' | 'fit-frame';
  knownSlugs: Map<string, string>;
  onNavigatePage: (slug: string, missingTitle?: string) => void;
}

export function InfoboxCard({
  templateName,
  title,
  tabs,
  fields,
  imageDisplayMode = 'fit-frame',
  knownSlugs,
  onNavigatePage,
}: InfoboxCardProps) {
  const [activeTabIdx, setActiveTabIdx] = useState(0);
  const safeTabIdx = tabs.length > 0 ? Math.min(activeTabIdx, tabs.length - 1) : 0;
  const activeTab = tabs[safeTabIdx] || tabs[0];
  const isCropMode = imageDisplayMode === 'crop';

  return (
    <aside className="aap-top-accent aap-themed-sheet aap-shadow-panel overflow-hidden rounded-2xl bg-[#131110]">
      {/* Header */}
      <div className="border-b border-black/80 bg-black/25 px-5 py-4">
        <p className="grad-text inline-block text-[11px] font-semibold tracking-[0.18em] uppercase">
          {templateName}
        </p>
        <h3 className="mt-1 font-display text-2xl font-semibold leading-snug">
          {title}
        </h3>
      </div>

      {/* Tabber + Portrait */}
      {tabs.length > 0 && (
        <div className="border-b border-black/80 p-4">
          {tabs.length > 1 && (
            <div
              role="tablist"
              aria-label="Infobox Bildvarianten"
              className="aap-shadow-inset mb-3 flex flex-wrap gap-1 rounded-lg bg-[#0A0908] p-1"
            >
              {tabs.map((tab, idx) => {
                const active = idx === safeTabIdx;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTabIdx(idx)}
                    className={`flex-1 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'aap-gradient-bg text-white shadow'
                        : 'text-[#F2EDE8]/65 hover:text-[#F2EDE8]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          )}

          {activeTab && (
            <WikiImage
              src={activeTab.imageUrl}
              alt={`${title} (${activeTab.label})`}
              caption={activeTab.caption}
              aspectRatio={isCropMode ? '3:4' : 'auto'}
              fitMode={isCropMode ? 'cover' : 'contain'}
            />
          )}
        </div>
      )}

      {/* Definition List Fields & Categorical Dividers */}
      {fields.length > 0 && (
        <dl className="divide-y divide-black/75 text-sm">
          {fields.map((field) => {
            if (field.isDivider) {
              return (
                <div
                  key={field.id}
                  className="bg-black/35 px-4 py-2 text-[11px] font-bold tracking-[0.16em] uppercase aap-themed-accent text-[#5CD62E]"
                >
                  {field.key || 'Abschnitt'}
                </div>
              );
            }

            return (
              <div
                key={field.id}
                className="grid grid-cols-[110px_1fr] gap-3 px-4 py-2.5 sm:grid-cols-[120px_1fr]"
              >
                <dt className="text-xs font-semibold opacity-65 break-words">
                  {field.key}
                </dt>
                <dd className="text-xs leading-relaxed opacity-92 break-words whitespace-pre-line">
                  <InlineWikiText
                    text={field.value}
                    knownSlugs={knownSlugs}
                    onNavigatePage={onNavigatePage}
                  />
                </dd>
              </div>
            );
          })}
        </dl>
      )}
    </aside>
  );
}
