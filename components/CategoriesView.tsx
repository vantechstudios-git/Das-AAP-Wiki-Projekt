'use client';

import React, { useState } from 'react';
import { WikiCategory, WikiPage } from '@/types/wiki';
import { slugifyTitle } from '@/lib/inline-markup';
import { ArrowRight, FolderOpen, Pencil, Plus, Save, X } from 'lucide-react';

interface CategoriesViewProps {
  categories: WikiCategory[];
  pages: WikiPage[];
  selectedCategoryName?: string;
  onSelectCategory: (name?: string) => void;
  onNavigatePage: (slug: string) => void;
  onSaveCategory: (category: WikiCategory) => Promise<void>;
  readOnly?: boolean;
}

export function CategoriesView({
  categories,
  pages,
  selectedCategoryName,
  onSelectCategory,
  onNavigatePage,
  onSaveCategory,
  readOnly = false,
}: CategoriesViewProps) {
  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [editDesc, setEditDesc] = useState('');
  const [editName, setEditName] = useState('');
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [showNewForm, setShowNewForm] = useState(false);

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

  const handleStartEdit = (cat: WikiCategory) => {
    setEditingSlug(cat.slug);
    setEditName(cat.name);
    setEditDesc(cat.description);
  };

  const handleSaveEdit = async (cat: WikiCategory) => {
    await onSaveCategory({
      ...cat,
      name: editName.trim() || cat.name,
      description: editDesc,
    });
    setEditingSlug(null);
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    await onSaveCategory({
      slug: slugifyTitle(newName),
      name: newName.trim(),
      description: newDesc.trim() || `Kategorie für Artikel zu ${newName.trim()}.`,
      updatedAt: new Date().toISOString(),
    });
    setNewName('');
    setNewDesc('');
    setShowNewForm(false);
  };

  if (activeCategory) {
    const matched = getPagesForCategory(activeCategory.name);
    const isEditing = editingSlug === activeCategory.slug;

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

          <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#F0715E]">
                Kategorie-Übersicht · <span className="tabular-nums">{matched.length} Einträge</span>
              </p>
              <h1 className="mt-1 font-display italic text-4xl font-semibold text-[#F2EDE8] sm:text-5xl">
                {activeCategory.name}
              </h1>
            </div>
            {!readOnly && !isEditing && (
              <button
                type="button"
                onClick={() => handleStartEdit(activeCategory)}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#131110] px-4 py-2 text-xs font-semibold text-[#F2EDE8] hover:border-[#C4170A]/60 cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5" /> Beschreibung bearbeiten
              </button>
            )}
          </div>

          {isEditing ? (
            <div className="mt-4 max-w-2xl space-y-3 rounded-2xl border border-white/10 bg-[#131110] p-4">
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#0A0908] px-3 py-2 text-sm font-semibold text-[#F2EDE8]"
              />
              <textarea
                rows={3}
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#0A0908] px-3 py-2 text-sm text-[#F2EDE8]"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleSaveEdit(activeCategory)}
                  className="aap-gradient-bg inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  <Save className="h-3.5 w-3.5" /> Speichern
                </button>
                <button
                  type="button"
                  onClick={() => setEditingSlug(null)}
                  className="rounded-full border border-white/15 px-4 py-2 text-xs font-medium text-[#F2EDE8] cursor-pointer"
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
            Bearbeitbare Archiv-Systematik
          </p>
          <h1 className="mt-1 font-display italic text-4xl font-semibold text-[#F2EDE8] sm:text-5xl">
            Kategorien
          </h1>
        </div>
        {!readOnly && (
          <button
            type="button"
            onClick={() => setShowNewForm((s) => !s)}
            className="aap-gradient-bg inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> Neue Kategorie
          </button>
        )}
      </div>

      {!readOnly && showNewForm && (
        <form
          onSubmit={handleCreateCategory}
          className="rounded-2xl border border-white/10 bg-[#131110] p-5 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display italic text-xl font-semibold text-[#F2EDE8]">
              Kategorie anlegen
            </h2>
            <button
              type="button"
              onClick={() => setShowNewForm(false)}
              className="text-[#F2EDE8]/60 hover:text-[#F2EDE8] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <input
            type="text"
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Name (z. B. Fraktionen)"
            className="w-full rounded-lg border border-white/15 bg-[#0A0908] px-3 py-2 text-sm text-[#F2EDE8]"
          />
          <textarea
            rows={2}
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder="Kurzbeschreibung für die Kategorie-Seite"
            className="w-full rounded-lg border border-white/15 bg-[#0A0908] px-3 py-2 text-sm text-[#F2EDE8]"
          />
          <button
            type="submit"
            className="aap-gradient-bg rounded-full px-5 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            Kategorie erstellen
          </button>
        </form>
      )}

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
