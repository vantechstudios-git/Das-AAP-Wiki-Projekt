import { NextRequest, NextResponse } from 'next/server';
import { readPhysicalMediaFile } from '@/lib/server/wiki-store';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params;
  let decoded = '';
  try {
    decoded = decodeURIComponent(filename || '');
  } catch {
    return NextResponse.json({ error: 'Ungültiger Dateiname.' }, { status: 400 });
  }
  const file = readPhysicalMediaFile(decoded);

  if (!file) {
    return NextResponse.json({ error: 'Datei nicht gefunden.' }, { status: 404 });
  }

  const headers: Record<string, string> = {
    'Content-Type': file.contentType,
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'public, max-age=31536000, immutable',
  };

  if (file.isSvg) {
    headers['Content-Security-Policy'] = 'sandbox';
  }

  return new NextResponse(new Uint8Array(file.buffer), {
    status: 200,
    headers,
  });
}
