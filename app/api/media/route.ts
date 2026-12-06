import { NextRequest, NextResponse } from 'next/server';
import { verifyBearerToken } from '@/lib/server/auth-store';
import {
  deletePhysicalMediaAsset,
  getServerStorageStats,
  listAllMediaAssets,
} from '@/lib/server/wiki-store';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json(
    {
      serverStorageAvailable: true,
      assets: listAllMediaAssets(),
      storageStats: getServerStorageStats(),
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function DELETE(req: NextRequest) {
  const admin = verifyBearerToken(req.headers.get('authorization'));
  if (!admin || admin.role !== 'admin') {
    return NextResponse.json(
      { error: 'Admin-Authentifizierung erforderlich.' },
      { status: 401 }
    );
  }

  const id = req.nextUrl.searchParams.get('id')?.trim();
  if (!id) {
    return NextResponse.json({ error: 'Medien-ID fehlt.' }, { status: 400 });
  }

  const deleted = deletePhysicalMediaAsset(id);
  if (!deleted) {
    return NextResponse.json(
      { error: 'Datei wurde nicht gefunden oder ist ein festes Temp-Artwork.' },
      { status: 404 }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      assets: listAllMediaAssets(),
      storageStats: getServerStorageStats(),
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
