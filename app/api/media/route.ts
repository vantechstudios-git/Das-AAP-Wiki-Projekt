import { NextRequest, NextResponse } from 'next/server';
import { isTrustedMutationRequest, verifyRequestAuth } from '@/lib/server/auth-store';
import {
  deletePhysicalMediaAsset,
  getServerStorageStats,
  listAllMediaAssets,
  registerExternalMediaLink,
  replaceMediaAssetOnServer,
} from '@/lib/server/wiki-store';
import { MediaAssetCategory } from '@/types/media';

export const dynamic = 'force-dynamic';

const VALID_CATEGORIES = new Set<MediaAssetCategory>([
  'character',
  'work',
  'location',
  'map',
  'system',
  'misc',
]);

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
    const body = (await req.json()) as {
      action?: unknown;
      assetId?: unknown;
      url?: unknown;
      targetUrl?: unknown;
      title?: unknown;
      caption?: unknown;
      category?: unknown;
      filename?: unknown;
      mimeType?: unknown;
      base64Payload?: unknown;
    };

    const category =
      typeof body.category === 'string' &&
      VALID_CATEGORIES.has(body.category as MediaAssetCategory)
        ? (body.category as MediaAssetCategory)
        : 'misc';

    if (body.action === 'replace-temp' || body.action === 'replace-media') {
      const assetId = typeof body.assetId === 'string' ? body.assetId.trim() : undefined;
      const targetUrl = typeof body.targetUrl === 'string' ? body.targetUrl.trim() : '';
      const filename = typeof body.filename === 'string' ? body.filename : 'replacement.webp';
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType : '';
      const base64Payload = typeof body.base64Payload === 'string' ? body.base64Payload : '';
      const title = typeof body.title === 'string' ? body.title : '';
      const caption = typeof body.caption === 'string' ? body.caption : undefined;

      if (!targetUrl || !mimeType || !base64Payload) {
        return NextResponse.json(
          { error: 'Ziel-Bild-URL oder neue Bilddaten fehlen.' },
          { status: 400 }
        );
      }

      const replaceRes = replaceMediaAssetOnServer({
        assetId,
        targetUrl,
        filename,
        mimeType,
        base64Payload,
        title: title || 'Ersetztes Medium',
        caption,
        category,
        uploadedBy: admin.username,
      });

      if (!replaceRes.ok) {
        return NextResponse.json({ error: replaceRes.error }, { status: replaceRes.statusCode });
      }

      return NextResponse.json(
        {
          ok: true,
          asset: replaceRes.asset,
          assets: replaceRes.assets,
          db: replaceRes.db,
          storageStats: getServerStorageStats(),
        },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    // Default POST action: register external image URL in server media index
    const url = typeof body.url === 'string' ? body.url.trim() : '';
    const title = typeof body.title === 'string' ? body.title : '';
    const caption = typeof body.caption === 'string' ? body.caption : undefined;

    const res = registerExternalMediaLink({
      url,
      title,
      caption,
      category,
      uploadedBy: admin.username,
    });

    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: res.statusCode });
    }

    return NextResponse.json(
      {
        ok: true,
        asset: res.asset,
        assets: listAllMediaAssets(),
        storageStats: getServerStorageStats(),
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch {
    return NextResponse.json(
      { error: 'Medien-Aktion konnte nicht ausgeführt werden.' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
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
