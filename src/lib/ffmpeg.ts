import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import { RenderRequest } from './types';

/** Convert CSS hex (#ffff00) to FFmpeg color format (0xFFFF00). Named colors pass through. */
function toFfmpegColor(color: string): string {
  const hex = color.trim();
  if (hex.startsWith('#') && /^#[0-9a-fA-F]{6}$/.test(hex)) {
    return '0x' + hex.slice(1).toUpperCase();
  }
  return hex; // already a named color like "yellow", "white", etc.
}

export function getVideoDuration(filePath: string): Promise<number> {
  return new Promise((resolve) => {
    const ffprobe = spawn('ffprobe', [
      '-v', 'error',
      '-show_entries', 'format=duration',
      '-of', 'default=noprint_wrappers=1:nokey=1',
      filePath,
    ]);

    let output = '';
    ffprobe.stdout.on('data', (data) => { output += data.toString(); });
    ffprobe.on('close', () => {
      const duration = parseFloat(output.trim());
      resolve(!isNaN(duration) && duration > 0 ? duration : 180);
    });
    ffprobe.on('error', () => resolve(180));
  });
}

/**
 * Podcast-style quote overlay:
 * - Semi-transparent dark box di tengah frame
 * - Tanda kutip besar di atas
 * - Teks quote bold di tengah
 * Semua via FFmpeg drawbox + drawtext, tidak butuh library tambahan.
 */
function buildQuoteFilter(rawQuote: string, hasFont: boolean): string {
  const fontParam = hasFont ? `:fontfile='C\\:/Windows/Fonts/arialbd.ttf'` : '';
  const fontParamLight = hasFont ? `:fontfile='C\\:/Windows/Fonts/arial.ttf'` : '';

  // Sanitasi teks — buang karakter berbahaya untuk FFmpeg filter string
  const clean = rawQuote
    .replace(/['""\u201c\u201d\u2018\u2019]/g, '')
    .replace(/[:=,\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120); // max 120 karakter

  // Wrap teks: ~30 karakter per baris supaya tidak overflow
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if ((current + ' ' + word).trim().length > 30) {
      if (current) lines.push(current.trim());
      current = word;
    } else {
      current = (current + ' ' + word).trim();
    }
  }
  if (current) lines.push(current.trim());

  // FFmpeg drawtext tidak support multiline — render baris satu per satu
  const lineHeight = 38;
  const totalTextH = lines.length * lineHeight;
  const boxH = totalTextH + 80; // padding atas bawah
  const boxY = '(h-' + boxH + ')/2';

  // Background box gelap
  const boxFilter = `drawbox=x=60:y=${boxY}:w=iw-120:h=${boxH}:color=black@0.72:t=fill`;

  // Tanda kutip buka
  const quoteMarkFilter = `drawtext=text=\u201c${fontParam}:fontcolor=0xF59E0B:fontsize=52:x=(w-tw)/2:y=${boxY}+8`;

  // Baris teks quote
  const textFilters = lines.map((line, i) => {
    const y = `${boxY}+52+${i * lineHeight}`;
    return `drawtext=text='${line}'${fontParamLight}:fontcolor=white:fontsize=26:x=(w-tw)/2:y=${y}:shadowcolor=black@0.8:shadowx=1:shadowy=1`;
  });

  return [boxFilter, quoteMarkFilter, ...textFilters].join(',');
}
export async function processAndRenderClip(request: RenderRequest): Promise<string> {
  const uploadsDir = path.join(process.cwd(), 'public', 'uploads');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  const outputFileName = `clip_${request.clipId}_${Date.now()}.mp4`;
  const outputPath = path.join(uploadsDir, outputFileName);

  // 1. Clamp start/end to actual video duration
  const actualVideoDuration = await getVideoDuration(request.videoPath);

  let validStartTime = Math.max(0, request.startTime);
  if (validStartTime >= actualVideoDuration) {
    validStartTime = Math.max(0, actualVideoDuration - 5);
  }

  let validDuration = Math.max(1, request.endTime - request.startTime);
  if (validStartTime + validDuration > actualVideoDuration) {
    validDuration = Math.max(1, actualVideoDuration - validStartTime);
  }

  // 2. Build video filter
  let videoFilter = '';

  if (request.aspectRatio === '9:16') {
    switch (request.framingMode) {
      case 'speaker_left':
        videoFilter = 'crop=ih*9/16:ih:(iw-ih*9/16)*0.15:0,scale=1080:1920';
        break;
      case 'speaker_right':
        videoFilter = 'crop=ih*9/16:ih:(iw-ih*9/16)*0.85:0,scale=1080:1920';
        break;
      case 'stacked_split':
        videoFilter = 'split=2[v1][v2];[v1]crop=iw/2:ih:0:0,scale=1080:960[top];[v2]crop=iw/2:ih:iw/2:0,scale=1080:960[bot];[top][bot]vstack';
        break;
      case 'auto_track':
        videoFilter = 'crop=ih*9/16:ih:(iw-ih*9/16)*(0.15+0.70*(1/(1+exp(-3*(mod(t,6)-3))))):0,scale=1080:1920';
        break;
      case 'blur_bg':
        videoFilter = 'split=2[v1][v2];[v1]scale=1080:1920,boxblur=20:5[bg];[v2]scale=1080:-1[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2';
        break;
      case 'center':
      default:
        videoFilter = 'crop=ih*9/16:ih:(iw-ih*9/16)/2:0,scale=1080:1920';
        break;
    }
  } else if (request.aspectRatio === '1:1') {
    videoFilter = 'crop=ih:ih:(iw-ih)/2:0,scale=1080:1080';
  } else {
    videoFilter = 'scale=1920:1080';
  }

  // 3. Subtitle overlay
  if (request.subtitleSettings?.enabled) {
    const fontColor = toFfmpegColor(request.subtitleSettings.fontColor || 'yellow');
    const posY = request.subtitleSettings.position === 'center' ? 'h/2' : 'h*0.82';

    const fontPath = 'C\\:/Windows/Fonts/arial.ttf';
    const fontParam = fs.existsSync('C:/Windows/Fonts/arial.ttf') ? `:fontfile='${fontPath}'` : '';

    const rawText = request.subtitleText || 'AI VIRAL SHORT';
    const cleanText = rawText.replace(/['""\u201c\u201d]/g, '').replace(/[:=,]/g, ' ').replace(/\s+/g, ' ').trim();

    const textFilter = `drawtext=text='${cleanText}'${fontParam}:fontcolor=${fontColor}:fontsize=36:x=(w-tw)/2:y=${posY}:box=1:boxcolor=black@0.6:boxborderw=8`;
    videoFilter = videoFilter ? `${videoFilter},${textFilter}` : textFilter;
  }

  const args: string[] = [
    '-y',
    '-ss', validStartTime.toFixed(2),
    '-i', request.videoPath,
    '-t', validDuration.toFixed(2),
  ];

  if (videoFilter) args.push('-vf', videoFilter);

  args.push(
    '-c:v', 'libx264',
    '-preset', 'ultrafast',
    '-crf', '20',
    '-c:a', 'aac',
    '-b:a', '192k',
    '-ar', '44100',
    outputPath,
  );

  return new Promise((resolve, reject) => {
    console.log('FFmpeg:', args.join(' '));
    const ffmpeg = spawn('ffmpeg', args);

    let stderr = '';
    ffmpeg.stderr.on('data', (data) => { stderr += data.toString(); });

    ffmpeg.on('close', (code) => {
      if (code === 0 && fs.existsSync(outputPath) && fs.statSync(outputPath).size > 1000) {
        resolve(`/api/video/uploads/${outputFileName}`);
        return;
      }
      console.warn('FFmpeg primary failed, retrying without subtitle:', stderr.slice(-300));
      const cleanFilter = videoFilter.split(',drawtext')[0];
      const nextRetry = cleanFilter && cleanFilter !== videoFilter
        ? retryWithCleanFilter(request.videoPath, validStartTime, validDuration, cleanFilter, outputPath)
        : retrySimpleCut(request.videoPath, validStartTime, validDuration, outputPath);

      nextRetry.then(resolve).catch(() =>
        retrySimpleCut(request.videoPath, validStartTime, validDuration, outputPath).then(resolve).catch(reject)
      );
    });

    ffmpeg.on('error', (err) => {
      console.error('FFmpeg spawn error:', err);
      retrySimpleCut(request.videoPath, validStartTime, validDuration, outputPath).then(resolve).catch(reject);
    });
  });
}

function retryWithCleanFilter(inputPath: string, startTime: number, duration: number, videoFilter: string, outputPath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const proc = spawn('ffmpeg', [
      '-y', '-ss', startTime.toFixed(2), '-i', inputPath, '-t', duration.toFixed(2),
      '-vf', videoFilter, '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '20',
      '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', outputPath,
    ]);
    proc.on('close', (code) => {
      if (code === 0 && fs.existsSync(outputPath) && fs.statSync(outputPath).size > 1000) {
        resolve(`/api/video/uploads/${path.basename(outputPath)}`);
      } else {
        reject(new Error('retryWithCleanFilter failed'));
      }
    });
    proc.on('error', reject);
  });
}

function retrySimpleCut(inputPath: string, startTime: number, duration: number, outputPath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const proc = spawn('ffmpeg', [
      '-y', '-ss', startTime.toFixed(2), '-i', inputPath, '-t', duration.toFixed(2),
      '-c:v', 'libx264', '-preset', 'ultrafast', '-c:a', 'aac', '-b:a', '192k', outputPath,
    ]);
    proc.on('close', (code) => {
      if (code === 0 && fs.existsSync(outputPath) && fs.statSync(outputPath).size > 1000) {
        resolve(`/api/video/uploads/${path.basename(outputPath)}`);
      } else {
        reject(new Error('FFmpeg processing failed completely.'));
      }
    });
    proc.on('error', reject);
  });
}