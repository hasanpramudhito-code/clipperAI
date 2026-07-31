import { NextRequest, NextResponse } from 'next/server';
import { getVideoDuration } from '@/lib/ffmpeg';
import { transcribeVideo, formatTranscriptForPrompt, TranscriptSegment } from '@/lib/whisper';
import { spawn } from 'child_process';
import path from 'path';

const UPLOADS_DIR = path.join(process.cwd(), 'public', 'uploads');

function isPathSafe(filePath: string): boolean {
  const resolved = path.resolve(filePath);
  return resolved.startsWith(UPLOADS_DIR + path.sep) || resolved === UPLOADS_DIR;
}

function fetchHeatmap(videoId: string): Promise<{ start_time: number; end_time: number; value: number }[]> {
  return new Promise((resolve) => {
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

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { videoTitle, filePath } = body;

    if (filePath && !isPathSafe(filePath)) {
      return NextResponse.json({ success: false, error: 'Path video tidak valid' }, { status: 400 });
    }

    let duration = 180;
    if (filePath) {
      duration = await getVideoDuration(filePath);
    }

    const filename = filePath ? path.basename(filePath) : '';
    const ytMatch = filename.match(/^yt_([\w-]{11})\.mp4$/);
    const videoId = ytMatch?.[1];

    // Heatmap & Whisper paralel
    const results = await Promise.allSettled([
      videoId ? fetchHeatmap(videoId) : Promise.resolve([]),
      filePath ? transcribeVideo(filePath, videoId) : Promise.resolve([]),
    ]);

    const heatmapData: { start_time: number; end_time: number; value: number }[] =
      results[0].status === 'fulfilled' ? (results[0].value as any) ?? [] : [];

    const transcriptSegments: TranscriptSegment[] =
      results[1].status === 'fulfilled' ? (results[1].value as any) ?? [] : [];

    const transcriptPromptText = formatTranscriptForPrompt(transcriptSegments);

    return NextResponse.json({
      success: true,
      duration,
      videoTitle: videoTitle || 'Video',
      heatmapData,
      transcriptSegments,
      transcriptPromptText,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Failed to analyze video';
    console.error('Analyze API Error:', msg);
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}