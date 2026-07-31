import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';

export interface YouTubeVideoInfo {
  title: string;
  duration: number;
  thumbnail: string;
  filePath: string;
  videoUrl: string;
}

const UPLOADS_DIR = path.join(process.cwd(), 'public', 'uploads');
const YT_URL_RE = /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/;
const DOWNLOAD_TIMEOUT_MS = 10 * 60 * 1000; // 10 menit

function ensureUploadsDir() {
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function spawnPython(args: string[], timeoutMs?: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const proc = spawn('python', args);
    let stdout = '';
    let stderr = '';

    proc.stdout.on('data', (d) => { stdout += d.toString(); });
    proc.stderr.on('data', (d) => { stderr += d.toString(); });

    let timer: ReturnType<typeof setTimeout> | null = null;
    if (timeoutMs) {
      timer = setTimeout(() => {
        proc.kill();
        reject(new Error(`Proses timeout setelah ${timeoutMs / 1000}s`));
      }, timeoutMs);
    }

    proc.on('close', (code) => {
      if (timer) clearTimeout(timer);
      if (code === 0) resolve(stdout);
      else reject(new Error(stderr.slice(-500) || `exit code ${code}`));
    });

    proc.on('error', reject);
  });
}

export async function processYouTubeUrl(url: string): Promise<YouTubeVideoInfo> {
  ensureUploadsDir();

  const match = url.match(YT_URL_RE);
  if (!match) throw new Error('Format URL YouTube tidak valid');
  const videoId = match[1];

  const outputFileName = `yt_${videoId}.mp4`;
  const outputFilePath = path.join(UPLOADS_DIR, outputFileName);

  // Fetch metadata — videoId passed as argv, no injection possible
  const metaRaw = await spawnPython([
    '-c',
    'import yt_dlp, json, sys; ydl = yt_dlp.YoutubeDL({"quiet": True}); info = ydl.extract_info(f"https://www.youtube.com/watch?v={sys.argv[1]}", download=False); print(json.dumps({"title": info.get("title", ""), "duration": info.get("duration", 0)}))',
    videoId,
  ]).catch((err) => {
    throw new Error(`Gagal mengambil info video: ${err.message}`);
  });

  const metadata: { title: string; duration: number } = JSON.parse(metaRaw.trim());

  // Download if not cached
  if (!fs.existsSync(outputFilePath)) {
    await spawnPython(
      [
        '-m', 'yt_dlp',
        '--no-playlist',
        '-f', 'bestvideo[ext=mp4][height<=1080]+bestaudio[ext=m4a]/best[ext=mp4]/mp4',
        '--merge-output-format', 'mp4',
        '-o', outputFilePath,
        `https://www.youtube.com/watch?v=${videoId}`,
      ],
      DOWNLOAD_TIMEOUT_MS,
    ).catch((err) => {
      // cleanup partial file
      if (fs.existsSync(outputFilePath)) fs.unlinkSync(outputFilePath);
      throw new Error(`Gagal mendownload video YouTube: ${err.message}`);
    });
  }

  return {
    title: metadata.title || `YouTube Video (${videoId})`,
    duration: metadata.duration || 180,
    thumbnail: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
    filePath: outputFilePath,
    videoUrl: `/api/video/uploads/${outputFileName}`,
  };
}
