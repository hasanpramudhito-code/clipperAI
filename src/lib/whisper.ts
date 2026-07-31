import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';

export interface TranscriptSegment {
  start: number;
  end: number;
  text: string;
}

const TRANSCRIBE_TIMEOUT_MS = 15 * 60 * 1000;
const SAMPLE_CLIP_DURATION = 60;
const SAMPLE_INTERVAL = 5 * 60;

// ─── PUBLIC API ────────────────────────────────────────────────────────────────

/**
 * Utama: coba subtitle YouTube dulu (instan), fallback ke Whisper kalau tidak ada.
 */
export async function transcribeVideo(
  videoPath: string,
  videoId?: string,
): Promise<TranscriptSegment[]> {
  const cachePath = videoPath.replace(/\.[^.]+$/, '.transcript.json');

  // 1. Cache hit
  if (fs.existsSync(cachePath)) {
    try {
      const cached = JSON.parse(fs.readFileSync(cachePath, 'utf-8'));
      if (Array.isArray(cached) && cached.length > 0) {
        console.log(`Transkrip dari cache (${cached.length} segmen)`);
        return cached as TranscriptSegment[];
      }
    } catch { /* corrupt, lanjut */ }
  }

  // 2. Coba subtitle YouTube (instan, ~2-5 detik)
  if (videoId) {
    const subtitleSegments = await fetchYouTubeSubtitles(videoId, videoPath);
    if (subtitleSegments.length > 0) {
      fs.writeFileSync(cachePath, JSON.stringify(subtitleSegments), 'utf-8');
      console.log(`Subtitle YouTube OK (${subtitleSegments.length} segmen)`);
      return subtitleSegments;
    }
    console.log('Subtitle YouTube tidak tersedia, fallback ke Whisper...');
  }

  // 3. Fallback: Whisper lokal
  return transcribeWithWhisper(videoPath, cachePath);
}

// ─── YOUTUBE SUBTITLE ──────────────────────────────────────────────────────────

async function fetchYouTubeSubtitles(
  videoId: string,
  videoPath: string,
): Promise<TranscriptSegment[]> {
  const subtitleBase = videoPath.replace(/\.[^.]+$/, '');

  return new Promise((resolve) => {
    // Download auto-generated subtitle dalam format VTT, bahasa id atau en
    const proc = spawn('python', [
      '-m', 'yt_dlp',
      '--skip-download',
      '--write-auto-sub',
      '--sub-langs', 'id,en',
      '--sub-format', 'vtt',
      '-o', subtitleBase,
      `https://www.youtube.com/watch?v=${videoId}`,
    ]);

    const timer = setTimeout(() => { proc.kill(); resolve([]); }, 30_000);

    proc.on('close', () => {
      clearTimeout(timer);
      // yt-dlp simpan file sebagai: subtitleBase.id.vtt atau subtitleBase.en.vtt
      const candidates = ['id', 'en', 'id-ID', 'en-US'].map(
        (lang) => `${subtitleBase}.${lang}.vtt`,
      );
      const vttFile = candidates.find((f) => fs.existsSync(f));

      if (!vttFile) { resolve([]); return; }

      try {
        const vttContent = fs.readFileSync(vttFile, 'utf-8');
        const segments = parseVtt(vttContent);
        // Cleanup file vtt
        fs.unlinkSync(vttFile);
        resolve(segments);
      } catch {
        resolve([]);
      }
    });

    proc.on('error', () => { clearTimeout(timer); resolve([]); });
  });
}

/** Parse VTT timestamp format: 00:01:23.456 → detik */
function vttTimeToSeconds(t: string): number {
  const parts = t.split(':').map(Number);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0];
}

function parseVtt(content: string): TranscriptSegment[] {
  const segments: TranscriptSegment[] = [];
  const blocks = content.split(/\n\n+/);

  for (const block of blocks) {
    const lines = block.trim().split('\n');
    // Cari baris timestamp: 00:00:00.000 --> 00:00:05.000
    const timeLine = lines.find((l) => l.includes('-->'));
    if (!timeLine) continue;

    const [startStr, endStr] = timeLine.split('-->').map((s) => s.trim().split(' ')[0]);
    const start = vttTimeToSeconds(startStr);
    const end = vttTimeToSeconds(endStr);

    // Teks: semua baris setelah timestamp, buang tag HTML & duplikat
    const text = lines
      .filter((l) => !l.includes('-->') && l.trim() && !/^\d+$/.test(l.trim()))
      .map((l) => l.replace(/<[^>]+>/g, '').trim())
      .filter(Boolean)
      .join(' ');

    if (text && end > start) {
      // Skip duplikat teks berurutan (VTT sering punya overlap)
      const last = segments[segments.length - 1];
      if (!last || last.text !== text) {
        segments.push({ start: Math.round(start * 100) / 100, end: Math.round(end * 100) / 100, text });
      }
    }
  }

  return segments;
}

// ─── WHISPER FALLBACK ──────────────────────────────────────────────────────────

async function transcribeWithWhisper(
  videoPath: string,
  cachePath: string,
): Promise<TranscriptSegment[]> {
  const audioPath = videoPath.replace(/\.[^.]+$/, '_audio_tmp.wav');
  try {
    const videoDuration = await getVideoDurationSeconds(videoPath);
    await extractSampledAudio(videoPath, audioPath, videoDuration);
    const segments = await runWhisper(audioPath);
    if (segments.length > 0) {
      fs.writeFileSync(cachePath, JSON.stringify(segments), 'utf-8');
    }
    return segments;
  } catch (err) {
    console.warn('Whisper fallback failed:', err);
    return [];
  } finally {
    if (fs.existsSync(audioPath)) fs.unlinkSync(audioPath);
  }
}

function getVideoDurationSeconds(videoPath: string): Promise<number> {
  return new Promise((resolve) => {
    const proc = spawn('ffprobe', [
      '-v', 'error', '-show_entries', 'format=duration',
      '-of', 'default=noprint_wrappers=1:nokey=1', videoPath,
    ]);
    let out = '';
    proc.stdout.on('data', (d) => { out += d.toString(); });
    proc.on('close', () => {
      const n = parseFloat(out.trim());
      resolve(!isNaN(n) && n > 0 ? n : 180);
    });
    proc.on('error', () => resolve(180));
  });
}

function extractSampledAudio(videoPath: string, audioPath: string, duration: number): Promise<void> {
  return new Promise((resolve, reject) => {
    let filterComplex: string;

    if (duration <= SAMPLE_INTERVAL) {
      filterComplex = '[0:a]aresample=16000,aformat=sample_fmts=s16:channel_layouts=mono[out]';
    } else {
      const parts: string[] = [];
      const labels: string[] = [];
      let idx = 0;
      for (let t = 0; t < duration; t += SAMPLE_INTERVAL) {
        const clipEnd = Math.min(t + SAMPLE_CLIP_DURATION, duration);
        const label = `s${idx}`;
        parts.push(`[0:a]atrim=start=${t}:end=${clipEnd},aresample=16000,aformat=sample_fmts=s16:channel_layouts=mono,adelay=${Math.round(t * 1000)}:all=1[${label}]`);
        labels.push(`[${label}]`);
        idx++;
      }
      filterComplex = parts.join(';') + ';' + labels.join('') + `amix=inputs=${labels.length}:normalize=0[out]`;
    }

    const proc = spawn('ffmpeg', ['-y', '-i', videoPath, '-filter_complex', filterComplex, '-map', '[out]', audioPath]);
    let stderr = '';
    proc.stderr.on('data', (d) => { stderr += d.toString(); });
    proc.on('close', (code) => {
      if (code === 0 && fs.existsSync(audioPath)) resolve();
      else reject(new Error(`ffmpeg sampling failed: ${stderr.slice(-300)}`));
    });
    proc.on('error', reject);
  });
}

function runWhisper(audioPath: string): Promise<TranscriptSegment[]> {
  return new Promise((resolve) => {
    const script = `
import json, sys
from faster_whisper import WhisperModel
model = WhisperModel("tiny", device="cpu", compute_type="int8")
segments, _ = model.transcribe(sys.argv[1], beam_size=1, language=None, word_timestamps=False)
result = [{"start": round(s.start, 2), "end": round(s.end, 2), "text": s.text.strip()} for s in segments]
print(json.dumps(result))
`.trim();

    const proc = spawn('python', ['-c', script, audioPath]);
    let stdout = '';
    proc.stdout.on('data', (d) => { stdout += d.toString(); });

    const timer = setTimeout(() => {
      proc.kill();
      console.warn('Whisper timeout — lanjut tanpa transkrip');
      resolve([]);
    }, TRANSCRIBE_TIMEOUT_MS);

    proc.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0) {
        try { resolve(JSON.parse(stdout.trim())); }
        catch { resolve([]); }
      } else {
        resolve([]);
      }
    });
    proc.on('error', () => { clearTimeout(timer); resolve([]); });
  });
}

// ─── UTILS ─────────────────────────────────────────────────────────────────────

export function formatTranscriptForPrompt(segments: TranscriptSegment[]): string {
  if (!segments || segments.length === 0) return '';
  return segments.map((s) => `[${s.start}s-${s.end}s] ${s.text}`).join('\n');
}