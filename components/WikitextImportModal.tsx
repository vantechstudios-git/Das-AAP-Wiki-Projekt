'use client';

import React, { useMemo, useState } from 'react';
import { ImportedWikitextResult, importFandomWikitext } from '@/lib/wikitext-importer';
import { FileCode2, Sparkles, Upload, X } from 'lucide-react';

interface WikitextImportModalProps {
  isOpen: boolean;
  onImport: (result: ImportedWikitextResult, mode: 'replace' | 'append') => void;
  onClose: () => void;
}

const SAMPLE_FANDOM_CODE = `{{Infobox_Charakter|Name=Kommandant Nix|Alias=Der Eiserne Wächter|Zugehörigkeit=[[Untergrundreich Bad Vöslau]]|Beruf=Kommandant der [[Elite-Soldaten|ES]]|Geburtsort=GP City|Spezies=Mensch|Geschlecht=Männlich|Bild=temp-aap-hero.svg|Bildunterschrift=Im Einsatz in Bad Vöslau}}

== Spoilerfrei ==
Kommandant Nix befehligt die Elite-Soldaten des [[Untergrundreich Bad Vöslau]] und ist bekannt für sein unerbittliches Temperament. Nur [[Rodriguez Sanchez]] vermag ihn im Zorn zu beruhigen.

=== Erscheinungsbild ===
Schwere Obsidian-Rüstung mit karmesinroten Rangabzeichen.

== Spoilerwarnung ==

=== Geheime Akte ===
Im Verborgenen bewacht Nix einen der tiefen Zugänge zur [[Ewige Bibliothek]].

[[Kategorie:Hauptcharaktere]]
[[Kategorie:Eigen]]`;

export function WikitextImportModal({
  isOpen,
  onImport,
  onClose,
}: WikitextImportModalProps) {
  const [rawText, setRawText] = useState('');
  const [importMode, setImportMode] = useState<'replace' | 'append'>('replace');

  const preview = useMemo(() => {
    if (!rawText.trim()) return null;
    return importFandomWikitext(rawText);
  }, [rawText]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Fandom Wikitext importieren"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#050403]/85 p-4 backdrop-blur-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="aap-top-accent flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-b from-[#17140F] to-[#0A0908] text-[#F2EDE8] shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-white/10 px-6 py-4">
          <div>
            <span className="block text-[11px] font-semibold tracking-[0.2em] uppercase text-[#4AB91E]">
              Fandom Migration
            </span>
            <h2 className="mt-0.5 font-display italic text-2xl font-semibold text-[#F2EDE8]">
              Wikitext in visuelle Blöcke umwandeln
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/[0.03] text-[#F2EDE8]/80 hover:bg-[#C4170A] hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs leading-relaxed text-[#F2EDE8]/70">
              Füge klassischen Fandom-Quelltext ein (inkl.{' '}
              <code className="text-[#5CD62E]">{'{{Infobox_Charakter}}'}</code>,{' '}
              <code className="text-[#5CD62E]">{'<tabber>'}</code>,{' '}
              <code className="text-[#5CD62E]">{'== Spoilerwarnung =='}</code>,{' '}
              <code className="text-[#5CD62E]">{'[[Links]]'}</code>). Der Parser wandelt alles automatisch in bearbeitbare Blöcke um.
            </p>
            <button
              type="button"
              onClick={() => setRawText(SAMPLE_FANDOM_CODE)}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#131110] px-3.5 py-1.5 text-xs font-medium text-[#5CD62E] hover:border-[#4AB91E] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Beispiel laden</span>
            </button>
          </div>

          <textarea
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            rows={10}
            placeholder="{{Infobox_Charakter|Name=...|...}}&#10;&#10;== Spoilerfrei ==&#10;Text mit [[WikiLink]]..."
            className="w-full rounded-xl border border-white/15 bg-[#0A0908] p-4 font-mono text-xs leading-relaxed text-[#F2EDE8] placeholder:text-[#F2EDE8]/30 focus:border-[#4AB91E] focus:outline-none"
          />

          {preview && (
            <div className="rounded-xl border border-white/10 bg-[#131110] p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                <div className="flex items-center gap-2 font-semibold text-[#F2EDE8]">
                  <FileCode2 className="h-4 w-4 text-[#4AB91E]" />
                  <span>
                    Erkannt: {preview.blocks.length} Blöcke
                    {preview.title ? ` · Titel „${preview.title}“` : ''}
                  </span>
                </div>
                {preview.categories.length > 0 && (
                  <span className="text-[#5CD62E]">
                    Kategorien: {preview.categories.join(', ')}
                  </span>
                )}
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {preview.blocks.map((b, i) => (
                  <span
                    key={b.id}
                    className="rounded-md border border-white/10 bg-[#0A0908] px-2 py-1 text-[11px] text-[#F2EDE8]/75 tabular-nums"
                  >
                    {i + 1}.{' '}
                    {b.type === 'infobox'
                      ? `Infobox (${b.fields.length} Felder, ${b.tabs.length} Tabs)`
                      : b.type === 'heading'
                      ? `H${b.level}: ${b.text}`
                      : b.type === 'spoiler'
                      ? 'Spoiler-Gate'
                      : b.type === 'gallery'
                      ? `Galerie (${b.items.length})`
                      : b.type === 'list'
                      ? `Liste (${b.items.length})`
                      : b.type === 'quote'
                      ? 'Zitat'
                      : b.type === 'image'
                      ? 'Bild'
                      : 'Absatz'}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
            <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#131110] p-1 text-xs">
              <button
                type="button"
                onClick={() => setImportMode('replace')}
                className={`rounded-lg px-3 py-1.5 font-medium cursor-pointer ${
                  importMode === 'replace'
                    ? 'aap-gradient-bg text-white'
                    : 'text-[#F2EDE8]/65 hover:text-[#F2EDE8]'
                }`}
              >
                Blöcke ersetzen
              </button>
              <button
                type="button"
                onClick={() => setImportMode('append')}
                className={`rounded-lg px-3 py-1.5 font-medium cursor-pointer ${
                  importMode === 'append'
                    ? 'aap-gradient-bg text-white'
                    : 'text-[#F2EDE8]/65 hover:text-[#F2EDE8]'
                }`}
              >
                Unten anhängen
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-full border border-white/15 px-4 py-2 text-xs font-medium text-[#F2EDE8]/75 hover:text-[#F2EDE8] cursor-pointer"
              >
                Abbrechen
              </button>
              <button
                type="button"
                disabled={!preview || preview.blocks.length === 0}
                onClick={() => {
                  if (!preview) return;
                  onImport(preview, importMode);
                  onClose();
                }}
                className="aap-gradient-bg inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>In Editor übernehmen</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
