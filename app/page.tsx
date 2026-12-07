import { SEED_WIKI_DATA } from '@/lib/seed-data';
import { loadServerWikiDatabase } from '@/lib/server/wiki-store';
import { WikiShell } from '@/components/WikiShell';

export default function HomePage() {
  const isStaticExport = process.env.STATIC_EXPORT === 'true';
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
