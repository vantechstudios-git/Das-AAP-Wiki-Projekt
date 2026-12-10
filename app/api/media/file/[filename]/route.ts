import fs from 'node:fs';
import { Readable } from 'node:stream';
import { NextRequest, NextResponse } from 'next/server';
import { getPhysicalMediaFileInfo } from '@/lib/server/wiki-store';

export const dynamic = 'force-dynamic';

function buildBaseHeaders(contentType: string, isSvg: boolean): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': contentType,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
  };
  if (isSvg) {
    headers['Content-Security-Policy'] = "default-src 'none'; style-src 'unsafe-inline'; sandbox";
  }
  return headers;
}

export async function HEAD(
  _req: NextRequest,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename: rawFilename } = await context.params;
  let filename = '';
  try {
    filename = decodeURIComponent(rawFilename || '');
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  const info = getPhysicalMediaFileInfo(filename);
  if (!info) {
    return new NextResponse(null, { status: 404 });
  }

  return new NextResponse(null, {
    status: 200,
    headers: {
      ...buildBaseHeaders(info.contentType, info.isSvg),
      'Content-Length': String(info.size),
    },
  });
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename: rawFilename } = await context.params;
  let filename = '';
  try {
    filename = decodeURIComponent(rawFilename || '');
  } catch {
    return NextResponse.json({ error: 'Ungültiger Dateiname.' }, { status: 400 });
  }
  const info = getPhysicalMediaFileInfo(filename);
  if (!info) {
    return NextResponse.json({ error: 'Mediendatei nicht gefunden.' }, { status: 404 });
  }

  const baseHeaders = buildBaseHeaders(info.contentType, info.isSvg);
  const rangeHeader = req.headers.get('range');

  if (rangeHeader && rangeHeader.startsWith('bytes=')) {
    const firstRange = rangeHeader.slice(6).split(',')[0].trim();
    const [rawStart, rawEnd] = firstRange.split('-');
    let start = rawStart ? Number.parseInt(rawStart, 10) : NaN;
    let end = rawEnd ? Number.parseInt(rawEnd, 10) : NaN;

    if (Number.isNaN(start) && !Number.isNaN(end)) {
      // Suffix range: bytes=-500
      start = Math.max(0, info.size - end);
      end = info.size - 1;
    } else if (!Number.isNaN(start) && Number.isNaN(end)) {
      end = info.size - 1;
    }

    if (
      Number.isNaN(start) ||
      Number.isNaN(end) ||
      start < 0 ||
      end < start ||
      start >= info.size
    ) {
      return new NextResponse(null, {
        status: 416,
        headers: {
          ...baseHeaders,
          'Content-Range': `bytes */${info.size}`,
        },
      });
    }

    const clampedEnd = Math.min(end, info.size - 1);
    const chunkSize = clampedEnd - start + 1;
    const nodeStream = fs.createReadStream(info.filePath, { start, end: clampedEnd });
    const webStream = Readable.toWeb(nodeStream) as ReadableStream<Uint8Array>;

    return new NextResponse(webStream, {
      status: 206,
      headers: {
        ...baseHeaders,
        'Content-Range': `bytes ${start}-${clampedEnd}/${info.size}`,
        'Content-Length': String(chunkSize),
      },
    });
  }

  const nodeStream = fs.createReadStream(info.filePath);
  const webStream = Readable.toWeb(nodeStream) as ReadableStream<Uint8Array>;

  return new NextResponse(webStream, {
    status: 200,
    headers: {
      ...baseHeaders,
      'Content-Length': String(info.size),
    },
  });
}
