import { readWikiDatabase } from '@/lib/wiki-store';
import { WikiShell } from '@/components/WikiShell';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const initialDb = await readWikiDatabase();
  return <WikiShell initialDb={initialDb} />;
}
