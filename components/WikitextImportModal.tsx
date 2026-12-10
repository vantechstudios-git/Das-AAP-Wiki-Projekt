'use client';

import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ImportedWikitextResult, importFandomWikitext } from '@/lib/wikitext-importer';
import { FileCode2, Sparkles, Upload, X } from 'lucide-react';

interface WikitextImportModalProps {
  isOpen: boolean;
  onImport: (result: ImportedWikitextResult, mode: 'replace' | 'append') => void;
  onClose: () => void;
}

const SAMPLE_FANDOM_CODE = `{{Infobox_Charakter|Name=Lu Yeet|Alias=Depri Yeet (von Heinz),
Generalsekretär Yeet (SKB),
L.Y. (Projekt Loros Y)|Verwandte=Niemand
(Genetische Übereinstimmungen mit Loros von Pitten)|Zugehörigkeit=[[Horny Heinz Cooperation]] / Y-Fraktion / [[Untergrundreich Bad Vöslau|Bad Vöslau]]|Beruf=Auftragsmörder / Staatssekretär|Spezies=Magier, Mensch|Geschlecht=Männlich|Bild=<tabber>
In Film=[[Datei:LuY22.png]]|-|
In Konzept=[[Datei:LuYAnime.png]]|-|
</tabber>}}

Lu Yeet ist ein zentraler Akteur verschiedener Handlungsstränge und Verwalter der [[Horny Heinz Cooperation]].

== Lu Yeet ==

<div class="mw-collapsible mw-collapsed" data-expandtext="Zusammenfassung anzeigen" data-collapsetext="Zusammenfassung ausblenden" style="margin-top:10px;">
<div style="background:#5c0000; padding:10px; border-radius:5px; border:1px solid #3a0000; color:white;">
<span style="color:white;">'''Zusammenfassung:''' Vor seinem 14. Lebensjahr ist Lu Yeets Erinnerung vollständig entfallen. Später traf er über Karl Andson auf Heinz Rüdiger und baute die Verwaltung der Horny Heinz Cooperation auf.</span>

<span style="color:white;">Lu Yeet tritt in drei Outfits auf: '''Depri Yeet''', '''Mr. Yeeterson''' und '''Lu Yeet'''.</span>
</div>
</div>

=== Fähigkeiten ===
==== '''- Übernatürliche Reflexe''' ====
* Erhöhte Reaktionsgeschwindigkeit
* Taktische Analyse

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

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Fandom Wikitext importieren"
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#050403]/85 p-4 backdrop-blur-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="aap-top-accent aap-shadow-panel flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-gradient-to-b from-[#17140F] to-[#0A0908] text-[#F2EDE8]"
      >
        <div className="flex items-start justify-between gap-4 border-b border-black/80 px-6 py-4">
          <div>
            <span className="block text-[11px] font-semibold tracking-[0.2em] uppercase text-[#4AB91E]">
              Fandom Migration
            </span>
            <h2 className="mt-0.5 font-display text-2xl font-semibold text-[#F2EDE8]">
              Wikitext in visuelle Blöcke umwandeln
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="aap-shadow-control flex h-9 w-9 items-center justify-center rounded-full bg-[#0A0908] text-[#F2EDE8]/80 hover:bg-[#C4170A] hover:text-white transition-colors cursor-pointer"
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
              <code className="text-[#5CD62E]">{'mw-collapsible'}</code>{' '}
              Zusammenfassungen,{' '}
              <code className="text-[#5CD62E]">{'= H1 =..==== H4 ===='}</code>,{' '}
              <code className="text-[#5CD62E]">{'[[Datei:...]]'}</code>). Unbekannte Dateinamen werden automatisch mit Temp-Artworks verknüpft.
            </p>
            <button
              type="button"
              onClick={() => setRawText(SAMPLE_FANDOM_CODE)}
              className="aap-shadow-control inline-flex items-center gap-1.5 rounded-full bg-[#131110] px-3.5 py-1.5 text-xs font-medium text-[#5CD62E] hover:border-[#4AB91E] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Lu Yeet Beispiel laden</span>
            </button>
          </div>

          <textarea
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            rows={10}
            placeholder="{{Infobox_Charakter|Name=...|...}}&#10;&#10;== Abschnitt ==&#10;<div class=&quot;mw-collapsible mw-collapsed&quot;>...</div>&#10;Text mit [[WikiLink]]..."
            className="aap-shadow-inset w-full rounded-xl bg-[#0A0908] p-4 font-mono text-xs leading-relaxed text-[#F2EDE8] placeholder:text-[#F2EDE8]/30 focus:border-[#4AB91E] focus:outline-none"
          />

          {preview && (
            <div className="aap-shadow-panel rounded-xl bg-[#131110] p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/80 pb-2.5">
                <div className="flex items-center gap-2 font-semibold text-[#F2EDE8]">
                  <FileCode2 className="h-4 w-4 text-[#4AB91E]" />
                  <span>
                    Erkannt: {preview.blocks.length} Blöcke
                    {preview.title ? ` · Titel "${preview.title}"` : ''}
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
                    className="aap-shadow-inset rounded-md bg-[#0A0908] px-2 py-1 text-[11px] text-[#F2EDE8]/75 tabular-nums"
                  >
                    {i + 1}.{' '}
                    {b.type === 'infobox'
                      ? `Infobox (${b.fields.length} Felder, ${b.tabs.length} Tabs)`
                      : b.type === 'heading'
                      ? `H${b.level}: ${b.text}`
                      : b.type === 'callout'
                      ? b.kind === 'summary'
                        ? `Zusammenfassung (${b.collapsedByDefault ? 'eingeklappt' : 'offen'})`
                        : `${b.title || 'Hinweisbox'}`
                      : b.type === 'spoiler'
                      ? 'Spoiler-Gate'
                      : b.type === 'gallery'
                      ? `Galerie (${b.items.length})`
                      : b.type === 'list'
                      ? `Liste (${b.items.length})`
                      : b.type === 'quote'
                      ? 'Zitat'
                      : b.type === 'image'
                      ? `Bild (${b.align})`
                      : 'Absatz'}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/80 pt-4">
            <div className="aap-shadow-inset flex items-center gap-2 rounded-xl bg-[#131110] p-1 text-xs">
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
                className="aap-shadow-control rounded-full bg-[#131110] px-4 py-2 text-xs font-medium text-[#F2EDE8]/75 hover:text-[#F2EDE8] cursor-pointer"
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
                className="aap-gradient-bg aap-shadow-control inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>In Editor übernehmen</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
