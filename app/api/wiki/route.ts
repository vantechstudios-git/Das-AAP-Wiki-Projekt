import { NextRequest, NextResponse } from 'next/server';
import { isTrustedMutationRequest, verifyRequestAuth } from '@/lib/server/auth-store';
import {
  getServerStorageStats,
  loadServerWikiDatabase,
  saveServerWikiDatabase,
} from '@/lib/server/wiki-store';
import { WikiDatabase } from '@/types/wiki';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const admin = verifyRequestAuth(req);
  const db = loadServerWikiDatabase();

  // Only send draft pages to authenticated collective admins
  const filteredDb: WikiDatabase = admin
    ? db
    : {
        ...db,
        pages: db.pages.filter((p) => p.status === 'published'),
      };

  return NextResponse.json(
    {
      serverStorageAvailable: true,
      db: filteredDb,
      storageStats: getServerStorageStats(),
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function PUT(req: NextRequest) {
  if (!isTrustedMutationRequest(req)) {
    return NextResponse.json({ error: 'Ungültige Herkunft der Anfrage.' }, { status: 403 });
  }
  const admin = verifyRequestAuth(req);
  if (!admin || admin.role !== 'admin') {
    return NextResponse.json(
      { error: 'Admin-Authentifizierung erforderlich.' },
      { status: 401 }
    );
  }

  try {
    const body = (await req.json()) as { db?: WikiDatabase };
    if (!body?.db || !Array.isArray(body.db.pages)) {
      return NextResponse.json(
        { error: 'Ungültige Wiki-Datenbankstruktur.' },
        { status: 400 }
      );
    }

    const saved = saveServerWikiDatabase(body.db);
    return NextResponse.json(
      {
        ok: true,
        db: saved,
        storageStats: getServerStorageStats(),
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch {
    return NextResponse.json(
      { error: 'Datenbank konnte nicht auf dem Server gespeichert werden.' },
      { status: 500 }
    );
  }
}
