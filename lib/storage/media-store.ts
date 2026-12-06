'use client';

import { MediaAsset, MediaAssetCategory, SEED_MEDIA_ASSETS } from '@/types/media';

const MEDIA_STORAGE_KEY = 'aap_wiki_media_v1';

export function loadMediaAssets(): MediaAsset[] {
  if (typeof window === 'undefined') {
    return [...SEED_MEDIA_ASSETS];
  }
  try {
    const raw = window.localStorage.getItem(MEDIA_STORAGE_KEY);
    if (!raw) return [...SEED_MEDIA_ASSETS];
    const custom = JSON.parse(raw) as MediaAsset[];
    if (!Array.isArray(custom)) return [...SEED_MEDIA_ASSETS];
    const seedIds = new Set(SEED_MEDIA_ASSETS.map((m) => m.id));
    const filteredCustom = custom.filter((m) => m && m.id && !seedIds.has(m.id));
    return [...filteredCustom, ...SEED_MEDIA_ASSETS];
  } catch {
    return [...SEED_MEDIA_ASSETS];
  }
}

export function saveCustomMediaAsset(asset: {
  title: string;
  url: string;
  caption?: string;
  category: MediaAssetCategory;
  uploadedBy: string;
  filename?: string;
  fileSizeBytes?: number;
}): MediaAsset {
  const newAsset: MediaAsset = {
    id: `media-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    filename: asset.filename || `upload-${Date.now()}.png`,
    url: asset.url,
    title: asset.title.trim() || 'Eigenes Medium',
    caption: asset.caption?.trim() || undefined,
    uploadedBy: asset.uploadedBy || 'Kollektiv-Mitglied',
    uploadedAt: new Date().toISOString(),
    fileSizeBytes: asset.fileSizeBytes,
    isPlaceholder: false,
    category: asset.category,
  };

  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(MEDIA_STORAGE_KEY);
      const existing: MediaAsset[] = raw ? (JSON.parse(raw) as MediaAsset[]) : [];
      const next = [newAsset, ...(Array.isArray(existing) ? existing : [])];
      window.localStorage.setItem(MEDIA_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors cleanly
    }
  }

  return newAsset;
}

export function deleteCustomMediaAsset(id: string): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(MEDIA_STORAGE_KEY);
    if (!raw) return;
    const existing = JSON.parse(raw) as MediaAsset[];
    if (!Array.isArray(existing)) return;
    const next = existing.filter((m) => m.id !== id);
    window.localStorage.setItem(MEDIA_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
}
