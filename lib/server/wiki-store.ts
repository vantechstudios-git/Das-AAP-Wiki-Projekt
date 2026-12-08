import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { SEED_WIKI_DATA } from '@/lib/seed-data';
import { resolveSiteConfig } from '@/lib/site-config';
import {
  CredentialStoreFile,
  exportAuthCredentialsBackup,
  importAuthCredentialsBackup,
} from '@/lib/server/auth-store';
import { MediaAsset, MediaAssetCategory, SEED_MEDIA_ASSETS } from '@/types/media';
import { HotspotMap, WikiDatabase, WikiPage } from '@/types/wiki';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const WIKI_DB_PATH = path.resolve(DATA_DIR, 'wiki-db.json');
const MEDIA_INDEX_PATH = path.resolve(DATA_DIR, 'media-index.json');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');

const MAX_UPLOAD_BYTES = 48 * 1024 * 1024; // 48 MB

const MIME_EXTENSION_MAP: Record<string, string> = {
  // Images
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
  // Videos
  'video/mp4': 'mp4',
  'video/x-m4v': 'm4v',
  'video/webm': 'webm',
  'video/ogg': 'ogv',
  'video/quicktime': 'mov',
  'video/x-matroska': 'mkv',
  // Audio
  'audio/mpeg': 'mp3',
  'audio/x-mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/ogg': 'ogg',
  'audio/opus': 'opus',
  'audio/webm': 'weba',
  'audio/wav': 'wav',
  'audio/wave': 'wav',
  'audio/x-wav': 'wav',
  'audio/aac': 'aac',
  'audio/mp4': 'm4a',
  'audio/mp4a-latm': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/flac': 'flac',
  'audio/x-flac': 'flac',
};

const EXT_MIME_MAP: Record<string, string> = {
  // Images
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  // Videos
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.webm': 'video/webm',
  '.ogv': 'video/ogg',
  '.mov': 'video/quicktime',
  '.mkv': 'video/x-matroska',
  // Audio
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.opus': 'audio/opus',
  '.weba': 'audio/webm',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.flac': 'audio/flac',
};

export function detectMediaType(
  filenameOrExtOrMime: string
): 'image' | 'video' | 'audio' {
  const str = filenameOrExtOrMime.toLowerCase();
  if (
    str.startsWith('video/') ||
    str.endsWith('.mp4') ||
    str.endsWith('.m4v') ||
    str.endsWith('.webm') ||
    str.endsWith('.ogv') ||
    str.endsWith('.mov') ||
    str.endsWith('.mkv') ||
    str === 'mp4' ||
    str === 'm4v' ||
    str === 'webm' ||
    str === 'ogv' ||
    str === 'mov' ||
    str === 'mkv'
  ) {
    return 'video';
  }
  if (
    str.startsWith('audio/') ||
    str.endsWith('.mp3') ||
    str.endsWith('.ogg') ||
    str.endsWith('.opus') ||
    str.endsWith('.weba') ||
    str.endsWith('.wav') ||
    str.endsWith('.m4a') ||
    str.endsWith('.aac') ||
    str.endsWith('.flac') ||
    str === 'mp3' ||
    str === 'ogg' ||
    str === 'opus' ||
    str === 'weba' ||
    str === 'wav' ||
    str === 'm4a' ||
    str === 'aac' ||
    str === 'flac'
  ) {
    return 'audio';
  }
  return 'image';
}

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
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o775 });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true, mode: 0o775 });
  }
}

const DEFAULT_OVERWORLD_MAP: HotspotMap = {
  id: 'map-oberwelt',
  title: 'Oberwelt - Bad Vöslau & Umgebung',
  description:
    'Die oberirdischen Schauplätze rund um Bad Vöslau, Wien und die angrenzenden Schicksalsorte des AAP-Universums.',
  imageUrl: '/temp/temp-aap-hero.svg',
  realm: 'overworld',
  spots: [
    {
      id: 'spot-over-flexer',
      x: 34,
      y: 44,
      label: 'Bad Vöslau Kurpark & Straßen',
      summary: 'Schauplatz zahlreicher Auseinandersetzungen rund um Der Flexer und Lu Yeet.',
      targetSlug: 'der-flexer',
      kind: 'Oberwelt-Zone',
    },
    {
      id: 'spot-over-schwitzer',
      x: 68,
      y: 36,
      label: 'Grenze zum Schwitzerreich',
      summary: 'Übergangszone in den satirisch-epischen Außenbezirk der AAP-Welt.',
      targetSlug: 'schwitzerreich',
      kind: 'Gebiet',
    },
  ],
  updatedAt: '2026-12-01T12:00:00Z',
};

function ensureRealmMaps(maps: HotspotMap[]): HotspotMap[] {
  const normalized = maps.map((m) => ({
    ...m,
    realm:
      m.realm ||
      (m.id.includes('oberwelt') || m.title.toLowerCase().includes('oberwelt')
        ? ('overworld' as const)
        : ('underworld' as const)),
  }));

  const hasOverworld = normalized.some((m) => m.realm === 'overworld');
  const hasUnderworld = normalized.some((m) => m.realm === 'underworld');

  const result: HotspotMap[] = [...normalized];
  if (!hasOverworld) {
    result.unshift(DEFAULT_OVERWORLD_MAP);
  }
  if (!hasUnderworld && SEED_WIKI_DATA.hotspotMaps[0]) {
    result.push({ ...SEED_WIKI_DATA.hotspotMaps[0], realm: 'underworld' });
  }
  return result;
}

function normalizeDatabase(rawDb: WikiDatabase): WikiDatabase {
  const baseMaps = Array.isArray(rawDb.hotspotMaps)
    ? rawDb.hotspotMaps
    : SEED_WIKI_DATA.hotspotMaps;

  return {
    ...rawDb,
    pages: Array.isArray(rawDb.pages) ? rawDb.pages : SEED_WIKI_DATA.pages,
    categories: Array.isArray(rawDb.categories)
      ? rawDb.categories
      : SEED_WIKI_DATA.categories,
    hotspotMaps: ensureRealmMaps(baseMaps),
    timelines:
      Array.isArray(rawDb.timelines) && rawDb.timelines.length > 0
        ? rawDb.timelines
        : SEED_WIKI_DATA.timelines,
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

export function togglePageFlame(input: {
  slug: string;
  voterKey: string;
}): { ok: true; slug: string; flames: number; flamedBy: string[]; hasFlamed: boolean } | { ok: false; statusCode: number; error: string } {
  const db = loadServerWikiDatabase();
  const idx = db.pages.findIndex((p) => p.slug === input.slug);
  if (idx === -1) {
    return { ok: false, statusCode: 404, error: 'Wiki-Seite nicht gefunden.' };
  }

  const page = db.pages[idx];
  const currentFlamedBy = Array.isArray(page.flamedBy) ? [...page.flamedBy] : [];
  const existingIdx = currentFlamedBy.indexOf(input.voterKey);
  let nextFlames = typeof page.flames === 'number' ? page.flames : 0;
  let hasFlamed = false;

  if (existingIdx >= 0) {
    currentFlamedBy.splice(existingIdx, 1);
    nextFlames = Math.max(0, nextFlames - 1);
    hasFlamed = false;
  } else {
    currentFlamedBy.push(input.voterKey);
    nextFlames += 1;
    hasFlamed = true;
  }

  const updatedPage: WikiPage = {
    ...page,
    flames: nextFlames,
    flamedBy: currentFlamedBy,
  };

  const nextPages = [...db.pages];
  nextPages[idx] = updatedPage;
  saveServerWikiDatabase({ ...db, pages: nextPages });

  return {
    ok: true,
    slug: input.slug,
    flames: nextFlames,
    flamedBy: currentFlamedBy,
    hasFlamed,
  };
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
        globalWikiState.__aapMediaIndexCache = parsed.map((item) => ({
          ...item,
          sourceType:
            item.sourceType ||
            (item.isPlaceholder
              ? 'temp'
              : item.url.startsWith('http://') || item.url.startsWith('https://')
                ? 'link'
                : 'upload'),
        }));
        return globalWikiState.__aapMediaIndexCache;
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
  const replacedTempUrls = new Set(
    physical.flatMap((m) => (m.tags || []).filter((t) => t.startsWith('replaces:')).map((t) => t.slice(9)))
  );
  const seedItems: MediaAsset[] = SEED_MEDIA_ASSETS.filter(
    (m) => !physicalIds.has(m.id) && !replacedTempUrls.has(m.url)
  ).map((m) => ({
    ...m,
    sourceType: 'temp',
  }));
  return [...physical, ...seedItems];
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

function resolveUploadExtension(mimeType: string, filename: string): string | null {
  const normalizedMime = mimeType.split(';')[0].trim().toLowerCase();
  if (normalizedMime && normalizedMime !== 'application/octet-stream') {
    const byMime = MIME_EXTENSION_MAP[normalizedMime];
    if (byMime) return byMime;
  }
  const extWithDot = path.extname(filename || '').toLowerCase();
  if (extWithDot && EXT_MIME_MAP[extWithDot]) {
    return extWithDot.slice(1);
  }
  return null;
}

export function savePhysicalMediaBuffer(input: {
  filename: string;
  mimeType: string;
  buffer: Buffer;
  title: string;
  caption?: string;
  category: MediaAssetCategory;
  uploadedBy: string;
  extraTags?: string[];
}): { ok: true; asset: MediaAsset } | { ok: false; statusCode: number; error: string } {
  const ext = resolveUploadExtension(input.mimeType, input.filename);
  if (!ext) {
    return {
      ok: false,
      statusCode: 400,
      error:
        'Dateityp nicht unterstützt (Erlaubt: PNG, JPG, WebP, GIF, SVG, MP4, M4V, WebM, MOV, MKV, MP3, WAV, OGG, OPUS, M4A, AAC, FLAC).',
    };
  }

  if (input.buffer.length === 0 || input.buffer.length > MAX_UPLOAD_BYTES) {
    return {
      ok: false,
      statusCode: 400,
      error: 'Datei ist leer oder überschreitet das 48-MB-Limit.',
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
  fs.writeFileSync(targetFile, input.buffer, { mode: 0o664 });

  const detected = detectMediaType(`.${ext}`);

  const asset: MediaAsset = {
    id: `media-disk-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    filename: storedFilename,
    url: `/api/media/file/${encodeURIComponent(storedFilename)}`,
    title: input.title.trim() || safeSlug,
    caption: input.caption?.trim() || undefined,
    uploadedBy: input.uploadedBy || 'Admin',
    uploadedAt: new Date().toISOString(),
    fileSizeBytes: input.buffer.length,
    isPlaceholder: false,
    sourceType: 'upload',
    mediaType: detected,
    category: input.category || 'misc',
    tags: [
      'Lokal/Server gespeichert',
      detected === 'video' ? 'Video' : detected === 'audio' ? 'Audio' : 'Bild',
      ...(input.extraTags || []),
    ],
  };

  const current = loadPhysicalMediaIndex();
  savePhysicalMediaIndex([asset, ...current]);
  return { ok: true, asset };
}

export function savePhysicalImageUpload(input: {
  filename: string;
  mimeType: string;
  base64Payload: string;
  title: string;
  caption?: string;
  category: MediaAssetCategory;
  uploadedBy: string;
  extraTags?: string[];
}): { ok: true; asset: MediaAsset } | { ok: false; statusCode: number; error: string } {
  const strippedBase64 = input.base64Payload.includes(',')
    ? input.base64Payload.split(',')[1]
    : input.base64Payload;

  let buffer: Buffer;
  try {
    buffer = Buffer.from(strippedBase64.trim(), 'base64');
  } catch {
    return { ok: false, statusCode: 400, error: 'Ungültige Dateidaten.' };
  }

  return savePhysicalMediaBuffer({
    filename: input.filename,
    mimeType: input.mimeType,
    buffer,
    title: input.title,
    caption: input.caption,
    category: input.category,
    uploadedBy: input.uploadedBy,
    extraTags: input.extraTags,
  });
}

export function registerExternalMediaLink(input: {
  url: string;
  title: string;
  caption?: string;
  category: MediaAssetCategory;
  uploadedBy: string;
}): { ok: true; asset: MediaAsset } | { ok: false; statusCode: number; error: string } {
  const rawUrl = input.url.trim();
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { ok: false, statusCode: 400, error: 'Bitte eine gültige http(s)-Bild-URL angeben.' };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, statusCode: 400, error: 'Nur http:// oder https:// Bild-Links sind erlaubt.' };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '::1' ||
    hostname.startsWith('169.254.') ||
    hostname.startsWith('10.') ||
    hostname.startsWith('192.168.')
  ) {
    return { ok: false, statusCode: 400, error: 'Interne Netzwerk-URLs sind nicht zulässig.' };
  }

  const current = loadPhysicalMediaIndex();
  const existing = current.find((m) => m.url === rawUrl);
  if (existing) {
    return { ok: true, asset: existing };
  }

  const detected = detectMediaType(rawUrl);

  const asset: MediaAsset = {
    id: `media-link-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    filename: sanitizeBaseName(parsed.pathname.split('/').pop() || input.title || 'link-image'),
    url: rawUrl,
    title: input.title.trim() || parsed.hostname,
    caption: input.caption?.trim() || undefined,
    uploadedBy: input.uploadedBy || 'Admin',
    uploadedAt: new Date().toISOString(),
    isPlaceholder: false,
    sourceType: 'link',
    mediaType: detected,
    category: input.category || 'misc',
    tags: [
      'Externer Link',
      detected === 'video' ? 'Video' : detected === 'audio' ? 'Audio' : 'Bild',
    ],
  };

  savePhysicalMediaIndex([asset, ...current]);
  return { ok: true, asset };
}

export function replaceImageUrlAcrossDatabase(oldUrl: string, newUrl: string): WikiDatabase {
  const db = loadServerWikiDatabase();
  const nextPages = db.pages.map((page) => ({
    ...page,
    featuredImage: page.featuredImage === oldUrl ? newUrl : page.featuredImage,
    background:
      page.background?.imageUrl === oldUrl
        ? { ...page.background, imageUrl: newUrl }
        : page.background,
    blocks: page.blocks.map((block) => {
      if (block.type === 'image' && block.url === oldUrl) {
        return { ...block, url: newUrl };
      }
      if (block.type === 'infobox') {
        return {
          ...block,
          tabs: block.tabs.map((t) => (t.imageUrl === oldUrl ? { ...t, imageUrl: newUrl } : t)),
        };
      }
      if (block.type === 'gallery') {
        return {
          ...block,
          items: block.items.map((item) => (item.url === oldUrl ? { ...item, url: newUrl } : item)),
        };
      }
      if (block.type === 'hotspot_map' && block.customMap?.imageUrl === oldUrl) {
        return {
          ...block,
          customMap: { ...block.customMap, imageUrl: newUrl },
        };
      }
      if (block.type === 'timeline') {
        return {
          ...block,
          entries: block.entries.map((en) =>
            en.imageUrl === oldUrl ? { ...en, imageUrl: newUrl } : en
          ),
        };
      }
      return block;
    }),
  }));

  const nextMaps = db.hotspotMaps.map((m) =>
    m.imageUrl === oldUrl ? { ...m, imageUrl: newUrl, updatedAt: new Date().toISOString() } : m
  );

  const nextTimelines = db.timelines?.map((tl) => ({
    ...tl,
    entries: tl.entries.map((en) =>
      en.imageUrl === oldUrl ? { ...en, imageUrl: newUrl } : en
    ),
  }));

  const nextSiteConfig = db.siteConfig
    ? {
        ...db.siteConfig,
        heroBackdropUrl:
          db.siteConfig.heroBackdropUrl === oldUrl ? newUrl : db.siteConfig.heroBackdropUrl,
        ringWorks: db.siteConfig.ringWorks?.map((w) =>
          w.image === oldUrl ? { ...w, image: newUrl } : w
        ),
      }
    : undefined;

  return saveServerWikiDatabase({
    ...db,
    pages: nextPages,
    hotspotMaps: nextMaps,
    timelines: nextTimelines,
    siteConfig: nextSiteConfig,
  });
}

export function deletePhysicalMediaAsset(assetId: string): boolean {
  const current = loadPhysicalMediaIndex();
  const target = current.find((m) => m.id === assetId);
  if (!target) return false;

  if (target.sourceType !== 'link' && target.filename && /^[a-zA-Z0-9._-]+$/.test(target.filename)) {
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

export function getPhysicalMediaFileInfo(filename: string): {
  filePath: string;
  size: number;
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
  const stat = fs.statSync(safePath);
  if (!stat.isFile()) {
    return null;
  }
  return {
    filePath: safePath,
    size: stat.size,
    contentType,
    isSvg: ext === '.svg',
  };
}

export function readPhysicalMediaFile(filename: string): {
  buffer: Buffer;
  contentType: string;
  isSvg: boolean;
} | null {
  const info = getPhysicalMediaFileInfo(filename);
  if (!info) return null;
  const buffer = fs.readFileSync(info.filePath);
  return {
    buffer,
    contentType: info.contentType,
    isSvg: info.isSvg,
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

export function replaceMediaAssetOnServer(input: {
  assetId?: string;
  targetUrl: string;
  filename: string;
  mimeType: string;
  base64Payload: string;
  title: string;
  caption?: string;
  category: MediaAssetCategory;
  uploadedBy: string;
}):
  | { ok: true; asset: MediaAsset; assets: MediaAsset[]; db: WikiDatabase }
  | { ok: false; statusCode: number; error: string } {
  const currentIndex = loadPhysicalMediaIndex();
  const previousAsset = currentIndex.find(
    (m) => (input.assetId && m.id === input.assetId) || m.url === input.targetUrl
  );

  const carriedReplacesTags = (previousAsset?.tags || []).filter((t) =>
    t.startsWith('replaces:')
  );
  const extraTags = [...carriedReplacesTags];
  if (input.targetUrl.startsWith('/temp/')) {
    const tag = `replaces:${input.targetUrl}`;
    if (!extraTags.includes(tag)) {
      extraTags.push(tag);
    }
  }

  const uploadRes = savePhysicalImageUpload({
    filename: input.filename,
    mimeType: input.mimeType,
    base64Payload: input.base64Payload,
    title: input.title || previousAsset?.title || 'Ersetztes Medium',
    caption: input.caption ?? previousAsset?.caption,
    category: input.category || previousAsset?.category || 'misc',
    uploadedBy: input.uploadedBy || 'Admin',
    extraTags,
  });

  if (!uploadRes.ok) {
    return uploadRes;
  }

  if (previousAsset) {
    if (
      previousAsset.sourceType !== 'link' &&
      previousAsset.filename &&
      /^[a-zA-Z0-9._-]+$/.test(previousAsset.filename)
    ) {
      try {
        const oldFilePath = assertInsideDir(
          path.resolve(UPLOADS_DIR, previousAsset.filename),
          UPLOADS_DIR
        );
        if (fs.existsSync(oldFilePath)) {
          fs.unlinkSync(oldFilePath);
        }
      } catch {
        // Ignore old file deletion error
      }
    }
    const latestIndex = loadPhysicalMediaIndex();
    savePhysicalMediaIndex(latestIndex.filter((m) => m.id !== previousAsset.id));
  }

  const updatedDb = replaceImageUrlAcrossDatabase(input.targetUrl, uploadRes.asset.url);
  return {
    ok: true,
    asset: uploadRes.asset,
    assets: listAllMediaAssets(),
    db: updatedDb,
  };
}

export interface FullBackupMediaFile {
  filename: string;
  mimeType: string;
  base64: string;
}

export interface FullWikiBackupBundle {
  format: 'aap-wiki-full-backup-v1';
  exportedAt: string;
  db: WikiDatabase;
  mediaIndex: MediaAsset[];
  mediaFiles: FullBackupMediaFile[];
  authCredentials: CredentialStoreFile;
}

const MAX_BACKUP_MEDIA_FILES = 500;

export function exportFullBackupBundle(): FullWikiBackupBundle {
  const db = loadServerWikiDatabase();
  const mediaIndex = loadPhysicalMediaIndex();
  const mediaFiles: FullBackupMediaFile[] = [];

  try {
    if (fs.existsSync(UPLOADS_DIR)) {
      const entries = fs.readdirSync(UPLOADS_DIR);
      for (const entryName of entries) {
        if (mediaFiles.length >= MAX_BACKUP_MEDIA_FILES) break;
        if (!/^[a-zA-Z0-9._-]+$/.test(entryName)) continue;
        const ext = path.extname(entryName).toLowerCase();
        const mimeType = EXT_MIME_MAP[ext];
        if (!mimeType) continue;
        const safePath = assertInsideDir(path.resolve(UPLOADS_DIR, entryName), UPLOADS_DIR);
        const stat = fs.statSync(safePath);
        if (!stat.isFile() || stat.size <= 0 || stat.size > MAX_UPLOAD_BYTES) continue;
        const buffer = fs.readFileSync(safePath);
        mediaFiles.push({
          filename: entryName,
          mimeType,
          base64: buffer.toString('base64'),
        });
      }
    }
  } catch {
    // Continue with whatever files were readable
  }

  return {
    format: 'aap-wiki-full-backup-v1',
    exportedAt: new Date().toISOString(),
    db,
    mediaIndex,
    mediaFiles,
    authCredentials: exportAuthCredentialsBackup(),
  };
}

export function importFullBackupBundle(
  payload: unknown
):
  | {
      ok: true;
      db: WikiDatabase;
      importedMediaCount: number;
      importedAccountsCount: number;
      format: 'full' | 'legacy-db';
    }
  | { ok: false; statusCode: number; error: string } {
  if (!payload || typeof payload !== 'object') {
    return { ok: false, statusCode: 400, error: 'Ungültiges Backup-JSON-Format.' };
  }

  const candidate = payload as Partial<FullWikiBackupBundle> & Partial<WikiDatabase>;

  if (candidate.format === 'aap-wiki-full-backup-v1') {
    if (
      !candidate.db ||
      !Array.isArray(candidate.db.pages) ||
      !Array.isArray(candidate.db.categories)
    ) {
      return {
        ok: false,
        statusCode: 400,
        error: 'Wiki-Datenbank im Voll-Backup fehlt oder ist beschädigt.',
      };
    }

    if (candidate.authCredentials !== undefined) {
      const authRes = importAuthCredentialsBackup(candidate.authCredentials);
      if (!authRes.ok) {
        return { ok: false, statusCode: 400, error: authRes.error };
      }
    }

    let importedMediaCount = 0;
    if (Array.isArray(candidate.mediaFiles)) {
      if (candidate.mediaFiles.length > MAX_BACKUP_MEDIA_FILES) {
        return {
          ok: false,
          statusCode: 400,
          error: `Backup überschreitet das Limit von ${MAX_BACKUP_MEDIA_FILES} Mediendateien.`,
        };
      }
      ensureDirectories();
      for (const item of candidate.mediaFiles) {
        if (!item || typeof item !== 'object') continue;
        const filename = typeof item.filename === 'string' ? item.filename.trim() : '';
        const base64 = typeof item.base64 === 'string' ? item.base64 : '';
        if (!/^[a-zA-Z0-9._-]+$/.test(filename)) continue;
        const ext = path.extname(filename).toLowerCase();
        if (!EXT_MIME_MAP[ext]) continue;

        const cleanB64 = base64.includes(',') ? base64.split(',')[1] : base64;
        let buffer: Buffer;
        try {
          buffer = Buffer.from(cleanB64.trim(), 'base64');
        } catch {
          continue;
        }
        if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) continue;

        const targetPath = assertInsideDir(path.resolve(UPLOADS_DIR, filename), UPLOADS_DIR);
        fs.writeFileSync(targetPath, buffer, { mode: 0o664 });
        importedMediaCount += 1;
      }
    }

    if (Array.isArray(candidate.mediaIndex)) {
      const validAssets: MediaAsset[] = candidate.mediaIndex.filter(
        (m): m is MediaAsset =>
          Boolean(
            m &&
              typeof m === 'object' &&
              typeof m.id === 'string' &&
              typeof m.url === 'string' &&
              typeof m.filename === 'string'
          )
      );
      savePhysicalMediaIndex(validAssets);
    }

    const savedDb = saveServerWikiDatabase(candidate.db);
    const importedAccountsCount =
      candidate.authCredentials &&
      typeof candidate.authCredentials === 'object' &&
      candidate.authCredentials.credentials
        ? Object.keys(candidate.authCredentials.credentials).length
        : 0;

    return {
      ok: true,
      db: savedDb,
      importedMediaCount,
      importedAccountsCount,
      format: 'full',
    };
  }

  if (Array.isArray(candidate.pages) && Array.isArray(candidate.categories)) {
    const savedDb = saveServerWikiDatabase(candidate as WikiDatabase);
    return {
      ok: true,
      db: savedDb,
      importedMediaCount: 0,
      importedAccountsCount: 0,
      format: 'legacy-db',
    };
  }

  return {
    ok: false,
    statusCode: 400,
    error: 'Die Datei ist weder ein AAP-Voll-Backup noch ein gültiges Wiki-Datenbank-JSON.',
  };
}
