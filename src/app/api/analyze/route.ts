import { NextRequest, NextResponse } from 'next/server';
import { analyzeVideoForViralClips } from '@/lib/gemini';
import { getVideoDuration } from '@/lib/ffmpeg';
import { spawn } from 'child_process';
import path from 'path';

const UPLOADS_DIR = path.join(process.cwd(), 'public', 'uploads');

function isPathSafe(filePath: string): boolean {
  const resolved = path.resolve(filePath);
  return resolved.startsWith(UPLOADS_DIR + path.sep) || resolved.startsWith(UPLOADS_DIR);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { videoTitle, filePath, userApiKey, customPrompt } = body;

    // Only allow paths inside uploads dir (YouTube downloads)
    if (filePath && !isPathSafe(filePath)) {
      return NextResponse.json({ success: false, error: 'Path video tidak valid' }, { status: 400 });
    }

    let duration = 180;
    if (filePath) {
      duration = await getVideoDuration(filePath);
    }

    // Fetch YouTube heatmap if applicable
    let heatmapData: { start_time: number; end_time: number; value: number }[] | undefined;
    const filename = filePath ? path.basename(filePath) : '';
    const match = filename.match(/^yt_([\w-]{11})\.mp4$/);

    if (match && match[1]) {
      const videoId = match[1];
      heatmapData = await new Promise((resolve) => {
        // videoId passed as argv[1] — safe from injection
        const proc = spawn('python', [
          '-c',
          'import yt_dlp, json, sys; ydl = yt_dlp.YoutubeDL({"quiet": True}); info = ydl.extract_info(f"https://www.youtube.com/watch?v={sys.argv[1]}", download=False); print(json.dumps(info.get("heatmap", [])))',
          videoId,
        ]);
        let stdout = '';
        const timer = setTimeout(() => { proc.kill(); resolve([]); }, 30_000);
        proc.stdout.on('data', (d) => { stdout += d.toString(); });
        proc.on('close', (code) => {
          clearTimeout(timer);
          if (code === 0) {
            try { resolve(JSON.parse(stdout.trim())); } catch { resolve([]); }
          } else {
            resolve([]);
          }
        });
        proc.on('error', () => { clearTimeout(timer); resolve([]); });
      });
    }

    const clips = await analyzeVideoForViralClips(
      videoTitle || 'Podcast / Talkshow Video',
      duration,
      userApiKey,
      customPrompt,
      heatmapData,
    );

    return NextResponse.json({ success: true, duration, clips });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Failed to analyze video';
    console.error('Analyze API Error:', error);
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
