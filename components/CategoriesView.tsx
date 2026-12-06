'use client';

import React from 'react';
import { WikiCategory, WikiPage } from '@/types/wiki';
import { slugifyTitle } from '@/lib/inline-markup';
import { ArrowRight, FolderOpen } from 'lucide-react';

interface CategoriesViewProps {
  categories: WikiCategory[];
  pages: WikiPage[];
  selectedCategoryName?: string;
  onSelectCategory: (name?: string) => void;
  onNavigatePage: (slug: string) => void;
}

export function CategoriesView({
  categories,
  pages,
  selectedCategoryName,
  onSelectCategory,
  onNavigatePage,
}: CategoriesViewProps) {
  const activeCategory = selectedCategoryName
    ? categories.find(
        (c) =>
          c.name.toLowerCase() === selectedCategoryName.toLowerCase() ||
          c.slug === slugifyTitle(selectedCategoryName)
      )
    : undefined;

  const getPagesForCategory = (catName: string) => {
    const targetSlug = slugifyTitle(catName);
    return pages.filter((p) =>
      p.categories.some((c) => slugifyTitle(c) === targetSlug)
    );
  };

  if (activeCategory) {
    const matched = getPagesForCategory(activeCategory.name);

    return (
      <div className="space-y-8 pb-16">
        <div className="border-b border-white/10 pb-6">
          <button
            type="button"
            onClick={() => onSelectCategory(undefined)}
            className="text-xs font-semibold text-[#5CD62E] hover:underline cursor-pointer"
          >
            ← Alle Kategorien
          </button>

          <div className="mt-3">
            <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#F0715E]">
              Kategorie-Übersicht · <span className="tabular-nums">{matched.length} Einträge</span>
            </p>
            <h1 className="mt-1 font-display italic text-4xl font-semibold text-[#F2EDE8] sm:text-5xl">
              {activeCategory.name}
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-[#F2EDE8]/70">
              {activeCategory.description}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {matched.map((p) => (
            <button
              key={p.slug}
              type="button"
              onClick={() => onNavigatePage(p.slug)}
              className="aap-top-accent group flex flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-[#131110] p-5 text-left transition-all hover:-translate-y-0.5 hover:border-[#C4170A]/45 cursor-pointer"
            >
              <div>
                <p className="text-xs font-medium text-[#F2EDE8]/55">
                  {p.categories.join(' · ')}
                </p>
                <h2 className="mt-2 font-display italic text-2xl font-semibold text-[#F2EDE8] group-hover:text-[#5CD62E]">
                  {p.title}
                </h2>
                <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#F2EDE8]/65">
                  {p.summary}
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#5CD62E]">
                Artikel lesen <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <p className="grad-text inline-block text-xs font-semibold tracking-[0.2em] uppercase">
            Archiv-Systematik
          </p>
          <h1 className="mt-1 font-display italic text-4xl font-semibold text-[#F2EDE8] sm:text-5xl">
            Kategorien
          </h1>
        </div>
        <span className="rounded-full border border-white/15 bg-[#0A0908] px-3.5 py-1 text-xs font-semibold text-[#5CD62E] tabular-nums">
          {categories.length} Themengebiete
        </span>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {categories.map((cat) => {
          const count = getPagesForCategory(cat.name).length;
          return (
            <div
              key={cat.slug}
              className="aap-top-accent flex flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-[#131110] p-6"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-[#F2EDE8]/55">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#4AB91E]">
                    <FolderOpen className="h-3.5 w-3.5" /> Kategorie
                  </span>
                  <span className="tabular-nums font-medium">{count} Artikel</span>
                </div>
                <h2 className="mt-2 font-display italic text-2xl font-semibold text-[#F2EDE8]">
                  {cat.name}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#F2EDE8]/65">
                  {cat.description}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-3">
                <button
                  type="button"
                  onClick={() => onSelectCategory(cat.name)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5CD62E] hover:underline cursor-pointer"
                >
                  Übersicht öffnen <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
