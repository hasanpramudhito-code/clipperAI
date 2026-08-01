import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import { TranscriptSegment } from './whisper';
import { ClipSegment } from './types';

// ─── KEYWORD MULTILINGUAL ─────────────────────────────────────────────────────

const SPORTS_KEYWORDS = {
  goal:      ['gol', 'goool', 'gooool', 'goal', 'goaaaal', 'هدف', 'hadaf', 'but', 'tor'],
  chance:    ['peluang', 'kesempatan', 'chance', 'opportunity', 'shot', 'فرصة', 'oportunidad', 'chute'],
  danger:    ['tendangan', 'sepakan', 'volley', 'header', 'sundulan', 'kick', 'ركلة', 'tiro'],
  penalty:   ['penalti', 'penalty', 'pk', 'pinalti', 'ركلة جزاء', 'penalto'],
  card:      ['kartu', 'kartu merah', 'kartu kuning', 'red card', 'yellow card', 'بطاقة', 'tarjeta'],
  offside:   ['offside', 'ofsaid', 'تسلل', 'fuera de juego'],
  save:      ['save', 'tangkap', 'blok', 'block', 'تصدي', 'parada'],
  foul:      ['pelanggaran', 'foul', 'tackle', 'مخالفة', 'falta'],
  corner:    ['corner', 'tendangan sudut', 'sepak pojok', 'ركنية'],
  freekick:  ['tendangan bebas', 'free kick', 'freekick', 'ضربة حرة', 'tiro libre'],
};

// Bobot tiap kategori untuk scoring
const KEYWORD_WEIGHTS: Record<string, number> = {
  goal: 10,
  chance: 6,
  danger: 5,
  penalty: 8,
  card: 7,
  offside: 4,
  save: 6,
  foul: 3,
  corner: 3,
  freekick: 4,
};

// ─── LOUDNESS ANALYSIS VIA FFMPEG ────────────────────────────────────────────

export interface LoudnessSample {
  time: number;   // detik
  loudness: number; // dBFS (semakin dekat 0 semakin keras)
}

/**
 * Analisis loudness audio tiap N detik via FFmpeg astats filter.
 * Return array {time, loudness} dalam dBFS.
 */
export async function analyzeLoudness(
  videoPath: string,
  intervalSeconds = 3,
): Promise<LoudnessSample[]> {
  return new Promise((resolve) => {
    const proc = spawn('ffmpeg', [
      '-i', videoPath,
      '-af', `astats=metadata=1:reset=${intervalSeconds},ametadata=print:key=lavfi.astats.Overall.RMS_level:file=-`,
      '-vn', '-f', 'null', '-',
    ]);

    let stderr = '';
    proc.stderr.on('data', (d) => { stderr += d.toString(); });

    let stdout = '';
    proc.stdout.on('data', (d) => { stdout += d.toString(); });

    const timer = setTimeout(() => { proc.kill(); resolve([]); }, 5 * 60 * 1000);

    proc.on('close', () => {
      clearTimeout(timer);
      const samples = parseLoudnessOutput(stdout + stderr, intervalSeconds);
      resolve(samples);
    });
    proc.on('error', () => { clearTimeout(timer); resolve([]); });
  });
}

function parseLoudnessOutput(output: string, interval: number): LoudnessSample[] {
  const samples: LoudnessSample[] = [];
  const lines = output.split('\n');
  let frameIndex = 0;

  for (const line of lines) {
    // Format: lavfi.astats.Overall.RMS_level=-23.4
    if (line.includes('lavfi.astats.Overall.RMS_level=')) {
      const val = parseFloat(line.split('=')[1]);
      if (!isNaN(val)) {
        samples.push({
          time: frameIndex * interval,
          loudness: val,
        });
        frameIndex++;
      }
    }
  }
  return samples;
}

// ─── SPIKE DETECTION ─────────────────────────────────────────────────────────

export interface MomentScore {
  startTime: number;
  endTime: number;
  score: number;
  reasons: string[];
}

/**
 * Deteksi spike volume — segmen yang loudness-nya jauh di atas rata-rata.
 * Tiap spike diberi skor berdasarkan seberapa jauh di atas median.
 */
function detectLoudnessSpikes(
  samples: LoudnessSample[],
  windowSeconds = 30,
): MomentScore[] {
  if (samples.length === 0) return [];

  // Hitung median loudness (abaikan -inf / silence)
  const validSamples = samples.filter(s => s.loudness > -60 && isFinite(s.loudness));
  if (validSamples.length === 0) return [];

  const sorted = [...validSamples].sort((a, b) => a.loudness - b.loudness);
  const median = sorted[Math.floor(sorted.length / 2)].loudness;
  const threshold = median + 6; // 6dB di atas median = spike signifikan

  const moments: MomentScore[] = [];
  let inSpike = false;
  let spikeStart = 0;
  let maxLoudness = -Infinity;

  for (const sample of samples) {
    if (sample.loudness >= threshold) {
      if (!inSpike) {
        inSpike = true;
        spikeStart = Math.max(0, sample.time - 5); // mulai 5 detik sebelum spike
        maxLoudness = sample.loudness;
      } else {
        maxLoudness = Math.max(maxLoudness, sample.loudness);
      }
    } else {
      if (inSpike) {
        const spikeEnd = Math.min(sample.time + windowSeconds, sample.time + 25);
        const dB = maxLoudness - median;
        moments.push({
          startTime: spikeStart,
          endTime: spikeEnd,
          score: Math.min(10, Math.round(dB * 1.2)), // max score 10
          reasons: [`Volume spike +${dB.toFixed(1)}dB di atas median`],
        });
        inSpike = false;
        maxLoudness = -Infinity;
      }
    }
  }

  return moments;
}

// ─── KEYWORD SCORING ─────────────────────────────────────────────────────────

function scoreTranscriptSegments(
  segments: TranscriptSegment[],
  windowSeconds = 30,
): MomentScore[] {
  const moments: MomentScore[] = [];

  for (const seg of segments) {
    const textLower = seg.text.toLowerCase();
    let segScore = 0;
    const reasons: string[] = [];

    for (const [category, keywords] of Object.entries(SPORTS_KEYWORDS)) {
      for (const kw of keywords) {
        if (textLower.includes(kw.toLowerCase())) {
          const weight = KEYWORD_WEIGHTS[category] || 3;
          segScore += weight;
          reasons.push(`"${kw}" (${category})`);
          break; // satu kategori cukup satu kali
        }
      }
    }

    if (segScore > 0) {
      moments.push({
        startTime: Math.max(0, seg.start - 5),
        endTime: seg.end + Math.min(windowSeconds, 25),
        score: segScore,
        reasons,
      });
    }
  }

  return moments;
}

// ─── MERGE & RANK ─────────────────────────────────────────────────────────────

function mergeMoments(moments: MomentScore[], minGap = 15): MomentScore[] {
  if (moments.length === 0) return [];

  const sorted = [...moments].sort((a, b) => a.startTime - b.startTime);
  const merged: MomentScore[] = [{ ...sorted[0] }];

  for (let i = 1; i < sorted.length; i++) {
    const last = merged[merged.length - 1];
    const curr = sorted[i];

    if (curr.startTime <= last.endTime + minGap) {
      // Merge: ambil range terluas, gabung score & reasons
      last.endTime = Math.max(last.endTime, curr.endTime);
      last.score += curr.score;
      last.reasons = Array.from(new Set([...last.reasons, ...curr.reasons]));
    } else {
      merged.push({ ...curr });
    }
  }

  return merged;
}

// ─── PUBLIC: GENERATE SPORTS CLIPS ───────────────────────────────────────────

/**
 * Analisis video sepak bola / olahraga dan return ClipSegment[] berdasarkan
 * kombinasi loudness spike + keyword komentator multilingual.
 */
export async function analyzeSportsVideo(
  videoPath: string,
  duration: number,
  transcriptSegments: TranscriptSegment[],
  videoTitle: string,
): Promise<ClipSegment[]> {
  console.log('Menganalisis video olahraga: loudness + keyword multilingual...');

  // 1. Loudness analysis (paralel dengan keyword scoring)
  const [loudnessSamples] = await Promise.all([
    analyzeLoudness(videoPath, 3),
  ]);

  // 2. Deteksi momen dari dua sinyal
  const loudnessMoments = detectLoudnessSpikes(loudnessSamples, 30);
  const keywordMoments = scoreTranscriptSegments(transcriptSegments, 30);

  console.log(`Loudness spikes: ${loudnessMoments.length}, Keyword hits: ${keywordMoments.length}`);

  // 3. Gabungkan & merge
  const allMoments = mergeMoments([...loudnessMoments, ...keywordMoments]);

  // 4. Sort by score descending, ambil top 20
  const topMoments = allMoments
    .sort((a, b) => b.score - a.score)
    .slice(0, 20);

  if (topMoments.length === 0) {
    console.log('Tidak ada momen terdeteksi, fallback ke pembagian merata.');
    return generateEvenSportsClips(duration, videoTitle);
  }

  // 5. Build ClipSegment
  const cleanTitle = videoTitle.replace(/[_\-\(\)#]/g, ' ').replace(/\s+/g, ' ').trim();
  const hookTypes: ('shocking' | 'question' | 'story' | 'controversial' | 'insightful')[] = [
    'shocking', 'story', 'shocking', 'controversial', 'shocking',
  ];

  return topMoments.map((moment, idx) => {
    let start = Math.max(0, moment.startTime);
    let end = Math.min(duration, moment.endTime);
    // Clamp durasi antara 15-90 detik
    if (end - start < 15) end = Math.min(duration, start + 30);
    if (end - start > 90) end = start + 90;
    if (start >= end) start = Math.max(0, end - 30);

    const reason = moment.reasons.slice(0, 2).join(', ');
    const isGoal = moment.reasons.some(r =>
      SPORTS_KEYWORDS.goal.some(kw => r.toLowerCase().includes(kw))
    );

    return {
      id: `clip-${idx + 1}`,
      title: isGoal
        ? `⚽ GOL! Momen ${idx + 1} — ${cleanTitle}`
        : `🔥 Momen Krusial ${idx + 1} — ${cleanTitle}`,
      hook: isGoal
        ? 'Detik-detik momen GOL yang tidak boleh kamu lewatkan!'
        : 'Momen paling menegangkan dari pertandingan ini!',
      quote: reason || 'Momen penting terdeteksi dari audio pertandingan',
      summary: `Terdeteksi via: ${moment.reasons.join(', ')}. Skor momen: ${moment.score}`,
      startTime: Number(start.toFixed(1)),
      endTime: Number(end.toFixed(1)),
      duration: Number((end - start).toFixed(1)),
      viralScore: Math.min(99, 75 + moment.score * 2),
      suggestedCaption: isGoal
        ? `GOL SPEKTAKULER! ⚽🔥 Momen yang bikin merinding! #${cleanTitle.split(' ')[0]} #football #shorts`
        : `Momen PALING menegangkan! 😱 #${cleanTitle.split(' ')[0]} #football #shorts`,
      tags: ['football', 'sports', 'highlights', 'viral'],
      hookType: hookTypes[idx % hookTypes.length],
      recommendedFraming: 'blur_bg' as const,
    };
  });
}

function generateEvenSportsClips(duration: number, title: string): ClipSegment[] {
  const cleanTitle = title.replace(/[_\-\(\)#]/g, ' ').trim();
  const count = Math.min(15, Math.floor(duration / 60));
  const clips: ClipSegment[] = [];
  const interval = duration / (count + 1);

  for (let i = 0; i < count; i++) {
    const start = (i + 0.5) * interval;
    const end = Math.min(duration, start + 45);
    clips.push({
      id: `clip-${i + 1}`,
      title: `Highlights Bagian ${i + 1} — ${cleanTitle}`,
      hook: 'Momen pilihan dari pertandingan seru ini!',
      quote: 'Highlights otomatis dari pertandingan',
      summary: 'Segmen otomatis dari video olahraga.',
      startTime: Number(start.toFixed(1)),
      endTime: Number(end.toFixed(1)),
      duration: Number((end - start).toFixed(1)),
      viralScore: 80,
      suggestedCaption: `Highlights pertandingan! ⚽ #${cleanTitle.split(' ')[0]} #football #shorts`,
      tags: ['football', 'sports', 'highlights'],
      hookType: 'shocking',
      recommendedFraming: 'blur_bg' as const,
    });
  }
  return clips;
}