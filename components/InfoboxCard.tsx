'use client';

import React, { useMemo, useState } from 'react';
import { InfoboxField, InfoboxTab } from '@/types/wiki';
import { InlineWikiText } from '@/lib/inline-markup';
import { WikiImage } from './WikiImage';
import { Eye, EyeOff, ShieldAlert } from 'lucide-react';

interface InfoboxCardProps {
  templateName: string;
  title: string;
  tabs: InfoboxTab[];
  fields: InfoboxField[];
  imageDisplayMode?: 'crop' | 'fit-frame';
  knownSlugs: Map<string, string>;
  onNavigatePage: (slug: string, missingTitle?: string) => void;
  knownCategories?: string[] | Map<string, string>;
  onNavigateCategory?: (categoryName: string) => void;
}

interface InfoboxFieldSegment {
  spoilerField: InfoboxField | null;
  items: InfoboxField[];
}

export function InfoboxCard({
  templateName,
  title,
  tabs,
  fields,
  imageDisplayMode = 'fit-frame',
  knownSlugs,
  onNavigatePage,
  knownCategories,
  onNavigateCategory,
}: InfoboxCardProps) {
  const [activeTabIdx, setActiveTabIdx] = useState(0);
  const [revealedSpoilers, setRevealedSpoilers] = useState<Record<string, boolean>>({});
  const safeTabIdx = tabs.length > 0 ? Math.min(activeTabIdx, tabs.length - 1) : 0;
  const activeTab = tabs[safeTabIdx] || tabs[0];
  const isCropMode = imageDisplayMode === 'crop';

  const segments = useMemo<InfoboxFieldSegment[]>(() => {
    const result: InfoboxFieldSegment[] = [];
    let current: InfoboxFieldSegment = { spoilerField: null, items: [] };

    for (const fld of fields) {
      if (fld.isSpoiler) {
        if (current.spoilerField || current.items.length > 0) {
          result.push(current);
        }
        current = { spoilerField: fld, items: [] };
      } else {
        current.items.push(fld);
      }
    }

    if (current.spoilerField || current.items.length > 0) {
      result.push(current);
    }

    return result;
  }, [fields]);

  const toggleSpoiler = (id: string) => {
    setRevealedSpoilers((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const renderFieldRow = (field: InfoboxField) => {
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
            knownCategories={knownCategories}
            onNavigateCategory={onNavigateCategory}
          />
        </dd>
      </div>
    );
  };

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

      {/* Definition List Fields, Categorical Dividers & Spoiler Sections */}
      {fields.length > 0 && (
        <dl className="divide-y divide-black/75 text-sm">
          {segments.map((seg, segIdx) => {
            if (!seg.spoilerField) {
              return (
                <React.Fragment key={`public-${segIdx}`}>
                  {seg.items.map(renderFieldRow)}
                </React.Fragment>
              );
            }

            const sp = seg.spoilerField;
            const isOpen = Boolean(revealedSpoilers[sp.id]);
            const infoCount = seg.items.filter((i) => !i.isDivider).length;

            return (
              <div key={sp.id} className="bg-[#160D0B]/70">
                <div className="flex flex-wrap items-center justify-between gap-2 border-l-2 border-[#C4170A] bg-black/40 px-4 py-2.5">
                  <div className="flex min-w-0 items-center gap-2">
                    <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-[#F0715E]" />
                    <div className="min-w-0">
                      <span className="block truncate text-[11px] font-bold tracking-[0.14em] uppercase text-[#F0715E]">
                        {sp.key || 'Spoiler-Infos'}
                      </span>
                      {!isOpen && infoCount > 0 && (
                        <span className="block text-[10px] text-[#F2EDE8]/55">
                          {infoCount} {infoCount === 1 ? 'versteckter Eintrag' : 'versteckte Einträge'}
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleSpoiler(sp.id)}
                    aria-expanded={isOpen}
                    className={`aap-shadow-control inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                      isOpen
                        ? 'bg-[#0A0908] text-[#F2EDE8]/80 hover:text-white'
                        : 'aap-gradient-bg text-white'
                    }`}
                  >
                    {isOpen ? (
                      <>
                        <EyeOff className="h-3 w-3" />
                        <span>Verbergen</span>
                      </>
                    ) : (
                      <>
                        <Eye className="h-3 w-3" />
                        <span>Aufdecken</span>
                      </>
                    )}
                  </button>
                </div>

                {isOpen && seg.items.length > 0 && (
                  <div className="divide-y divide-black/75 border-l-2 border-[#C4170A]/45">
                    {seg.items.map(renderFieldRow)}
                  </div>
                )}
              </div>
            );
          })}
        </dl>
      )}
    </aside>
  );
}
