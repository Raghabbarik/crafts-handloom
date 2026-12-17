import { mkdir, readFile, writeFile } from 'fs/promises';
import { NextRequest, NextResponse } from 'next/server';
import path from 'path';
import { getDataDir } from '@/lib/data-dir';

export const dynamic = 'force-dynamic';

const MIME_MAP: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  svg: 'image/svg+xml',
};

export async function GET(req: NextRequest) {
  const fileParam = (req.nextUrl.searchParams.get('file') || '').replace(/\.\./g, '');
  if (!fileParam) {
    return NextResponse.json({ error: 'Missing file parameter' }, { status: 400 });
  }

  const candidates = [
    path.join(getDataDir('uploads'), fileParam),
    path.join(process.cwd(), 'public', 'uploads', fileParam),
  ];

  for (const filePath of candidates) {
    try {
      const data = await readFile(filePath);
      const ext = filePath.split('.').pop()?.toLowerCase() || 'jpg';
      return new NextResponse(data, {
        status: 200,
        headers: {
          'Content-Type': MIME_MAP[ext] || 'application/octet-stream',
          'Cache-Control': 'public, max-age=31536000',
        },
      });
    } catch {
      // try next candidate
    }
  }

  return NextResponse.json({ error: 'Image not found' }, { status: 404 });
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const folder = String(formData.get('folder') || 'general').replace(/[^a-z0-9_-]/gi, '');

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const ext = file.name.split('.').pop()?.replace(/[^a-z0-9]/gi, '') || 'jpg';
    const filename = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

    const dataUploadDir = getDataDir('uploads', folder);
    await mkdir(dataUploadDir, { recursive: true });
    await writeFile(path.join(dataUploadDir, filename), buffer);

    const publicUrl = `/api/upload?file=${encodeURIComponent(`${folder}/${filename}`)}`;
    return NextResponse.json({ ok: true, url: publicUrl });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to save uploaded image.' },
      { status: 500 },
    );
  }
}
