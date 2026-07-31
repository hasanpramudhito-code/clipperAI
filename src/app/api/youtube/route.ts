import { NextRequest, NextResponse } from 'next/server';
import { processYouTubeUrl } from '@/lib/youtube';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { url } = body;

    if (!url || typeof url !== 'string') {
      return NextResponse.json({ success: false, error: 'URL YouTube tidak valid' }, { status: 400 });
    }

    const info = await processYouTubeUrl(url);

    return NextResponse.json({
      success: true,
      info
    });
  } catch (error: any) {
    console.error('YouTube Import API Error:', error);
    return NextResponse.json({ success: false, error: error.message || 'Gagal mengimpor link YouTube' }, { status: 500 });
  }
}
