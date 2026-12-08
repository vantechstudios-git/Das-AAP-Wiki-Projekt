import { SEED_WIKI_DATA } from '@/lib/seed-data';
import { loadServerWikiDatabase } from '@/lib/server/wiki-store';
import { WikiShell } from '@/components/WikiShell';

export default async function HomePage() {
  const isStaticExport = process.env.STATIC_EXPORT === 'true';
  if (!isStaticExport) {
    // Opt into dynamic SSR in Node/Docker mode so every request reads the live data/wiki-db.json
    const { headers } = await import('next/headers');
    await headers();
  }

  const initialDb = isStaticExport
    ? SEED_WIKI_DATA
    : (() => {
        const db = loadServerWikiDatabase();
        return {
          ...db,
          pages: db.pages.filter((p) => p.status === 'published'),
        };
      })();

  return <WikiShell initialDb={initialDb} />;
}
