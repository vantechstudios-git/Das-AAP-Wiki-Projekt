'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MediaAsset, MediaAssetCategory } from '@/types/media';
import { withBasePath } from '@/lib/assets';
import {
  fetchMediaAssetsFromServer,
  loadMediaAssets,
  removeMediaAsset,
  uploadMediaAsset,
} from '@/lib/storage/media-store';
import { useWikiAuth } from '@/lib/auth-context';
import { convertImageFileOrUrlToWebp } from '@/lib/image-convert';
import {
  Check,
  Image as ImageIcon,
  Link2,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';

interface MediaPickerModalProps {
  isOpen: boolean;
  initialCategory?: MediaAssetCategory | 'all';
  selectedUrl?: string;
  onSelect: (asset: { url: string; title: string; caption?: string }) => void;
  onClose: () => void;
}

const CATEGORY_TABS: { key: MediaAssetCategory | 'all'; label: string }[] = [
  { key: 'all', label: 'Alle Medien' },
  { key: 'character', label: 'Charaktere' },
  { key: 'work', label: 'Werke' },
  { key: 'map', label: 'Karten' },
  { key: 'misc', label: 'Banner' },
];

export function MediaPickerModal({
  isOpen,
  initialCategory = 'all',
  selectedUrl,
  onSelect,
  onClose,
}: MediaPickerModalProps) {
  const { user, token } = useWikiAuth();
  const [assets, setAssets] = useState<MediaAsset[]>(() => loadMediaAssets());
  const [filter, setFilter] = useState<MediaAssetCategory | 'all'>(initialCategory);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<'library' | 'upload'>('library');

  // Upload / external URL form state
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadCaption, setUploadCaption] = useState('');
  const [uploadCategory, setUploadCategory] = useState<MediaAssetCategory>('character');
  const [externalUrl, setExternalUrl] = useState('');
  const [previewDataUrl, setPreviewDataUrl] = useState<string>('');
  const [selectedFilename, setSelectedFilename] = useState('');
  const [selectedMimeType, setSelectedMimeType] = useState('');
  const [selectedFileSize, setSelectedFileSize] = useState<number | undefined>(undefined);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    fetchMediaAssetsFromServer().then((res) => {
      if (active) {
        setAssets(res.assets);
      }
    });
    return () => {
      active = false;
    };
  }, [isOpen]);

  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assets.filter((a) => {
      if (filter !== 'all' && a.category !== filter) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.filename.toLowerCase().includes(q) ||
        (a.caption && a.caption.toLowerCase().includes(q)) ||
        (a.tags && a.tags.some((t) => t.toLowerCase().includes(q)))
      );
    });
  }, [assets, filter, search]);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setUploadError('Bitte wähle eine gültige Bilddatei (PNG, JPG, WebP, GIF oder SVG).');
      return;
    }
    if (file.size > 4_000_000) {
      setUploadError('Bilddatei ist größer als 4 MB. Bitte etwas kleiner exportieren.');
      return;
    }
    try {
      const converted = await convertImageFileOrUrlToWebp(file, file.name);
      setSelectedFilename(converted.filename);
      setSelectedMimeType(converted.mimeType);
      setSelectedFileSize(converted.fileSizeBytes);
      setPreviewDataUrl(converted.dataUrl);
      if (!uploadTitle.trim()) {
        setUploadTitle(file.name.replace(/\.[^.]+$/, ''));
      }
    } catch {
      setUploadError('Fehler bei der WebP-Konvertierung des Bildes.');
    }
  };

  const handleSaveCustomMedia = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError(null);
    const finalUrl = previewDataUrl || externalUrl.trim();
    if (!finalUrl) {
      setUploadError('Bitte wähle eine Bilddatei aus oder gib eine Bild-URL an.');
      return;
    }
    setIsUploading(true);
    const uploaded = await uploadMediaAsset({
      title: uploadTitle.trim() || 'Eigenes Archiv-Medium',
      caption: uploadCaption.trim() || undefined,
      urlOrDataUrl: finalUrl,
      filename: selectedFilename || undefined,
      mimeType: selectedMimeType || undefined,
      fileSizeBytes: selectedFileSize,
      category: uploadCategory,
      uploadedBy: user?.displayName || 'Kollektiv',
      token,
    });
    const refreshed = await fetchMediaAssetsFromServer();
    setAssets(refreshed.assets);
    setIsUploading(false);

    onSelect({
      url: uploaded.asset.url,
      title: uploaded.asset.title,
      caption: uploaded.asset.caption,
    });
    onClose();
  };

  const handleDeleteCustom = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await removeMediaAsset(id, token);
    const refreshed = await fetchMediaAssetsFromServer();
    setAssets(refreshed.assets);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mediathek & Bildauswahl"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#050403]/85 p-4 backdrop-blur-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="aap-top-accent aap-shadow-panel flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-gradient-to-b from-[#17140F] to-[#0A0908] text-[#F2EDE8]"
      >
        {/* Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-black/80 px-6 py-4">
          <div>
            <span className="block text-[11px] font-semibold tracking-[0.2em] uppercase text-[#4AB91E]">
              AAP Mediathek &amp; Temp-Assets
            </span>
            <h2 className="mt-0.5 font-display italic text-2xl font-semibold text-[#F2EDE8]">
              Bild auswählen oder hinzufügen
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <div className="aap-shadow-inset flex items-center rounded-xl bg-[#0A0908] p-1">
              <button
                type="button"
                onClick={() => setActiveTab('library')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                  activeTab === 'library'
                    ? 'aap-gradient-bg text-white'
                    : 'text-[#F2EDE8]/65 hover:text-[#F2EDE8]'
                }`}
              >
                <ImageIcon className="h-3.5 w-3.5" />
                <span>Bibliothek ({assets.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('upload')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                  activeTab === 'upload'
                    ? 'aap-gradient-bg text-white'
                    : 'text-[#F2EDE8]/65 hover:text-[#F2EDE8]'
                }`}
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Eigenes Bild</span>
              </button>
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
        </div>

        {/* Body */}
        {activeTab === 'library' ? (
          <div className="flex min-h-0 flex-1 flex-col">
            {/* Filter & Search Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/80 bg-[#0A0908]/60 px-6 py-3">
              <div className="aap-shadow-inset flex flex-wrap items-center gap-1 rounded-xl bg-[#131110] p-1">
                {CATEGORY_TABS.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setFilter(t.key)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap cursor-pointer ${
                      filter === t.key
                        ? 'aap-gradient-bg text-white'
                        : 'text-[#F2EDE8]/65 hover:text-[#F2EDE8]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#F2EDE8]/45" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Medien filtern…"
                  className="aap-shadow-inset w-full rounded-full bg-[#131110] py-1.5 pr-4 pl-8 text-xs text-[#F2EDE8] placeholder:text-[#F2EDE8]/40 focus:border-[#4AB91E] focus:outline-none"
                />
              </div>
            </div>

            {/* Grid */}
            <div className="overflow-y-auto p-6">
              {filteredAssets.length === 0 ? (
                <div className="py-12 text-center text-sm text-[#F2EDE8]/55">
                  Keine passenden Medien gefunden.
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
                  {filteredAssets.map((asset) => {
                    const isSelected = selectedUrl === asset.url;
                    return (
                      <div
                        key={asset.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          onSelect({
                            url: asset.url,
                            title: asset.title,
                            caption: asset.caption,
                          });
                          onClose();
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onSelect({
                              url: asset.url,
                              title: asset.title,
                              caption: asset.caption,
                            });
                            onClose();
                          }
                        }}
                        className={`group relative flex flex-col overflow-hidden rounded-xl text-left transition-all cursor-pointer ${
                          isSelected
                            ? 'border border-[#4AB91E] bg-[#4AB91E]/10'
                            : 'aap-shadow-panel bg-[#0A0908] hover:border-[#C4170A]/60'
                        }`}
                      >
                        <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#131110]">
                          <img
                            src={withBasePath(asset.url)}
                            alt={asset.title}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                          />
                          {isSelected && (
                            <span className="absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-full bg-[#4AB91E] text-white shadow">
                              <Check className="h-3.5 w-3.5" />
                            </span>
                          )}
                          {!asset.isPlaceholder && (
                            <button
                              type="button"
                              onClick={(e) => handleDeleteCustom(asset.id, e)}
                              title="Eigenes Medium entfernen"
                              className="absolute top-2 left-2 flex h-6 w-6 items-center justify-center rounded-full bg-[#0A0908]/85 text-[#F0715E] opacity-0 transition-opacity group-hover:opacity-100 hover:bg-[#C4170A] hover:text-white cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                        <div className="p-3">
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#F2EDE8]/45">
                            {asset.isPlaceholder ? 'TEMP-ARTWORK' : 'EIGENES MEDIUM'}
                          </p>
                          <p className="mt-0.5 truncate text-xs font-semibold text-[#F2EDE8] group-hover:text-[#5CD62E]">
                            {asset.title}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-[#F2EDE8]/50">
                            {asset.filename}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Upload / URL Tab */
          <form onSubmit={handleSaveCustomMedia} className="space-y-5 overflow-y-auto p-6">
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#F2EDE8]/80">
                    Titel / Beschreibung
                  </label>
                  <input
                    type="text"
                    value={uploadTitle}
                    onChange={(e) => setUploadTitle(e.target.value)}
                    placeholder="z. B. Kommandant Nix Portrait"
                    className="aap-shadow-inset w-full rounded-xl bg-[#131110] px-3.5 py-2 text-xs text-[#F2EDE8] placeholder:text-[#F2EDE8]/35 focus:border-[#4AB91E] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#F2EDE8]/80">
                    Untertitel (optional)
                  </label>
                  <input
                    type="text"
                    value={uploadCaption}
                    onChange={(e) => setUploadCaption(e.target.value)}
                    placeholder="z. B. Offizielle Konzeptzeichnung"
                    className="aap-shadow-inset w-full rounded-xl bg-[#131110] px-3.5 py-2 text-xs text-[#F2EDE8] placeholder:text-[#F2EDE8]/35 focus:border-[#4AB91E] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#F2EDE8]/80">
                    Kategorie
                  </label>
                  <select
                    value={uploadCategory}
                    onChange={(e) => setUploadCategory(e.target.value as MediaAssetCategory)}
                    className="aap-shadow-inset w-full rounded-xl bg-[#131110] px-3.5 py-2 text-xs text-[#F2EDE8] focus:border-[#4AB91E] focus:outline-none"
                  >
                    <option value="character">Charakter</option>
                    <option value="work">Werk / Poster</option>
                    <option value="location">Schauplatz</option>
                    <option value="map">Karte</option>
                    <option value="misc">Banner / Sonstiges</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#F2EDE8]/80">
                    Bilddatei lokal wählen (max. 1,8 MB)
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="aap-shadow-control flex w-full items-center justify-center gap-2 rounded-xl border-dashed bg-[#0A0908] px-4 py-3 text-xs font-medium text-[#F2EDE8]/80 hover:border-[#4AB91E] hover:text-[#5CD62E] cursor-pointer"
                  >
                    <Upload className="h-4 w-4" />
                    <span>Datei vom Gerät hochladen</span>
                  </button>
                </div>

                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#F2EDE8]/80">
                    <Link2 className="h-3.5 w-3.5 text-[#4AB91E]" />
                    <span>Oder direkte Bild-URL</span>
                  </label>
                  <input
                    type="url"
                    value={externalUrl}
                    onChange={(e) => {
                      setExternalUrl(e.target.value);
                      setPreviewDataUrl('');
                    }}
                    placeholder="https://…"
                    className="aap-shadow-inset w-full rounded-xl bg-[#131110] px-3.5 py-2 text-xs text-[#F2EDE8] placeholder:text-[#F2EDE8]/35 focus:border-[#4AB91E] focus:outline-none"
                  />
                </div>
              </div>

              <div className="aap-shadow-panel flex flex-col justify-between rounded-xl bg-[#0A0908] p-4">
                <div>
                  <p className="mb-2 text-xs font-semibold text-[#F2EDE8]/60">Vorschau</p>
                  <div className="aap-shadow-inset flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-lg bg-[#131110]">
                    {previewDataUrl || externalUrl.trim() ? (
                      <img
                        src={previewDataUrl || externalUrl.trim()}
                        alt="Vorschau"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <div className="text-center text-xs text-[#F2EDE8]/40">
                        <ImageIcon className="mx-auto mb-2 h-6 w-6 opacity-50" />
                        <span>Noch kein Bild gewählt</span>
                      </div>
                    )}
                  </div>
                </div>

                {uploadError && (
                  <p className="mt-3 rounded-lg border border-[#C4170A]/40 bg-[#C4170A]/15 px-3 py-2 text-xs text-[#F0715E]">
                    {uploadError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isUploading}
                  className="aap-gradient-bg mt-4 flex w-full items-center justify-center gap-2 rounded-full py-2.5 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>{isUploading ? 'Speichere Datei…' : 'Speichern & übernehmen'}</span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
