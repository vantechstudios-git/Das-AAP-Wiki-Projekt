'use client';

import React, { useEffect, useState } from 'react';
import { Upload, X } from 'lucide-react';

interface MediaAsset {
  name: string;
  url: string;
  source: 'upload' | 'archive' | 'temp';
}

interface MediaPickerModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (url: string) => void;
}

export function MediaPickerModal({ open, onClose, onSelect }: MediaPickerModalProps) {
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [filter, setFilter] = useState<'all' | 'upload' | 'temp'>('all');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    fetch('/api/media')
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data.assets)) setAssets(data.assets);
      })
      .catch(() => setError('Mediathek konnte nicht geladen werden.'));
  }, [open]);

  if (!open) return null;

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/media', { method: 'POST', body: formData });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Upload fehlgeschlagen.');
        return;
      }
      setAssets((prev) => [
        { name: data.name, url: data.url, source: 'upload' },
        ...prev,
      ]);
      onSelect(data.url);
      onClose();
    } catch {
      setError('Netzwerkfehler beim Upload.');
    } finally {
      setUploading(false);
    }
  };

  const visibleAssets = assets.filter((a) => {
    if (filter === 'all') return true;
    if (filter === 'upload') return a.source === 'upload' || a.source === 'archive';
    return a.source === 'temp';
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Bild auswählen oder hochladen"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#050403]/85 p-4 backdrop-blur-sm"
    >
      <div className="aap-top-accent flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-b from-[#17140F] to-[#0F0C0A]">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <h3 className="font-display italic text-xl font-semibold text-[#F2EDE8]">
            Archiv-Mediathek &amp; Upload
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/[0.03] text-[#F2EDE8] hover:bg-[#C4170A] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-white/[0.02] px-6 py-3">
          <label className="aap-gradient-bg inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-white cursor-pointer">
            <Upload className="h-3.5 w-3.5" />
            <span>{uploading ? 'Lädt hoch…' : 'Neues Bild hochladen (PNG, JPG, WEBP)'}</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={handleUpload}
              disabled={uploading}
              className="hidden"
            />
          </label>

          <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#0A0908] p-1 text-xs">
            {(
              [
                ['all', 'Alle'],
                ['upload', 'Eigene'],
                ['temp', 'Temp-Bilder'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                  filter === key
                    ? 'aap-gradient-bg text-white'
                    : 'text-[#F2EDE8]/65 hover:text-[#F2EDE8]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {error && <p className="w-full text-xs font-medium text-[#F0715E]">{error}</p>}
        </div>

        <div className="grid grid-cols-2 gap-3 overflow-y-auto p-6 sm:grid-cols-3">
          {visibleAssets.map((asset) => (
            <button
              key={asset.url}
              type="button"
              onClick={() => {
                onSelect(asset.url);
                onClose();
              }}
              className="group rounded-xl border border-white/10 bg-[#0A0908] p-2 text-left transition-colors hover:border-[#C4170A] cursor-pointer"
            >
              <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-[#131110]">
                <img
                  src={asset.url}
                  alt={asset.name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform group-hover:scale-105"
                />
                <span
                  className={`absolute top-1.5 right-1.5 rounded px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${
                    asset.source === 'temp'
                      ? 'bg-[#C4170A]/85 text-white'
                      : 'bg-[#4AB91E]/85 text-black'
                  }`}
                >
                  {asset.source === 'temp' ? 'TEMP' : 'EIGEN'}
                </span>
              </div>
              <p className="mt-1.5 truncate text-[11px] font-medium text-[#F2EDE8]/85">
                {asset.name}
              </p>
            </button>
          ))}
          {visibleAssets.length === 0 && (
            <p className="col-span-full py-8 text-center text-xs text-[#F2EDE8]/55">
              Keine Bilder in dieser Ansicht vorhanden. Lade oben ein eigenes Bild hoch.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
