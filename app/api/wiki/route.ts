import { NextRequest, NextResponse } from 'next/server';
import { readWikiDatabase, writeWikiDatabase } from '@/lib/wiki-store';
import { SEED_WIKI_DATA } from '@/lib/seed-data';
import { HotspotMap, LoreRelation, WikiCategory, WikiPage } from '@/types/wiki';
import { slugifyTitle } from '@/lib/slug';

export async function GET() {
  try {
    const db = await readWikiDatabase();
    return NextResponse.json(db);
  } catch (err) {
    console.error('Failed to load wiki database:', err);
    return NextResponse.json(
      { error: 'Datenbank konnte nicht geladen werden.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = body?.action as string;
    const db = await readWikiDatabase();
    const now = new Date().toISOString();

    if (action === 'savePage') {
      const incoming = body.page as WikiPage;
      const revisionNote =
        typeof body.revisionNote === 'string' && body.revisionNote.trim()
          ? body.revisionNote.trim()
          : 'Bearbeitung gespeichert';

      if (!incoming || !incoming.title?.trim()) {
        return NextResponse.json({ error: 'Seitentitel erforderlich.' }, { status: 400 });
      }

      const cleanSlug =
        slugifyTitle(incoming.slug || incoming.title) || `seite-${Date.now()}`;

      // Ensure referenced categories exist in category directory
      for (const catName of incoming.categories || []) {
        const cleanCat = catName.trim();
        if (!cleanCat) continue;
        const catSlug = slugifyTitle(cleanCat);
        if (catSlug && !db.categories.some((c) => c.slug === catSlug)) {
          db.categories.push({
            slug: catSlug,
            name: cleanCat,
            description: `Kategorie für Artikel rund um ${cleanCat}.`,
            updatedAt: now,
          });
        }
      }

      const existingIdx = db.pages.findIndex(
        (p) => p.id === incoming.id || p.slug === cleanSlug
      );

      if (existingIdx >= 0) {
        const prev = db.pages[existingIdx];
        const snapshot = {
          id: `rev-${Date.now()}`,
          createdAt: now,
          note: revisionNote,
          title: prev.title,
          subtitle: prev.subtitle,
          summary: prev.summary,
          categories: prev.categories,
          background: prev.background,
          blocks: prev.blocks,
        };
        const updated: WikiPage = {
          ...incoming,
          slug: cleanSlug,
          updatedAt: now,
          revisions: [snapshot, ...(prev.revisions || [])].slice(0, 25),
        };
        db.pages[existingIdx] = updated;
      } else {
        const created: WikiPage = {
          ...incoming,
          id: incoming.id || `page-${Date.now()}`,
          slug: cleanSlug,
          updatedAt: now,
          revisions: [
            {
              id: `rev-${Date.now()}`,
              createdAt: now,
              note: revisionNote || 'Seite erstellt',
              title: incoming.title,
              subtitle: incoming.subtitle,
              summary: incoming.summary,
              categories: incoming.categories,
              background: incoming.background,
              blocks: incoming.blocks,
            },
          ],
        };
        db.pages.unshift(created);
      }

      await writeWikiDatabase(db);
      return NextResponse.json({ db, savedSlug: cleanSlug });
    }

    if (action === 'deletePage') {
      const slug = String(body.slug || '');
      db.pages = db.pages.filter((p) => p.slug !== slug);
      db.relations = db.relations.filter(
        (r) => r.sourceSlug !== slug && r.targetSlug !== slug
      );
      await writeWikiDatabase(db);
      return NextResponse.json({ db });
    }

    if (action === 'restoreRevision') {
      const slug = String(body.slug || '');
      const revisionId = String(body.revisionId || '');
      const pageIdx = db.pages.findIndex((p) => p.slug === slug);
      if (pageIdx < 0) {
        return NextResponse.json({ error: 'Seite nicht gefunden.' }, { status: 404 });
      }
      const page = db.pages[pageIdx];
      const rev = page.revisions.find((r) => r.id === revisionId);
      if (!rev) {
        return NextResponse.json({ error: 'Version nicht gefunden.' }, { status: 404 });
      }
      const backup = {
        id: `rev-${Date.now()}`,
        createdAt: now,
        note: `Sicherung vor Wiederherstellung (${rev.note})`,
        title: page.title,
        subtitle: page.subtitle,
        summary: page.summary,
        categories: page.categories,
        background: page.background,
        blocks: page.blocks,
      };
      db.pages[pageIdx] = {
        ...page,
        title: rev.title,
        subtitle: rev.subtitle,
        summary: rev.summary,
        categories: rev.categories,
        background: rev.background,
        blocks: rev.blocks,
        updatedAt: now,
        revisions: [backup, ...page.revisions].slice(0, 25),
      };
      await writeWikiDatabase(db);
      return NextResponse.json({ db });
    }

    if (action === 'saveCategory') {
      const cat = body.category as WikiCategory;
      if (!cat?.name?.trim()) {
        return NextResponse.json({ error: 'Kategoriename fehlt.' }, { status: 400 });
      }
      const cleanSlug =
        slugifyTitle(cat.slug || cat.name) || `kategorie-${Date.now()}`;
      const idx = db.categories.findIndex((c) => c.slug === cleanSlug);
      const record: WikiCategory = {
        slug: cleanSlug,
        name: cat.name.trim(),
        description: cat.description?.trim() || '',
        updatedAt: now,
      };
      if (idx >= 0) {
        db.categories[idx] = record;
      } else {
        db.categories.push(record);
      }
      await writeWikiDatabase(db);
      return NextResponse.json({ db });
    }

    if (action === 'saveHotspotMap') {
      const map = body.hotspotMap as HotspotMap;
      if (!map?.id || !map?.title?.trim()) {
        return NextResponse.json({ error: 'Kartendaten ungültig.' }, { status: 400 });
      }
      const idx = db.hotspotMaps.findIndex((m) => m.id === map.id);
      const updatedMap: HotspotMap = { ...map, updatedAt: now };
      if (idx >= 0) {
        db.hotspotMaps[idx] = updatedMap;
      } else {
        db.hotspotMaps.push(updatedMap);
      }
      await writeWikiDatabase(db);
      return NextResponse.json({ db });
    }

    if (action === 'saveRelation') {
      const rel = body.relation as LoreRelation;
      if (!rel?.sourceSlug || !rel?.targetSlug || !rel?.label?.trim()) {
        return NextResponse.json({ error: 'Beziehungsdaten unvollständig.' }, { status: 400 });
      }
      db.relations.push({
        id: rel.id || `rel-${Date.now()}`,
        sourceSlug: rel.sourceSlug,
        targetSlug: rel.targetSlug,
        label: rel.label.trim(),
      });
      await writeWikiDatabase(db);
      return NextResponse.json({ db });
    }

    if (action === 'deleteRelation') {
      const id = String(body.id || '');
      db.relations = db.relations.filter((r) => r.id !== id);
      await writeWikiDatabase(db);
      return NextResponse.json({ db });
    }

    if (action === 'resetDatabase') {
      const fresh = structuredClone(SEED_WIKI_DATA);
      await writeWikiDatabase(fresh);
      return NextResponse.json({ db: fresh });
    }

    return NextResponse.json({ error: 'Unbekannte Aktion.' }, { status: 400 });
  } catch (err) {
    console.error('Wiki API error:', err);
    return NextResponse.json({ error: 'Speichern fehlgeschlagen.' }, { status: 500 });
  }
}
