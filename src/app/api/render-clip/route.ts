import { NextRequest, NextResponse } from 'next/server';
import { processAndRenderClip } from '@/lib/ffmpeg';
import { RenderRequest } from '@/lib/types';
import path from 'path';

const UPLOADS_DIR = path.join(process.cwd(), 'public', 'uploads');

function isPathSafe(filePath: string): boolean {
  const resolved = path.resolve(filePath);
  return resolved.startsWith(UPLOADS_DIR + path.sep) || resolved === UPLOADS_DIR;
}

export async function POST(req: NextRequest) {
  try {
    const body: RenderRequest = await req.json();

    if (!body.videoPath) {
      return NextResponse.json({ success: false, error: 'File video tidak ditemukan' }, { status: 400 });
    }

    if (!isPathSafe(body.videoPath)) {
      return NextResponse.json({ success: false, error: 'Path video tidak valid' }, { status: 400 });
    }

    const clipUrl = await processAndRenderClip(body);

    return NextResponse.json({ success: true, clipUrl });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal memotong & render klip video';
    console.error('Render Clip API Error:', error);
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}