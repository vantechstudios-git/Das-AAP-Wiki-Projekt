import { NextRequest, NextResponse } from 'next/server';
import { isTrustedMutationRequest, verifyRequestAuth } from '@/lib/server/auth-store';
import {
  getServerStorageStats,
  listAllMediaAssets,
  savePhysicalImageUpload,
  savePhysicalMediaBuffer,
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
    const contentType = req.headers.get('content-type') || '';
    let res:
      | ReturnType<typeof savePhysicalMediaBuffer>
      | ReturnType<typeof savePhysicalImageUpload>;

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const fileEntry = formData.get('file');
      if (!(fileEntry instanceof File)) {
        return NextResponse.json(
          { error: 'Keine Datei im Upload gefunden.' },
          { status: 400 }
        );
      }

      const rawCategory = formData.get('category');
      const category =
        typeof rawCategory === 'string' &&
        VALID_CATEGORIES.has(rawCategory as MediaAssetCategory)
          ? (rawCategory as MediaAssetCategory)
          : 'misc';
      const titleEntry = formData.get('title');
      const captionEntry = formData.get('caption');
      const filenameEntry = formData.get('filename');
      const mimeEntry = formData.get('mimeType');

      const filename =
        typeof filenameEntry === 'string' && filenameEntry.trim()
          ? filenameEntry.trim()
          : fileEntry.name || 'upload.bin';
      const mimeType =
        typeof mimeEntry === 'string' && mimeEntry.trim()
          ? mimeEntry.trim()
          : fileEntry.type || 'application/octet-stream';
      const title = typeof titleEntry === 'string' ? titleEntry : '';
      const caption = typeof captionEntry === 'string' ? captionEntry : undefined;

      const arrayBuffer = await fileEntry.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      res = savePhysicalMediaBuffer({
        filename,
        mimeType,
        buffer,
        title,
        caption,
        category,
        uploadedBy: admin.username,
      });
    } else {
      const body = (await req.json()) as {
        filename?: unknown;
        mimeType?: unknown;
        base64Payload?: unknown;
        title?: unknown;
        caption?: unknown;
        category?: unknown;
      };

      const filename = typeof body.filename === 'string' ? body.filename : 'upload.webp';
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType : '';
      const base64Payload =
        typeof body.base64Payload === 'string' ? body.base64Payload : '';
      const title = typeof body.title === 'string' ? body.title : '';
      const caption = typeof body.caption === 'string' ? body.caption : undefined;
      const category =
        typeof body.category === 'string' &&
        VALID_CATEGORIES.has(body.category as MediaAssetCategory)
          ? (body.category as MediaAssetCategory)
          : 'misc';

      if (!mimeType || !base64Payload) {
        return NextResponse.json(
          { error: 'Dateityp oder Bilddaten fehlen.' },
          { status: 400 }
        );
      }

      res = savePhysicalImageUpload({
        filename,
        mimeType,
        base64Payload,
        title,
        caption,
        category,
        uploadedBy: admin.username,
      });
    }

    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: res.statusCode });
    }

    return NextResponse.json(
      {
        asset: res.asset,
        assets: listAllMediaAssets(),
        storageStats: getServerStorageStats(),
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    const code =
      err && typeof err === 'object' && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';
    if (code === 'EACCES' || code === 'EPERM' || code === 'EROFS') {
      return NextResponse.json(
        {
          error: `Keine Schreibrechte auf data/uploads/ (${code}). Bitte Ordnerrechte / PUID & PGID pruefen.`,
        },
        { status: 500 }
      );
    }
    return NextResponse.json(
      {
        error: `Upload konnte nicht auf dem Server gespeichert werden${code ? ` (${code})` : ''}.`,
      },
      { status: 500 }
    );
  }
}
