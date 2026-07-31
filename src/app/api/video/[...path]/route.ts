import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

const PUBLIC_DIR = path.join(process.cwd(), 'public');

export async function GET(req: NextRequest, { params }: { params: { path: string[] } }) {
  try {
    const relativePath = params.path.join('/');
    const filePath = path.resolve(PUBLIC_DIR, relativePath);

    // Block path traversal
    if (!filePath.startsWith(PUBLIC_DIR + path.sep) && filePath !== PUBLIC_DIR) {
      return new NextResponse('Akses ditolak', { status: 403 });
    }

    if (!fs.existsSync(filePath)) {
      return new NextResponse('File video tidak ditemukan', { status: 404 });
    }

    const stat = fs.statSync(filePath);
    const fileSize = stat.size;
    const range = req.headers.get('range');

    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      const chunksize = end - start + 1;
      const stream = fs.createReadStream(filePath, { start, end });

      return new NextResponse(stream as any, {
        status: 206,
        headers: {
          'Content-Range': `bytes ${start}-${end}/${fileSize}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': chunksize.toString(),
          'Content-Type': 'video/mp4',
        },
      });
    }

    return new NextResponse(fs.createReadStream(filePath) as any, {
      status: 200,
      headers: {
        'Content-Length': fileSize.toString(),
        'Content-Type': 'video/mp4',
        'Accept-Ranges': 'bytes',
      },
    });
  } catch (err: unknown) {
    console.error('Video serve error:', err);
    return new NextResponse('Internal Server Error', { status: 500 });
  }
}