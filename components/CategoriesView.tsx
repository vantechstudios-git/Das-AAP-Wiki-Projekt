'use client';

import React, { useState } from 'react';
import { PageTypeDefinition, WikiCategory, WikiPage } from '@/types/wiki';
import { slugifyTitle } from '@/lib/inline-markup';
import { withBasePath } from '@/lib/assets';
import { getPageTypeLabel } from '@/lib/site-config';
import { useWikiAuth } from '@/lib/auth-context';
import { ArrowRight, Check, FolderOpen, Network, Pencil, Plus, X } from 'lucide-react';

function getArticleCardImage(page: WikiPage): string | undefined {
  if (page.featuredImage) return page.featuredImage;
  for (const block of page.blocks) {
    if (block.type === 'infobox' && block.tabs?.[0]?.imageUrl) {
      return block.tabs[0].imageUrl;
    }
    if (block.type === 'image' && block.url) {
      return block.url;
    }
  }
  return undefined;
}

interface CategoriesViewProps {
  categories: WikiCategory[];
  pages: WikiPage[];
  pageTypes?: PageTypeDefinition[];
  selectedCategoryName?: string;
  onSelectCategory: (name?: string) => void;
  onNavigatePage: (slug: string) => void;
  onOpenCategoryGraph?: (categoryName: string) => void;
  onCreatePageInCategory?: (categoryName: string) => void;
  onSaveCategory?: (category: WikiCategory) => void;
}

export function CategoriesView({
  categories,
  pages,
  pageTypes,
  selectedCategoryName,
  onSelectCategory,
  onNavigatePage,
  onOpenCategoryGraph,
  onCreatePageInCategory,
  onSaveCategory,
}: CategoriesViewProps) {
  const { canCreate, permissions } = useWikiAuth();
  const canManage = permissions.canManageCategories && !!onSaveCategory;

  const [creatingCat, setCreatingCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');

  const [editingDesc, setEditingDesc] = useState(false);
  const [draftDesc, setDraftDesc] = useState('');
  const [sortOrder, setSortOrder] = useState<'alpha' | 'newest'>('alpha');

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
    const matched = [...getPagesForCategory(activeCategory.name)].sort((a, b) => {
      if (sortOrder === 'newest') {
        const timeA = new Date(a.updatedAt || 0).getTime();
        const timeB = new Date(b.updatedAt || 0).getTime();
        return timeB - timeA || a.title.localeCompare(b.title, 'de', { sensitivity: 'base' });
      }
      return a.title.localeCompare(b.title, 'de', { sensitivity: 'base' });
    });

    return (
      <div className="space-y-8 pb-16">
        <div className="border-b border-black/80 pb-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => {
                setEditingDesc(false);
                onSelectCategory(undefined);
              }}
              className="text-xs font-semibold text-[#5CD62E] hover:underline cursor-pointer"
            >
              ← Alle Kategorien
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Sortierung"
                className="aap-shadow-inset flex items-center gap-1 rounded-xl bg-[#0A0908] p-1"
              >
                {(
                  [
                    ['alpha', 'A–Z'],
                    ['newest', 'Neueste'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSortOrder(key)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap cursor-pointer ${
                      sortOrder === key
                        ? 'aap-gradient-bg text-white'
                        : 'text-[#F2EDE8]/65 hover:text-[#F2EDE8]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {onOpenCategoryGraph && matched.length > 0 && (
                <button
                  type="button"
                  onClick={() => onOpenCategoryGraph(activeCategory.name)}
                  className="aap-shadow-control inline-flex items-center gap-1.5 rounded-full bg-[#0A0908] px-3.5 py-1.5 text-xs font-medium text-[#5CD62E] hover:border-[#4AB91E] hover:text-white cursor-pointer"
                >
                  <Network className="h-3.5 w-3.5" />
                  <span>Beziehungs-Graph</span>
                </button>
              )}

              {canManage && !editingDesc && (
                <button
                  type="button"
                  onClick={() => {
                    setDraftDesc(activeCategory.description);
                    setEditingDesc(true);
                  }}
                  className="aap-shadow-control inline-flex items-center gap-1.5 rounded-full bg-[#0A0908] px-3.5 py-1.5 text-xs font-medium text-[#F2EDE8]/80 hover:border-[#4AB91E] hover:text-[#5CD62E] cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Beschreibung bearbeiten</span>
                </button>
              )}

              {canCreate && onCreatePageInCategory && (
                <button
                  type="button"
                  onClick={() => onCreatePageInCategory(activeCategory.name)}
                  className="aap-gradient-bg aap-shadow-control inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold text-white cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Artikel in „{activeCategory.name}“</span>
                </button>
              )}
            </div>
          </div>

          <div className="mt-3">
            <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#F0715E]">
              Kategorie-Übersicht · <span className="tabular-nums">{matched.length} Einträge</span>
            </p>
            <h1 className="mt-1 font-display text-4xl font-semibold text-[#F2EDE8] sm:text-5xl">
              {activeCategory.name}
            </h1>

            {editingDesc && canManage && onSaveCategory ? (
              <div className="mt-3 max-w-2xl space-y-2">
                <textarea
                  rows={3}
                  value={draftDesc}
                  onChange={(e) => setDraftDesc(e.target.value)}
                  className="aap-shadow-inset w-full rounded-xl bg-[#0A0908] p-3 text-sm text-[#F2EDE8]"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onSaveCategory({
                        ...activeCategory,
                        description: draftDesc.trim(),
                        updatedAt: new Date().toISOString(),
                      });
                      setEditingDesc(false);
                    }}
                    className="aap-gradient-bg aap-shadow-control inline-flex items-center gap-1 rounded-full px-4 py-1.5 text-xs font-semibold text-white cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" /> Speichern
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingDesc(false)}
                    className="aap-shadow-control rounded-full bg-[#0A0908] px-3 py-1.5 text-xs text-[#F2EDE8]/70 cursor-pointer"
                  >
                    Abbrechen
                  </button>
                </div>
              </div>
            ) : (
              <p className="mt-3 max-w-2xl text-base leading-relaxed text-[#F2EDE8]/70">
                {activeCategory.description}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {matched.map((p) => {
            const cardImage = getArticleCardImage(p);
            const typeLabel = getPageTypeLabel(p.pageType, pageTypes);
            return (
              <button
                key={p.slug}
                type="button"
                onClick={() => onNavigatePage(p.slug)}
                className="aap-top-accent aap-shadow-control aap-themed-card group flex flex-col justify-between overflow-hidden rounded-2xl bg-[#0A0908] p-5 text-left transition-all hover:-translate-y-0.5 hover:border-[#C4170A]/65 cursor-pointer"
              >
                <div className="flex items-start gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#F2EDE8]/55">
                      <span className="font-semibold text-[#F0715E]">
                        {typeLabel}
                        {p.status === 'draft' ? ' · Entwurf' : ''}
                      </span>
                      <span className="truncate">
                        {p.categories.join(' · ')}
                      </span>
                    </div>
                    <h2 className="mt-2 font-display text-2xl font-semibold text-[#F2EDE8] group-hover:text-[#5CD62E]">
                      {p.title}
                    </h2>
                    <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#F2EDE8]/68">
                      {p.summary || p.subtitle}
                    </p>
                  </div>

                  {cardImage && (
                    <div className="relative h-28 w-20 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-[#131110] sm:h-32 sm:w-24">
                      <img
                        src={withBasePath(cardImage)}
                        alt={p.title}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    </div>
                  )}
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-black/80 pt-3 text-xs">
                  <span className="text-[#F2EDE8]/45 tabular-nums">
                    {new Date(p.updatedAt).toLocaleDateString('de-AT')}
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#5CD62E]">
                    Lesen <ArrowRight className="h-3 w-3" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-black/80 pb-5">
        <div>
          <p className="grad-text inline-block text-xs font-semibold tracking-[0.2em] uppercase">
            Archiv-Systematik
          </p>
          <h1 className="mt-1 font-display text-4xl font-semibold text-[#F2EDE8] sm:text-5xl">
            Kategorien
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-semibold text-[#5CD62E] tabular-nums">
            {categories.length} Themengebiete
          </span>
          {canManage && (
            <button
              type="button"
              onClick={() => setCreatingCat((v) => !v)}
              className="aap-gradient-bg aap-shadow-control inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Neue Kategorie</span>
            </button>
          )}
        </div>
      </div>

      {canManage && creatingCat && onSaveCategory && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const clean = newCatName.trim();
            const slug = slugifyTitle(clean);
            if (!clean || !slug) return;
            onSaveCategory({
              slug,
              name: clean,
              description:
                newCatDesc.trim() || `Kanonische Einträge zum Themenbereich ${clean}.`,
              updatedAt: new Date().toISOString(),
            });
            setNewCatName('');
            setNewCatDesc('');
            setCreatingCat(false);
          }}
          className="aap-top-accent aap-shadow-panel space-y-4 rounded-2xl bg-[#0A0908] p-5"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-xl font-semibold text-[#F2EDE8]">
              Neue Kategorie anlegen
            </h3>
            <button
              type="button"
              onClick={() => setCreatingCat(false)}
              className="text-[#F2EDE8]/60 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              type="text"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="Name (z. B. Fraktionen)"
              className="aap-shadow-inset rounded-xl bg-[#131110] px-3.5 py-2 text-xs text-[#F2EDE8]"
            />
            <input
              type="text"
              value={newCatDesc}
              onChange={(e) => setNewCatDesc(e.target.value)}
              placeholder="Kurzbeschreibung…"
              className="aap-shadow-inset rounded-xl bg-[#131110] px-3.5 py-2 text-xs text-[#F2EDE8]"
            />
          </div>
          <button
            type="submit"
            disabled={!newCatName.trim()}
            className="aap-gradient-bg aap-shadow-control inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
          >
            <Check className="h-3.5 w-3.5" /> Speichern
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {categories.map((cat) => {
          const count = getPagesForCategory(cat.name).length;
          return (
            <div
              key={cat.slug}
              className="aap-top-accent aap-shadow-panel flex flex-col justify-between overflow-hidden rounded-2xl bg-[#131110] p-6"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-[#F2EDE8]/55">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#4AB91E]">
                    <FolderOpen className="h-3.5 w-3.5" /> Kategorie
                  </span>
                  <span className="tabular-nums font-medium">{count} Artikel</span>
                </div>
                <h2 className="mt-2 font-display text-2xl font-semibold text-[#F2EDE8]">
                  {cat.name}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#F2EDE8]/65">
                  {cat.description}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-black/80 pt-3">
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
