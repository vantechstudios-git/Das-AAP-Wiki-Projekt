import { SEED_WIKI_DATA } from '@/lib/seed-data';
import { WikiShell } from '@/components/WikiShell';

export default function HomePage() {
  return <WikiShell initialDb={SEED_WIKI_DATA} />;
}
