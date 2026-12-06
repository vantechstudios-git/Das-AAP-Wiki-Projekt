import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { SEED_WIKI_DATA } from '@/lib/seed-data';
import { resolveSiteConfig } from '@/lib/site-config';
import { MediaAsset, MediaAssetCategory, SEED_MEDIA_ASSETS } from '@/types/media';
import { WikiDatabase } from '@/types/wiki';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const WIKI_DB_PATH = path.resolve(DATA_DIR, 'wiki-db.json');
const MEDIA_INDEX_PATH = path.resolve(DATA_DIR, 'media-index.json');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB

const MIME_EXTENSION_MAP: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
};

const EXT_MIME_MAP: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
};

export interface ServerStorageStats {
  dataDirLabel: string;
  uploadsDirLabel: string;
  wikiFileExists: boolean;
  wikiFileBytes: number;
  physicalMediaCount: number;
  physicalMediaBytes: number;
  seedMediaCount: number;
  pageCount: number;
}

const globalWikiState = globalThis as typeof globalThis & {
  __aapWikiDbCache?: WikiDatabase;
  __aapMediaIndexCache?: MediaAsset[];
};

function assertInsideDir(targetPath: string, baseDir: string): string {
  const resolved = path.resolve(targetPath);
  if (!resolved.startsWith(baseDir + path.sep)) {
    throw new Error('Ungültiger Dateipfad.');
  }
  return resolved;
}

function ensureDirectories(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o750 });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true, mode: 0o750 });
  }
}

function normalizeDatabase(rawDb: WikiDatabase): WikiDatabase {
  return {
    ...rawDb,
    pages: Array.isArray(rawDb.pages) ? rawDb.pages : SEED_WIKI_DATA.pages,
    categories: Array.isArray(rawDb.categories)
      ? rawDb.categories
      : SEED_WIKI_DATA.categories,
    hotspotMaps: Array.isArray(rawDb.hotspotMaps)
      ? rawDb.hotspotMaps
      : SEED_WIKI_DATA.hotspotMaps,
    relations: Array.isArray(rawDb.relations)
      ? rawDb.relations
      : SEED_WIKI_DATA.relations,
    templates: Array.isArray(rawDb.templates)
      ? rawDb.templates
      : SEED_WIKI_DATA.templates,
    siteConfig: resolveSiteConfig(rawDb.siteConfig),
  };
}

export function loadServerWikiDatabase(): WikiDatabase {
  if (globalWikiState.__aapWikiDbCache) {
    return globalWikiState.__aapWikiDbCache;
  }

  const safePath = assertInsideDir(WIKI_DB_PATH, DATA_DIR);
  try {
    if (fs.existsSync(safePath)) {
      const raw = fs.readFileSync(safePath, 'utf8');
      const parsed = JSON.parse(raw) as WikiDatabase;
      if (parsed && Array.isArray(parsed.pages)) {
        const normalized = normalizeDatabase(parsed);
        globalWikiState.__aapWikiDbCache = normalized;
        return normalized;
      }
    }
  } catch {
    // Fallback to seed data
  }

  const seeded = normalizeDatabase(structuredClone(SEED_WIKI_DATA));
  globalWikiState.__aapWikiDbCache = seeded;
  return seeded;
}

export function saveServerWikiDatabase(nextDb: WikiDatabase): WikiDatabase {
  const normalized = normalizeDatabase(nextDb);
  globalWikiState.__aapWikiDbCache = normalized;

  const safePath = assertInsideDir(WIKI_DB_PATH, DATA_DIR);
  try {
    ensureDirectories();
    const tmpPath = assertInsideDir(
      path.resolve(DATA_DIR, `wiki-db.${crypto.randomBytes(6).toString('hex')}.tmp`),
      DATA_DIR
    );
    fs.writeFileSync(tmpPath, JSON.stringify(normalized, null, 2), {
      encoding: 'utf8',
      mode: 0o600,
    });
    fs.renameSync(tmpPath, safePath);
  } catch {
    // Keep in-memory cache functional if disk is read-only
  }

  return normalized;
}

export function loadPhysicalMediaIndex(): MediaAsset[] {
  if (globalWikiState.__aapMediaIndexCache) {
    return globalWikiState.__aapMediaIndexCache;
  }

  const safePath = assertInsideDir(MEDIA_INDEX_PATH, DATA_DIR);
  try {
    if (fs.existsSync(safePath)) {
      const raw = fs.readFileSync(safePath, 'utf8');
      const parsed = JSON.parse(raw) as MediaAsset[];
      if (Array.isArray(parsed)) {
        globalWikiState.__aapMediaIndexCache = parsed;
        return parsed;
      }
    }
  } catch {
    // Fallback to empty custom index
  }

  globalWikiState.__aapMediaIndexCache = [];
  return [];
}

function savePhysicalMediaIndex(items: MediaAsset[]): void {
  globalWikiState.__aapMediaIndexCache = items;
  const safePath = assertInsideDir(MEDIA_INDEX_PATH, DATA_DIR);
  try {
    ensureDirectories();
    const tmpPath = assertInsideDir(
      path.resolve(DATA_DIR, `media-index.${crypto.randomBytes(6).toString('hex')}.tmp`),
      DATA_DIR
    );
    fs.writeFileSync(tmpPath, JSON.stringify(items, null, 2), {
      encoding: 'utf8',
      mode: 0o600,
    });
    fs.renameSync(tmpPath, safePath);
  } catch {
    // Keep cache functional
  }
}

export function listAllMediaAssets(): MediaAsset[] {
  const physical = loadPhysicalMediaIndex();
  const physicalIds = new Set(physical.map((m) => m.id));
  return [...physical, ...SEED_MEDIA_ASSETS.filter((m) => !physicalIds.has(m.id))];
}

function sanitizeBaseName(name: string): string {
  const base = name.replace(/\.[^.]+$/, '').toLowerCase();
  const clean = base
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return clean || 'aap-asset';
}

export function savePhysicalImageUpload(input: {
  filename: string;
  mimeType: string;
  base64Payload: string;
  title: string;
  caption?: string;
  category: MediaAssetCategory;
  uploadedBy: string;
}): { ok: true; asset: MediaAsset } | { ok: false; statusCode: number; error: string } {
  const ext = MIME_EXTENSION_MAP[input.mimeType.toLowerCase()];
  if (!ext) {
    return {
      ok: false,
      statusCode: 400,
      error: 'Nur PNG, JPG, WebP, GIF oder SVG Bilder werden unterstützt.',
    };
  }

  const strippedBase64 = input.base64Payload.includes(',')
    ? input.base64Payload.split(',')[1]
    : input.base64Payload;

  let buffer: Buffer;
  try {
    buffer = Buffer.from(strippedBase64.trim(), 'base64');
  } catch {
    return { ok: false, statusCode: 400, error: 'Ungültige Bilddaten.' };
  }

  if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
    return {
      ok: false,
      statusCode: 400,
      error: 'Bilddatei ist leer oder überschreitet das 4-MB-Limit.',
    };
  }

  const safeSlug = sanitizeBaseName(input.filename || input.title);
  const storedFilename = `${Date.now().toString(36)}-${crypto
    .randomBytes(3)
    .toString('hex')}-${safeSlug}.${ext}`;

  const targetFile = assertInsideDir(
    path.resolve(UPLOADS_DIR, storedFilename),
    UPLOADS_DIR
  );

  ensureDirectories();
  fs.writeFileSync(targetFile, buffer, { mode: 0o640 });

  const asset: MediaAsset = {
    id: `media-disk-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    filename: storedFilename,
    url: `/api/media/file/${encodeURIComponent(storedFilename)}`,
    title: input.title.trim() || safeSlug,
    caption: input.caption?.trim() || undefined,
    uploadedBy: input.uploadedBy || 'Admin',
    uploadedAt: new Date().toISOString(),
    fileSizeBytes: buffer.length,
    isPlaceholder: false,
    category: input.category || 'misc',
    tags: ['Lokal/Server gespeichert'],
  };

  const current = loadPhysicalMediaIndex();
  savePhysicalMediaIndex([asset, ...current]);
  return { ok: true, asset };
}

export function deletePhysicalMediaAsset(assetId: string): boolean {
  const current = loadPhysicalMediaIndex();
  const target = current.find((m) => m.id === assetId);
  if (!target) return false;

  if (target.filename && /^[a-zA-Z0-9._-]+$/.test(target.filename)) {
    try {
      const filePath = assertInsideDir(
        path.resolve(UPLOADS_DIR, target.filename),
        UPLOADS_DIR
      );
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch {
      // Ignore file unlink failure
    }
  }

  savePhysicalMediaIndex(current.filter((m) => m.id !== assetId));
  return true;
}

export function readPhysicalMediaFile(filename: string): {
  buffer: Buffer;
  contentType: string;
  isSvg: boolean;
} | null {
  if (!/^[a-zA-Z0-9._-]+$/.test(filename)) {
    return null;
  }
  const safePath = assertInsideDir(path.resolve(UPLOADS_DIR, filename), UPLOADS_DIR);
  if (!fs.existsSync(safePath)) {
    return null;
  }
  const ext = path.extname(filename).toLowerCase();
  const contentType = EXT_MIME_MAP[ext];
  if (!contentType) {
    return null;
  }
  const buffer = fs.readFileSync(safePath);
  return {
    buffer,
    contentType,
    isSvg: ext === '.svg',
  };
}

export function getServerStorageStats(): ServerStorageStats {
  const db = loadServerWikiDatabase();
  const physicalMedia = loadPhysicalMediaIndex();
  let wikiFileExists = false;
  let wikiFileBytes = 0;

  try {
    if (fs.existsSync(WIKI_DB_PATH)) {
      wikiFileExists = true;
      wikiFileBytes = fs.statSync(WIKI_DB_PATH).size;
    }
  } catch {
    // Ignore stat errors
  }

  const physicalMediaBytes = physicalMedia.reduce(
    (sum, item) => sum + (item.fileSizeBytes || 0),
    0
  );

  return {
    dataDirLabel: 'data/wiki-db.json',
    uploadsDirLabel: 'data/uploads/',
    wikiFileExists,
    wikiFileBytes,
    physicalMediaCount: physicalMedia.length,
    physicalMediaBytes,
    seedMediaCount: SEED_MEDIA_ASSETS.length,
    pageCount: db.pages.length,
  };
}
