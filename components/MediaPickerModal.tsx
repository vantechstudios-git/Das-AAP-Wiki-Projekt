'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MediaAsset, MediaAssetCategory } from '@/types/media';
import { withBasePath } from '@/lib/assets';
import {
  detectMediaType,
  fetchMediaAssetsFromServer,
  loadMediaAssets,
  registerExternalMediaLinkOnServer,
  removeMediaAsset,
  uploadMediaAsset,
} from '@/lib/storage/media-store';
import { useWikiAuth } from '@/lib/auth-context';
import { convertImageFileOrUrlToWebp } from '@/lib/image-convert';
import {
  Check,
  Image as ImageIcon,
  Link2,
  Music,
  Search,
  Trash2,
  Upload,
  Video as VideoIcon,
  X,
} from 'lucide-react';

interface MediaPickerModalProps {
  isOpen: boolean;
  initialCategory?: MediaAssetCategory | 'all' | 'links';
  allowedMediaType?: 'all' | 'image' | 'video' | 'audio';
  selectedUrl?: string;
  onSelect: (asset: { url: string; title: string; caption?: string }) => void;
  onClose: () => void;
}

const CATEGORY_TABS: { key: MediaAssetCategory | 'all' | 'links'; label: string }[] = [
  { key: 'all', label: 'Alle Medien' },
  { key: 'character', label: 'Charaktere' },
  { key: 'work', label: 'Werke' },
  { key: 'map', label: 'Karten' },
  { key: 'misc', label: 'Banner / Medien' },
  { key: 'links', label: 'Externe Links' },
];

interface QueuedFileItem {
  filename: string;
  mimeType: string;
  fileSizeBytes?: number;
  dataUrl?: string;
  file?: File;
  previewUrl: string;
  title: string;
}

function formatBytesShort(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function revokeQueuedPreviews(items: QueuedFileItem[]) {
  for (const item of items) {
    if (item.previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(item.previewUrl);
    }
  }
}

function resolveFileMediaType(file: File): 'image' | 'video' | 'audio' {
  if (file.type && file.type !== 'application/octet-stream') {
    if (file.type.startsWith('video/')) return 'video';
    if (file.type.startsWith('audio/')) return 'audio';
    if (file.type.startsWith('image/')) return 'image';
  }
  return detectMediaType(file.name);
}

export function MediaPickerModal(props: MediaPickerModalProps) {
  if (!props.isOpen) return null;
  const modalKey = `${props.initialCategory ?? 'all'}-${props.allowedMediaType ?? 'all'}`;
  return <MediaPickerModalContent key={modalKey} {...props} />;
}

function MediaPickerModalContent({
  initialCategory = 'all',
  allowedMediaType = 'all',
  selectedUrl,
  onSelect,
  onClose,
}: MediaPickerModalProps) {
  const { user, token, isLoggedIn } = useWikiAuth();
  const [assets, setAssets] = useState<MediaAsset[]>(() => loadMediaAssets());
  const [filter, setFilter] = useState<MediaAssetCategory | 'all' | 'links'>(
    initialCategory
  );
  const [mediaTypeFilter, setMediaTypeFilter] = useState<'all' | 'image' | 'video' | 'audio'>(
    allowedMediaType
  );
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<'library' | 'upload'>('library');

  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadCaption, setUploadCaption] = useState('');
  const [uploadCategory, setUploadCategory] = useState<MediaAssetCategory>(
    initialCategory !== 'all' && initialCategory !== 'links' ? initialCategory : 'character'
  );
  const [externalUrl, setExternalUrl] = useState('');
  const [queuedFiles, setQueuedFiles] = useState<QueuedFileItem[]>([]);
  const queuedFilesRef = useRef<QueuedFileItem[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    queuedFilesRef.current = queuedFiles;
  }, [queuedFiles]);

  useEffect(() => {
    return () => {
      revokeQueuedPreviews(queuedFilesRef.current);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    fetchMediaAssetsFromServer().then((res) => {
      if (active) {
        setAssets(res.assets);
      }
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      active = false;
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assets.filter((a) => {
      const actualType = a.mediaType || detectMediaType(a.filename || a.url);
      if (allowedMediaType !== 'all' && actualType !== allowedMediaType) {
        return false;
      }
      if (mediaTypeFilter !== 'all' && actualType !== mediaTypeFilter) {
        return false;
      }
      if (filter === 'links') {
        const isLink =
          a.sourceType === 'link' ||
          a.url.startsWith('http://') ||
          a.url.startsWith('https://');
        if (!isLink) return false;
      } else if (filter !== 'all' && a.category !== filter) {
        return false;
      }
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.filename.toLowerCase().includes(q) ||
        (a.caption && a.caption.toLowerCase().includes(q)) ||
        (a.tags && a.tags.some((t) => t.toLowerCase().includes(q)))
      );
    });
  }, [assets, filter, search, mediaTypeFilter, allowedMediaType]);

  const acceptAttr =
    allowedMediaType === 'image'
      ? 'image/*'
      : allowedMediaType === 'video'
      ? 'video/*'
      : allowedMediaType === 'audio'
      ? 'audio/*'
      : 'image/*,video/*,audio/*';

  const mediaNoun =
    allowedMediaType === 'image'
      ? 'Bild'
      : allowedMediaType === 'video'
      ? 'Video'
      : allowedMediaType === 'audio'
      ? 'Audio'
      : 'Medium';

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const prepared: QueuedFileItem[] = [];
    for (const file of files) {
      const type = resolveFileMediaType(file);
      if (allowedMediaType !== 'all' && type !== allowedMediaType) {
        setUploadError(`Falscher Dateityp für diese Auswahl: ${file.name}`);
        continue;
      }
      if (file.size > 48 * 1024 * 1024) {
        setUploadError(`Datei zu groß (max 48 MB): ${file.name}`);
        continue;
      }

      if (type === 'image') {
        try {
          if (file.type === 'image/svg+xml' || file.type === 'image/gif') {
            const dataUrl = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(reader.result as string);
              reader.onerror = reject;
              reader.readAsDataURL(file);
            });
            prepared.push({
              filename: file.name,
              mimeType: file.type,
              fileSizeBytes: file.size,
              dataUrl,
              previewUrl: dataUrl,
              title: file.name.replace(/\.[^.]+$/, ''),
            });
          } else {
            const converted = await convertImageFileOrUrlToWebp(file, file.name);
            prepared.push({
              filename: converted.filename,
              mimeType: converted.mimeType,
              fileSizeBytes: converted.fileSizeBytes,
              dataUrl: converted.dataUrl,
              previewUrl: converted.dataUrl,
              title: file.name.replace(/\.[^.]+$/, ''),
            });
          }
        } catch {
          setUploadError(`Bild-Verarbeitung fehlgeschlagen: ${file.name}`);
        }
      } else {
        const previewUrl = URL.createObjectURL(file);
        prepared.push({
          filename: file.name,
          mimeType:
            file.type && file.type !== 'application/octet-stream'
              ? file.type
              : type === 'video'
              ? 'video/mp4'
              : 'audio/mpeg',
          fileSizeBytes: file.size,
          file,
          previewUrl,
          title: file.name.replace(/\.[^.]+$/, ''),
        });
      }
    }

    if (prepared.length > 0) {
      setQueuedFiles((prev) => {
        revokeQueuedPreviews(prev);
        return prepared;
      });
      if (prepared.length === 1 && !uploadTitle.trim()) {
        setUploadTitle(prepared[0].title);
      }
      setExternalUrl('');
    }
  };

  const handleSaveCustomMedia = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError(null);

    if (queuedFiles.length === 0 && !externalUrl.trim()) {
      setUploadError('Bitte wähle mindestens eine Datei aus oder gib eine Medien-URL an.');
      return;
    }

    setIsUploading(true);
    let lastAsset: MediaAsset | null = null;
    let firstServerError: string | null = null;

    if (queuedFiles.length > 0) {
      for (let i = 0; i < queuedFiles.length; i += 1) {
        const item = queuedFiles[i];
        const uploaded = await uploadMediaAsset({
          title:
            queuedFiles.length === 1 && uploadTitle.trim()
              ? uploadTitle.trim()
              : item.title,
          caption: uploadCaption.trim() || undefined,
          urlOrDataUrl: item.dataUrl,
          file: item.file,
          filename: item.filename,
          mimeType: item.mimeType,
          fileSizeBytes: item.fileSizeBytes,
          category: uploadCategory,
          uploadedBy: user?.displayName || 'Kollektiv',
          token,
          isAuthenticated: isLoggedIn,
        });
        if (!uploaded.storedOnServer && uploaded.error && !firstServerError) {
          firstServerError = uploaded.error;
        }
        if (!lastAsset && uploaded.asset) {
          lastAsset = uploaded.asset;
        }
      }
    } else if (externalUrl.trim()) {
      const reg = await registerExternalMediaLinkOnServer({
        url: externalUrl.trim(),
        title: uploadTitle.trim() || 'Verlinktes Medium',
        caption: uploadCaption.trim() || undefined,
        category: uploadCategory,
        uploadedBy: user?.displayName || 'Kollektiv',
        token,
        isAuthenticated: isLoggedIn,
      });
      if (!reg.storedOnServer && reg.error) {
        firstServerError = reg.error;
      }
      lastAsset = reg.asset;
    }

    const refreshed = await fetchMediaAssetsFromServer();
    setAssets(refreshed.assets);
    setQueuedFiles((prev) => {
      revokeQueuedPreviews(prev);
      return [];
    });
    setExternalUrl('');
    setUploadTitle('');
    setIsUploading(false);

    if (firstServerError) {
      setUploadError(firstServerError);
    }

    if (lastAsset) {
      onSelect({
        url: lastAsset.url,
        title: lastAsset.title,
        caption: lastAsset.caption,
      });
    }
    if (!firstServerError) {
      onClose();
    }
  };

  const handleDeleteCustom = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await removeMediaAsset(id, token, isLoggedIn);
    const refreshed = await fetchMediaAssetsFromServer();
    setAssets(refreshed.assets);
  };

  const firstPreview = queuedFiles[0]?.previewUrl || externalUrl.trim();
  const firstQueuedMime = queuedFiles[0]?.mimeType || '';
  const firstPreviewType = firstQueuedMime
    ? detectMediaType(firstQueuedMime)
    : firstPreview
    ? detectMediaType(firstPreview)
    : allowedMediaType === 'all'
    ? 'image'
    : allowedMediaType;

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mediathek & Medienauswahl"
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#050403]/85 p-4 backdrop-blur-md"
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
            <h2 className="mt-0.5 font-display text-2xl font-semibold text-[#F2EDE8]">
              {mediaNoun} auswählen oder hinzufügen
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
                <span>Upload / Link</span>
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
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/80 bg-[#0A0908]/60 px-6 py-3">
              <div className="flex flex-wrap items-center gap-2">
                {allowedMediaType === 'all' && (
                  <div className="aap-shadow-inset flex items-center gap-1 rounded-xl bg-[#131110] p-1">
                    {(['all', 'image', 'video', 'audio'] as const).map((mKey) => (
                      <button
                        key={mKey}
                        type="button"
                        onClick={() => setMediaTypeFilter(mKey)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap cursor-pointer ${
                          mediaTypeFilter === mKey
                            ? 'aap-gradient-bg text-white'
                            : 'text-[#F2EDE8]/65 hover:text-[#F2EDE8]'
                        }`}
                      >
                        {mKey === 'all'
                          ? 'Alle Medien'
                          : mKey === 'image'
                          ? 'Bilder'
                          : mKey === 'video'
                          ? 'Videos'
                          : 'Audio'}
                      </button>
                    ))}
                  </div>
                )}

                <div className="aap-shadow-inset hidden flex-wrap items-center gap-1 rounded-xl bg-[#131110] p-1 sm:flex">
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
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#F2EDE8]/45" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Medien filtern..."
                  className="aap-shadow-inset w-full rounded-full bg-[#131110] py-1.5 pr-4 pl-8 text-xs text-[#F2EDE8] placeholder:text-[#F2EDE8]/40 focus:border-[#4AB91E] focus:outline-none"
                />
              </div>
            </div>

            <div className="overflow-y-auto p-6">
              {filteredAssets.length === 0 ? (
                <div className="py-12 text-center text-sm text-[#F2EDE8]/55">
                  Keine passenden Medien gefunden.
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
                  {filteredAssets.map((asset) => {
                    const isSelected = selectedUrl === asset.url;
                    const itemMediaType = asset.mediaType || detectMediaType(asset.filename || asset.url);
                    const badgeLabel =
                      itemMediaType === 'video'
                        ? 'VIDEO'
                        : itemMediaType === 'audio'
                        ? 'AUDIO'
                        : asset.isPlaceholder || asset.sourceType === 'temp'
                        ? 'TEMP-ARTWORK'
                        : asset.sourceType === 'link' ||
                          asset.url.startsWith('http://') ||
                          asset.url.startsWith('https://')
                        ? 'EXTERNER LINK'
                        : 'EIGENES MEDIUM';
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
                          {itemMediaType === 'video' ? (
                            <div className="relative h-full w-full">
                              <video
                                src={withBasePath(asset.url)}
                                preload="metadata"
                                muted
                                className="h-full w-full object-cover"
                              />
                              <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0A0908]/90 text-[#5CD62E] shadow">
                                  <VideoIcon className="h-4 w-4" />
                                </span>
                              </div>
                            </div>
                          ) : itemMediaType === 'audio' ? (
                            <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#1a1715] to-[#0A0908] p-4 text-center">
                              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#5CD62E]/15 text-[#5CD62E] shadow-inner">
                                <Music className="h-6 w-6" />
                              </div>
                              <span className="mt-2 text-[10px] font-mono tracking-wider text-[#5CD62E] uppercase">
                                Audio
                              </span>
                            </div>
                          ) : (
                            <img
                              src={withBasePath(asset.url)}
                              alt={asset.title}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                            />
                          )}
                          {isSelected && (
                            <span className="absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-full bg-[#4AB91E] text-white shadow">
                              <Check className="h-3.5 w-3.5" />
                            </span>
                          )}
                          {!asset.isPlaceholder && (
                            <button
                              type="button"
                              onClick={(e) => handleDeleteCustom(asset.id, e)}
                              title="Medium entfernen"
                              className="absolute top-2 left-2 flex h-6 w-6 items-center justify-center rounded-full bg-[#0A0908]/85 text-[#F0715E] opacity-0 transition-opacity group-hover:opacity-100 hover:bg-[#C4170A] hover:text-white cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                        <div className="p-3">
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#F2EDE8]/45">
                            {badgeLabel}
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
          /* Batch Upload / External Link Tab */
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
                    placeholder="z. B. Kommandant Nix Portrait oder Theme-Track"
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
                    placeholder="z. B. Offizielle Konzeptzeichnung / Soundtrack"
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
                    <option value="misc">Banner / Medien / Sonstiges</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#F2EDE8]/80">
                    Dateien wählen (Einzel- oder Batch-Upload, Bilder auto WebP)
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={acceptAttr}
                    multiple
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="aap-shadow-control flex w-full items-center justify-center gap-2 rounded-xl border-dashed bg-[#0A0908] px-4 py-3 text-xs font-medium text-[#F2EDE8]/80 hover:border-[#4AB91E] hover:text-[#5CD62E] cursor-pointer"
                  >
                    <Upload className="h-4 w-4" />
                    <span>
                      {queuedFiles.length > 0
                        ? `${queuedFiles.length} Datei(en) bereit`
                        : `${mediaNoun}-Datei(en) wählen`}
                    </span>
                  </button>
                </div>

                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#F2EDE8]/80">
                    <Link2 className="h-3.5 w-3.5 text-[#4AB91E]" />
                    <span>Oder externe Medien-URL (wird in Link-Abteilung gelistet)</span>
                  </label>
                  <input
                    type="url"
                    value={externalUrl}
                    onChange={(e) => {
                      setExternalUrl(e.target.value);
                      setQueuedFiles((prev) => {
                        revokeQueuedPreviews(prev);
                        return [];
                      });
                    }}
                    placeholder="https://..."
                    className="aap-shadow-inset w-full rounded-xl bg-[#131110] px-3.5 py-2 text-xs text-[#F2EDE8] placeholder:text-[#F2EDE8]/35 focus:border-[#4AB91E] focus:outline-none"
                  />
                </div>
              </div>

              <div className="aap-shadow-panel flex flex-col justify-between rounded-xl bg-[#0A0908] p-4">
                <div>
                  <p className="mb-2 text-xs font-semibold text-[#F2EDE8]/60">
                    {queuedFiles.length > 1
                      ? `Vorschau (${queuedFiles.length} Dateien in Warteschlange)`
                      : queuedFiles[0]?.fileSizeBytes
                      ? `Vorschau (${formatBytesShort(queuedFiles[0].fileSizeBytes)})`
                      : 'Vorschau'}
                  </p>
                  <div className="aap-shadow-inset flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-lg bg-[#131110]">
                    {firstPreview ? (
                      firstPreviewType === 'video' ? (
                        <video
                          src={firstPreview}
                          controls
                          className="h-full w-full object-contain"
                        />
                      ) : firstPreviewType === 'audio' ? (
                        <div className="flex w-full flex-col items-center gap-3 p-4">
                          <Music className="h-8 w-8 text-[#5CD62E]" />
                          <audio src={firstPreview} controls className="w-full" />
                        </div>
                      ) : (
                        <img
                          src={firstPreview}
                          alt="Vorschau"
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-contain"
                        />
                      )
                    ) : (
                      <div className="text-center text-xs text-[#F2EDE8]/40">
                        <ImageIcon className="mx-auto mb-2 h-6 w-6 opacity-50" />
                        <span>Noch kein {mediaNoun} gewählt</span>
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
                  <span>
                    {isUploading
                      ? 'Speichere...'
                      : queuedFiles.length > 1
                      ? `${queuedFiles.length} Dateien speichern & übernehmen`
                      : 'Speichern & übernehmen'}
                  </span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
}