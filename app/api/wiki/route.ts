import { NextRequest, NextResponse } from 'next/server';
import { isTrustedMutationRequest, verifyRequestAuth } from '@/lib/server/auth-store';
import {
  getServerStorageStats,
  loadServerWikiDatabase,
  mutateServerWikiDatabase,
  trySaveServerWikiDatabase,
} from '@/lib/server/wiki-store';
import { WikiDatabase, WikiPatchOperation } from '@/types/wiki';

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

export async function PATCH(req: NextRequest) {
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
    const body = (await req.json()) as { op?: WikiPatchOperation };
    if (!body?.op || typeof body.op.action !== 'string') {
      return NextResponse.json(
        { error: 'Ungültige Patch-Operation.' },
        { status: 400 }
      );
    }

    const result = mutateServerWikiDatabase(body.op);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.statusCode });
    }

    return NextResponse.json(
      {
        ok: true,
        db: result.db,
        storageStats: getServerStorageStats(),
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch {
    return NextResponse.json(
      { error: 'Änderung konnte nicht auf dem Server gespeichert werden.' },
      { status: 500 }
    );
  }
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

    const saveResult = trySaveServerWikiDatabase(body.db);
    if (!saveResult.diskPersisted) {
      return NextResponse.json(
        {
          error: `Server konnte wiki-db.json nicht auf der Festplatte speichern (${saveResult.diskError || 'Schreibfehler'}). Bitte Schreibrechte für das data/-Verzeichnis prüfen.`,
        },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        db: saveResult.db,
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
