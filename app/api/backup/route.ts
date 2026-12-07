import { NextRequest, NextResponse } from 'next/server';
import { getAuthStatus, isTrustedMutationRequest, verifyRequestAuth } from '@/lib/server/auth-store';
import {
  exportFullBackupBundle,
  getServerStorageStats,
  importFullBackupBundle,
  listAllMediaAssets,
} from '@/lib/server/wiki-store';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const admin = verifyRequestAuth(req);
  if (!admin || admin.role !== 'admin') {
    return NextResponse.json(
      { error: 'Admin-Authentifizierung erforderlich.' },
      { status: 401 }
    );
  }

  try {
    const bundle = exportFullBackupBundle();
    return NextResponse.json(bundle, {
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return NextResponse.json(
      { error: 'Voll-Backup konnte nicht erstellt werden.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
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
    const body = await req.json();
    const res = importFullBackupBundle(body);
    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: res.statusCode });
    }

    return NextResponse.json(
      {
        ok: true,
        db: res.db,
        importedMediaCount: res.importedMediaCount,
        importedAccountsCount: res.importedAccountsCount,
        format: res.format,
        assets: listAllMediaAssets(),
        storageStats: getServerStorageStats(),
        authStatus: getAuthStatus(),
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch {
    return NextResponse.json(
      { error: 'Backup-Import auf dem Server fehlgeschlagen.' },
      { status: 500 }
    );
  }
}
