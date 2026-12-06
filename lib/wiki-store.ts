import fs from 'node:fs/promises';
import path from 'node:path';
import { SEED_WIKI_DATA } from './seed-data';
import { WikiDatabase } from '@/types/wiki';

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'wiki-db.json');

const LEGACY_IMAGE_MAP: Record<string, string> = {
  '/images/rodriguez_main_1796519038173.jpg': '/temp/temp-rodriguez-haupt.svg',
  '/images/rodriguez_ura_1796519038591.jpg': '/temp/temp-rodriguez-ura.svg',
  '/images/aap_hero_showcase_1796519040345.jpg': '/temp/temp-aap-hero.svg',
  '/images/world_map_bad_voslau_1796519039837.jpg': '/temp/temp-bad-voslau-map.svg',
  '/images/poster_der_flexer_1796519040339.jpg': '/temp/temp-der-flexer.svg',
  '/images/poster_jason_black_1796519041405.jpg': '/temp/temp-jason-black.svg',
};

function migrateLegacyImageUrls(rawJson: string): { text: string; changed: boolean } {
  let text = rawJson;
  let changed = false;
  for (const [oldUrl, newUrl] of Object.entries(LEGACY_IMAGE_MAP)) {
    if (text.includes(oldUrl)) {
      text = text.split(oldUrl).join(newUrl);
      changed = true;
    }
  }
  return { text, changed };
}

export async function readWikiDatabase(): Promise<WikiDatabase> {
  if (process.env.STATIC_EXPORT === 'true') {
    return structuredClone(SEED_WIKI_DATA);
  }
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const raw = await fs.readFile(DB_PATH, 'utf-8');
    const { text, changed } = migrateLegacyImageUrls(raw);
    const parsed = JSON.parse(text) as WikiDatabase;
    if (!parsed || !Array.isArray(parsed.pages)) {
      throw new Error('Invalid database structure');
    }
    if (changed) {
      await writeWikiDatabase(parsed);
    }
    return parsed;
  } catch {
    await writeWikiDatabase(SEED_WIKI_DATA);
    return structuredClone(SEED_WIKI_DATA);
  }
}

export async function writeWikiDatabase(db: WikiDatabase): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tempPath = `${DB_PATH}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(db, null, 2), 'utf-8');
  await fs.rename(tempPath, DB_PATH);
}
