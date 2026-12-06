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
  knownSlugs: Map<string, string>;
  onNavigatePage: (slug: string, missingTitle?: string) => void;
}

export function InfoboxCard({
  templateName,
  title,
  tabs,
  fields,
  knownSlugs,
  onNavigatePage,
}: InfoboxCardProps) {
  const [activeTabIdx, setActiveTabIdx] = useState(0);
  const activeTab = tabs[activeTabIdx] || tabs[0];

  return (
    <aside className="aap-top-accent overflow-hidden rounded-2xl border border-white/10 bg-[#131110]">
      {/* Header */}
      <div className="border-b border-white/10 bg-white/[0.02] px-5 py-4">
        <p className="grad-text inline-block text-[11px] font-semibold tracking-[0.18em] uppercase">
          {templateName}
        </p>
        <h3 className="mt-1 font-display italic text-2xl font-semibold leading-snug text-[#F2EDE8]">
          {title}
        </h3>
      </div>

      {/* Tabber + Portrait */}
      {tabs.length > 0 && (
        <div className="border-b border-white/10 p-4">
          {tabs.length > 1 && (
            <div
              role="tablist"
              aria-label="Infobox Bildvarianten"
              className="mb-3 flex flex-wrap gap-1 rounded-lg border border-white/10 bg-[#0A0908] p-1"
            >
              {tabs.map((tab, idx) => {
                const active = idx === activeTabIdx;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTabIdx(idx)}
                    className={`flex-1 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'aap-gradient-bg text-white'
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
              alt={`${title} — ${activeTab.label}`}
              caption={activeTab.caption}
              aspectClass="aspect-[3/4]"
            />
          )}
        </div>
      )}

      {/* Definition List Fields */}
      {fields.length > 0 && (
        <dl className="divide-y divide-white/10 text-sm">
          {fields.map((field) => (
            <div
              key={field.id}
              className="grid grid-cols-[110px_1fr] gap-3 px-4 py-2.5 sm:grid-cols-[120px_1fr]"
            >
              <dt className="text-xs font-semibold text-[#F2EDE8]/55 break-words">
                {field.key}
              </dt>
              <dd className="text-xs leading-relaxed text-[#F2EDE8]/90 break-words">
                <InlineWikiText
                  text={field.value}
                  knownSlugs={knownSlugs}
                  onNavigatePage={onNavigatePage}
                />
              </dd>
            </div>
          ))}
        </dl>
      )}
    </aside>
  );
}
