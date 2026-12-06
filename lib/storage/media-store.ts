'use client';

import { withBasePath } from '@/lib/assets';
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

export async function fetchMediaAssetsFromServer(): Promise<{
  serverStorageAvailable: boolean;
  assets: MediaAsset[];
}> {
  try {
    const res = await fetch(withBasePath('/api/media'), { cache: 'no-store' });
    if (!res.ok) {
      return { serverStorageAvailable: false, assets: loadMediaAssets() };
    }
    const data = (await res.json()) as {
      serverStorageAvailable?: boolean;
      assets?: MediaAsset[];
    };
    if (data?.serverStorageAvailable && Array.isArray(data.assets)) {
      return {
        serverStorageAvailable: true,
        assets: data.assets,
      };
    }
  } catch {
    // Fallback to browser LocalStorage
  }
  return { serverStorageAvailable: false, assets: loadMediaAssets() };
}

export async function uploadMediaAsset(input: {
  title: string;
  urlOrDataUrl: string;
  filename?: string;
  mimeType?: string;
  fileSizeBytes?: number;
  caption?: string;
  category: MediaAssetCategory;
  uploadedBy: string;
  token?: string | null;
}): Promise<{ asset: MediaAsset; storedOnServer: boolean; error?: string }> {
  // If we have an active Admin Bearer token and a file data URL, persist physically on PC/server disk
  const isDataUrl = input.urlOrDataUrl.startsWith('data:image/');
  if (input.token && isDataUrl) {
    try {
      const mimeMatch = input.urlOrDataUrl.match(/^data:([^;]+);base64,/i);
      const mimeType = input.mimeType || mimeMatch?.[1] || 'image/png';
      const res = await fetch(withBasePath('/api/media/upload'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${input.token}`,
        },
        body: JSON.stringify({
          filename: input.filename || `${input.title || 'upload'}.png`,
          mimeType,
          base64Payload: input.urlOrDataUrl,
          title: input.title,
          caption: input.caption,
          category: input.category,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        asset?: MediaAsset;
        error?: string;
      } | null;
      if (res.ok && data?.asset) {
        return { asset: data.asset, storedOnServer: true };
      }
      if (res.status === 400 || res.status === 401) {
        return {
          asset: saveCustomMediaAsset({
            title: input.title,
            url: input.urlOrDataUrl,
            caption: input.caption,
            category: input.category,
            uploadedBy: input.uploadedBy,
            filename: input.filename,
            fileSizeBytes: input.fileSizeBytes,
          }),
          storedOnServer: false,
          error: data?.error,
        };
      }
    } catch {
      // Fall back to LocalStorage if server endpoint unreachable
    }
  }

  const asset = saveCustomMediaAsset({
    title: input.title,
    url: input.urlOrDataUrl,
    caption: input.caption,
    category: input.category,
    uploadedBy: input.uploadedBy,
    filename: input.filename,
    fileSizeBytes: input.fileSizeBytes,
  });
  return { asset, storedOnServer: false };
}

export async function removeMediaAsset(
  id: string,
  token?: string | null
): Promise<boolean> {
  if (token && id.startsWith('media-disk-')) {
    try {
      const res = await fetch(
        withBasePath(`/api/media?id=${encodeURIComponent(id)}`),
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (res.ok) return true;
    } catch {
      // Ignore
    }
  }
  deleteCustomMediaAsset(id);
  return true;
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
