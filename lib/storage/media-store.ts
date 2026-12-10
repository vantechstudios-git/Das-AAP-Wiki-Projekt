'use client';

import { withBasePath } from '@/lib/assets';
import { MediaAsset, MediaAssetCategory, SEED_MEDIA_ASSETS } from '@/types/media';
import { WikiDatabase } from '@/types/wiki';

const MEDIA_STORAGE_KEY = 'aap_wiki_media_v1';

export function detectMediaType(filenameOrUrlOrMime?: string): 'image' | 'video' | 'audio' {
  if (!filenameOrUrlOrMime) return 'image';
  const lower = filenameOrUrlOrMime.toLowerCase();
  if (
    lower.startsWith('video/') ||
    /\.(mp4|webm|ogv|mov|m4v|mkv)(\?.*)?$/i.test(lower)
  ) {
    return 'video';
  }
  if (
    lower.startsWith('audio/') ||
    /\.(mp3|ogg|wav|m4a|aac|flac|wma|opus|weba)(\?.*)?$/i.test(lower)
  ) {
    return 'audio';
  }
  return 'image';
}

function normalizeAssetSource(asset: MediaAsset): MediaAsset {
  const mediaType = asset.mediaType || detectMediaType(asset.filename || asset.url);
  let sourceType = asset.sourceType;
  if (!sourceType) {
    if (asset.isPlaceholder || asset.url.startsWith('/temp/')) {
      sourceType = 'temp';
    } else if (asset.url.startsWith('http://') || asset.url.startsWith('https://')) {
      sourceType = 'link';
    } else {
      sourceType = 'upload';
    }
  }
  return { ...asset, mediaType, sourceType };
}

export function loadMediaAssets(): MediaAsset[] {
  const seedNormalized = SEED_MEDIA_ASSETS.map(normalizeAssetSource);
  if (typeof window === 'undefined') {
    return seedNormalized;
  }
  try {
    const raw = window.localStorage.getItem(MEDIA_STORAGE_KEY);
    if (!raw) return seedNormalized;
    const custom = JSON.parse(raw) as MediaAsset[];
    if (!Array.isArray(custom)) return seedNormalized;
    const seedIds = new Set(seedNormalized.map((m) => m.id));
    const filteredCustom = custom
      .filter((m) => m && m.id && !seedIds.has(m.id))
      .map(normalizeAssetSource);
    return [...filteredCustom, ...seedNormalized];
  } catch {
    return seedNormalized;
  }
}

export async function fetchMediaAssetsFromServer(): Promise<{
  serverStorageAvailable: boolean;
  assets: MediaAsset[];
}> {
  try {
    const res = await fetch(withBasePath('/api/media'), {
      cache: 'no-store',
      credentials: 'include',
    });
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
        assets: data.assets.map(normalizeAssetSource),
      };
    }
  } catch {
    // Fallback to browser LocalStorage
  }
  return { serverStorageAvailable: false, assets: loadMediaAssets() };
}

function buildAuthHeaders(token?: string | null, omitContentType = false): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'AAPWiki',
  };
  if (!omitContentType) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export async function uploadMediaAsset(input: {
  title: string;
  urlOrDataUrl?: string;
  file?: File;
  filename?: string;
  mimeType?: string;
  fileSizeBytes?: number;
  caption?: string;
  category: MediaAssetCategory;
  uploadedBy: string;
  token?: string | null;
  isAuthenticated?: boolean;
}): Promise<{ asset: MediaAsset | null; storedOnServer: boolean; error?: string }> {
  const rawUrl = input.urlOrDataUrl || '';
  const isDataUrl = rawUrl.startsWith('data:');
  const canUseServer = Boolean(input.token || input.isAuthenticated);
  const canTryLocalFallback =
    Boolean(rawUrl) &&
    (!isDataUrl || rawUrl.length <= 2 * 1024 * 1024);

  if (canUseServer && (input.file || isDataUrl)) {
    try {
      let res: Response;
      if (input.file) {
        const formData = new FormData();
        formData.append('file', input.file);
        formData.append('filename', input.filename || input.file.name);
        formData.append(
          'mimeType',
          input.mimeType || input.file.type || 'application/octet-stream'
        );
        formData.append('title', input.title);
        if (input.caption) {
          formData.append('caption', input.caption);
        }
        formData.append('category', input.category);

        res = await fetch(withBasePath('/api/media/upload'), {
          method: 'POST',
          credentials: 'include',
          headers: buildAuthHeaders(input.token, true),
          body: formData,
        });
      } else {
        const mimeMatch = rawUrl.match(/^data:([^;]+);base64,/i);
        const mimeType = input.mimeType || mimeMatch?.[1] || 'image/webp';
        const mType = detectMediaType(mimeType);
        const defaultExt = mType === 'video' ? 'mp4' : mType === 'audio' ? 'mp3' : 'webp';
        res = await fetch(withBasePath('/api/media/upload'), {
          method: 'POST',
          credentials: 'include',
          headers: buildAuthHeaders(input.token),
          body: JSON.stringify({
            filename: input.filename || `${input.title || 'upload'}.${defaultExt}`,
            mimeType,
            base64Payload: rawUrl,
            title: input.title,
            caption: input.caption,
            category: input.category,
          }),
        });
      }

      const data = (await res.json().catch(() => null)) as {
        asset?: MediaAsset;
        error?: string;
      } | null;
      if (res.ok && data?.asset) {
        return { asset: normalizeAssetSource(data.asset), storedOnServer: true };
      }

      const fallbackError =
        res.status === 413
          ? 'Datei zu groß fuer Server/Proxy-Limit (HTTP 413).'
          : data?.error || `Server-Upload fehlgeschlagen (HTTP ${res.status}).`;

      return {
        asset: canTryLocalFallback
          ? saveCustomMediaAsset({
              title: input.title,
              url: rawUrl,
              caption: input.caption,
              category: input.category,
              uploadedBy: input.uploadedBy,
              filename: input.filename,
              fileSizeBytes: input.fileSizeBytes,
            })
          : null,
        storedOnServer: false,
        error: fallbackError,
      };
    } catch {
      return {
        asset: canTryLocalFallback
          ? saveCustomMediaAsset({
              title: input.title,
              url: rawUrl,
              caption: input.caption,
              category: input.category,
              uploadedBy: input.uploadedBy,
              filename: input.filename,
              fileSizeBytes: input.fileSizeBytes,
            })
          : null,
        storedOnServer: false,
        error: 'Upload-Endpunkt nicht erreichbar (Netzwerk/Proxy-Fehler).',
      };
    }
  }

  if (!canTryLocalFallback) {
    return {
      asset: null,
      storedOnServer: false,
      error: canUseServer
        ? 'Keine gültigen Dateidaten für den Upload.'
        : 'Für Audio-/Video-Uploads bitte zuerst als Admin anmelden (Dateien sind zu groß für den Browser-Speicher).',
    };
  }

  const asset = saveCustomMediaAsset({
    title: input.title,
    url: rawUrl,
    caption: input.caption,
    category: input.category,
    uploadedBy: input.uploadedBy,
    filename: input.filename,
    fileSizeBytes: input.fileSizeBytes,
  });
  return {
    asset,
    storedOnServer: false,
    error: canUseServer ? undefined : 'Nicht angemeldet (nur lokal im Browser gespeichert).',
  };
}

export async function registerExternalMediaLinkOnServer(input: {
  url: string;
  title: string;
  caption?: string;
  category: MediaAssetCategory;
  uploadedBy: string;
  token?: string | null;
  isAuthenticated?: boolean;
}): Promise<{ asset: MediaAsset; storedOnServer: boolean; error?: string }> {
  const canUseServer = Boolean(input.token || input.isAuthenticated);
  if (canUseServer) {
    try {
      const res = await fetch(withBasePath('/api/media'), {
        method: 'POST',
        credentials: 'include',
        headers: buildAuthHeaders(input.token),
        body: JSON.stringify({
          action: 'add-link',
          url: input.url,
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
        return { asset: normalizeAssetSource(data.asset), storedOnServer: true };
      }
      if (data?.error) {
        return {
          asset: saveCustomMediaAsset({
            title: input.title,
            url: input.url,
            caption: input.caption,
            category: input.category,
            uploadedBy: input.uploadedBy,
            sourceType: 'link',
          }),
          storedOnServer: false,
          error: data.error,
        };
      }
    } catch {
      // Fall back to LocalStorage
    }
  }

  const asset = saveCustomMediaAsset({
    title: input.title,
    url: input.url,
    caption: input.caption,
    category: input.category,
    uploadedBy: input.uploadedBy,
    sourceType: 'link',
  });
  return { asset, storedOnServer: false };
}

export async function replaceMediaOnServer(input: {
  assetId?: string;
  targetUrl: string;
  filename: string;
  mimeType: string;
  base64Payload: string;
  title: string;
  caption?: string;
  category: MediaAssetCategory;
  token?: string | null;
}): Promise<{
  ok: boolean;
  asset?: MediaAsset;
  assets?: MediaAsset[];
  db?: WikiDatabase;
  error?: string;
}> {
  try {
    const res = await fetch(withBasePath('/api/media'), {
      method: 'POST',
      credentials: 'include',
      headers: buildAuthHeaders(input.token),
      body: JSON.stringify({
        action: 'replace-media',
        assetId: input.assetId,
        targetUrl: input.targetUrl,
        filename: input.filename,
        mimeType: input.mimeType,
        base64Payload: input.base64Payload,
        title: input.title,
        caption: input.caption,
        category: input.category,
      }),
    });
    const data = (await res.json().catch(() => null)) as {
      ok?: boolean;
      asset?: MediaAsset;
      assets?: MediaAsset[];
      db?: WikiDatabase;
      error?: string;
    } | null;
    if (!res.ok || !data?.ok || !data.asset) {
      return { ok: false, error: data?.error || 'Bild konnte nicht ersetzt werden.' };
    }
    return {
      ok: true,
      asset: normalizeAssetSource(data.asset),
      assets: data.assets?.map(normalizeAssetSource),
      db: data.db,
    };
  } catch {
    return { ok: false, error: 'Server nicht erreichbar.' };
  }
}

export async function replaceTempMediaOnServer(input: {
  targetUrl: string;
  filename: string;
  mimeType: string;
  base64Payload: string;
  title: string;
  caption?: string;
  category: MediaAssetCategory;
  token?: string | null;
}): Promise<{
  ok: boolean;
  asset?: MediaAsset;
  assets?: MediaAsset[];
  db?: WikiDatabase;
  error?: string;
}> {
  return replaceMediaOnServer(input);
}

export async function removeMediaAsset(
  id: string,
  token?: string | null,
  isAuthenticated?: boolean
): Promise<boolean> {
  if ((token || isAuthenticated) && (id.startsWith('media-disk-') || id.startsWith('media-link-'))) {
    try {
      const headers: Record<string, string> = { 'X-Requested-With': 'AAPWiki' };
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(
        withBasePath(`/api/media?id=${encodeURIComponent(id)}`),
        {
          method: 'DELETE',
          credentials: 'include',
          headers,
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
  sourceType?: 'temp' | 'upload' | 'link';
}): MediaAsset {
  const inferredType =
    asset.sourceType ||
    (asset.url.startsWith('http://') || asset.url.startsWith('https://') ? 'link' : 'upload');

  const resolvedFilename = asset.filename || `upload-${Date.now()}.webp`;
  const newAsset: MediaAsset = {
    id: `media-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    filename: resolvedFilename,
    url: asset.url,
    title: asset.title.trim() || 'Eigenes Medium',
    caption: asset.caption?.trim() || undefined,
    uploadedBy: asset.uploadedBy || 'Kollektiv-Mitglied',
    uploadedAt: new Date().toISOString(),
    fileSizeBytes: asset.fileSizeBytes,
    isPlaceholder: false,
    sourceType: inferredType,
    mediaType: detectMediaType(resolvedFilename || asset.url),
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
