import { NextRequest, NextResponse } from 'next/server';
import fs from 'node:fs/promises';
import path from 'node:path';

const IMAGES_DIR = path.join(process.cwd(), 'public', 'images');
const TEMP_DIR = path.join(process.cwd(), 'public', 'temp');
const UPLOADS_DIR = path.join(process.cwd(), 'public', 'uploads');
const ALLOWED_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg']);
const MAX_SIZE_BYTES = 6 * 1024 * 1024; // 6 MB

export async function GET() {
  const assets: { name: string; url: string; source: 'upload' | 'archive' | 'temp' }[] = [];

  try {
    await fs.mkdir(UPLOADS_DIR, { recursive: true });
    const uploaded = await fs.readdir(UPLOADS_DIR);
    for (const file of uploaded) {
      const ext = path.extname(file).toLowerCase();
      if (ALLOWED_EXTS.has(ext)) {
        assets.push({ name: file, url: `/uploads/${file}`, source: 'upload' });
      }
    }
  } catch {
    // ignore
  }

  try {
    const builtIn = await fs.readdir(IMAGES_DIR);
    for (const file of builtIn) {
      const ext = path.extname(file).toLowerCase();
      if (ALLOWED_EXTS.has(ext)) {
        assets.push({ name: file, url: `/images/${file}`, source: 'archive' });
      }
    }
  } catch {
    // ignore missing dir
  }

  try {
    const tempFiles = await fs.readdir(TEMP_DIR);
    for (const file of tempFiles) {
      const ext = path.extname(file).toLowerCase();
      if (ALLOWED_EXTS.has(ext)) {
        assets.push({ name: file, url: `/temp/${file}`, source: 'temp' });
      }
    }
  } catch {
    // ignore missing dir
  }

  return NextResponse.json({ assets });
}

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Keine Datei übermittelt.' }, { status: 400 });
    }

    if (file.size > MAX_SIZE_BYTES) {
      return NextResponse.json(
        { error: 'Datei überschreitet das Limit von 6 MB.' },
        { status: 400 }
      );
    }

    const ext = path.extname(file.name).toLowerCase();
    if (!ALLOWED_EXTS.has(ext)) {
      return NextResponse.json(
        { error: 'Nur PNG, JPG, WEBP oder GIF erlaubt.' },
        { status: 400 }
      );
    }

    const safeBase = path
      .basename(file.name, ext)
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '-')
      .replace(/-+/g, '-')
      .slice(0, 40);

    const finalName = `${safeBase || 'media'}-${Date.now()}${ext}`;
    await fs.mkdir(UPLOADS_DIR, { recursive: true });

    const buffer = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(path.join(UPLOADS_DIR, finalName), buffer);

    return NextResponse.json({
      url: `/uploads/${finalName}`,
      name: finalName,
    });
  } catch (err) {
    console.error('Media upload failed:', err);
    return NextResponse.json({ error: 'Upload fehlgeschlagen.' }, { status: 500 });
  }
}
