import { ClipSegment } from './types';

// List model yang dicoba
const MODELS_TO_TRY = [
  'gemini-1.5-flash',
  'gemini-2.5-flash',
  'gemini-1.5-pro',
  'gemini-pro'
];

async function callGeminiRawApi(
  modelName: string,
  apiKey: string,
  prompt: string
): Promise<ClipSegment[] | null> {
  try {
    console.log(`Mencoba request HTTP untuk model: ${modelName}...`);
    
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    // Selalu gunakan x-goog-api-key header untuk API Key resmi (termasuk format baru AQ.)
    headers['x-goog-api-key'] = apiKey;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1/models/${modelName}:generateContent`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json'
          }
        }),
      }
    );

    if (!response.ok) {
      const errText = await response.text();
      console.warn(`Model ${modelName} HTTP Error ${response.status}:`, errText);
      return null;
    }

    const data = await response.json();
    const responseText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!responseText) return null;

    const cleanedJson = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
    const parsedClips = JSON.parse(cleanedJson);

    if (Array.isArray(parsedClips) && parsedClips.length > 0) {
      console.log(`SUKSES menggunakan model: ${modelName}`);
      return parsedClips as ClipSegment[];
    }
  } catch (err: any) {
    console.warn(`Model ${modelName} gagal:`, err.message || err);
  }
  return null;
}

export async function analyzeVideoForViralClipsClient(
  videoTitle: string,
  durationSeconds: number,
  apiKey: string,
  heatmapData?: { start_time: number; end_time: number; value: number }[],
  transcript?: string,
): Promise<ClipSegment[]> {
  if (!apiKey || !apiKey.trim()) {
    return generateSmartHeuristicClipsClient(videoTitle, durationSeconds, heatmapData, transcript);
  }

  let heatmapContext = '';
  if (heatmapData && heatmapData.length > 0) {
    const peaks = [...heatmapData]
      .sort((a, b) => b.value - a.value)
      .slice(0, 5)
      .map((p) => `dari ${p.start_time}s sampai ${p.end_time}s (intensitas: ${p.value.toFixed(2)})`);
    heatmapContext = `\nCRITICAL: YouTube heatmap menunjukkan segmen paling banyak ditonton ulang:\n${peaks.join('\n')}\nPrioritaskan timestamp klip di dekat atau mencakup peak ini!`;
  }

  let transcriptContext = '';
  if (transcript && transcript.length > 0) {
    const maxChars = 12000;
    const trimmed = transcript.length > maxChars
      ? transcript.slice(0, maxChars) + '\n...[transkrip dipotong]'
      : transcript;
    transcriptContext = `\n\nTRANSKRIPSI VIDEO (dengan timestamp per segmen):\n${trimmed}\n\nGunakan transkrip di atas untuk:\n1. Menentukan bagian paling menarik berdasarkan ISI KONTEN\n2. Mengisi field "quote" dengan 1 kalimat terbaik/paling impactful dari pembicara dalam rentang klip tersebut (ambil langsung dari transkrip, bukan karangan).`;
  }

  const prompt = `Kamu adalah editor TikTok, Reels, dan YouTube Shorts yang ahli memilih klip viral.
Analisis video berjudul "${videoTitle}" dengan durasi ${durationSeconds} detik.${heatmapContext}${transcriptContext}

Hasilkan 15 hingga 20 segmen klip pendek yang sangat engaging dan berpotensi viral.
Aturan:
- Durasi setiap klip WAJIB antara 15 detik hingga 120 detik. JANGAN melebihi 120 detik.
- Kalau range populer terlalu panjang, pecah jadi beberapa klip berurutan masing-masing maksimal 120 detik.
- Kembalikan HANYA array JSON valid sesuai struktur TypeScript berikut:
[
  {
    "id": "clip-1",
    "title": "Judul klip yang singkat dan menarik",
    "hook": "Kalimat pembuka hook yang kuat",
    "quote": "Kutipan terbaik dari pembicara dalam klip ini (langsung dari transkrip, max 15 kata)",
    "summary": "Ringkasan singkat isi klip ini",
    "startTime": 1.0,
    "endTime": 8.0,
    "duration": 7.0,
    "viralScore": 95,
    "suggestedCaption": "Caption viral dengan hashtag #viral #podcast #shorts",
    "tags": ["podcast", "insights", "tech"],
    "hookType": "shocking",
    "recommendedFraming": "center"
  }
]

Aturan tambahan:
- viralScore harus integer antara 75 dan 99.
- hookType harus salah satu dari: "question", "shocking", "story", "controversial", "insightful".
- recommendedFraming harus salah satu dari: "center", "speaker_left", "speaker_right", "stacked_split", "blur_bg".
- Pastikan startTime dan endTime BENAR-BENAR dalam rentang durasi video (0 hingga ${durationSeconds} detik).
- Field "quote" WAJIB diisi dengan kalimat yang diambil langsung dari transkrip jika transkrip tersedia (tidak boleh kosong atau dibuat-buat).`;

  // Coba model secara berurutan dengan HTTP call langsung
  for (const modelName of MODELS_TO_TRY) {
    const res = await callGeminiRawApi(modelName, apiKey, prompt);
    if (res) return res;
  }

  console.warn('Semua model Gemini gagal diakses, menggunakan heuristic fallback.');
  return generateSmartHeuristicClipsClient(videoTitle, durationSeconds, heatmapData, transcript);
}

function generateSmartHeuristicClipsClient(
  title: string,
  duration: number,
  heatmapData?: { start_time: number; end_time: number; value: number }[],
  transcript?: string,
): ClipSegment[] {
  // Parse transkrip teks [start-end] ke segment array
  const localSegments: { start: number; end: number; text: string }[] = [];
  if (transcript) {
    const lines = transcript.split('\n');
    for (const line of lines) {
      const match = line.match(/^\[([\d.]+)s-([\d.]+)s\]\s+(.*)$/);
      if (match) {
        localSegments.push({
          start: parseFloat(match[1]),
          end: parseFloat(match[2]),
          text: match[3].trim()
        });
      }
    }
  }
  const d = Math.max(10, duration);
  const cleanTitle = title.replace(/[_\-\(\)#]/g, ' ').replace(/\s+/g, ' ').trim();
  const titleKeywords = cleanTitle.split(' ').filter((w) => w.length > 3).slice(0, 3);
  const topic = titleKeywords.length > 0 ? titleKeywords.join(' ') : 'Topik Utama';
  const isSports = /vs|goal|match|highlight|sepakbola|football|bola|lapangan|pertandingan/i.test(cleanTitle);
  const defaultFraming = isSports ? ('blur_bg' as const) : ('center' as const);

  const segmentsList: { start: number; end: number; title: string; hook: string }[] = [];

  if (heatmapData && heatmapData.length > 0) {
    const sortedPeaks = [...heatmapData].sort((a, b) => b.value - a.value);
    let clipIndex = 1;
    for (const peak of sortedPeaks) {
      if (segmentsList.length >= 20) break;
      const peakDuration = peak.end_time - peak.start_time;
      const maxClipDuration = 120;
      if (peakDuration > maxClipDuration) {
        let currentStart = peak.start_time;
        let partIndex = 1;
        while (currentStart < peak.end_time && segmentsList.length < 20) {
          const currentEnd = Math.min(peak.end_time, currentStart + maxClipDuration);
          if (currentEnd - currentStart >= 10) {
            segmentsList.push({
              start: currentStart, end: currentEnd,
              title: `[Momen Populer Puncak ${clipIndex} - Bagian ${partIndex}] ${topic}`,
              hook: isSports ? `"Puncak aksi seru bagian ke-${partIndex}!"` : `"Kelanjutan bagian ke-${partIndex} dari cuplikan paling dicari!"`,
            });
            partIndex++;
          }
          currentStart = currentEnd;
        }
      } else {
        let start = peak.start_time;
        let end = peak.end_time;
        if (end - start < 15) end = Math.min(d, start + 30);
        segmentsList.push({
          start, end,
          title: `[Momen Terpopuler Puncak ${clipIndex}] ${topic}`,
          hook: isSports ? `"Detik-detik aksi terpopuler!"` : `"Segmen perbincangan terhangat!"`,
        });
      }
      clipIndex++;
    }
  }

  if (segmentsList.length < 15) {
    const sliceCount = 15 - segmentsList.length;
    const sliceDuration = d / (sliceCount + 1);
    for (let i = 0; i < sliceCount; i++) {
      const start = (i + 0.5) * sliceDuration;
      const end = Math.min(d, start + Math.min(60, sliceDuration * 0.8));
      if (end - start >= 10) {
        segmentsList.push({
          start, end,
          title: isSports ? `Aksi Pilihan - Bagian ${i + 1}` : `Segmen Menarik ${topic} - Bagian ${i + 1}`,
          hook: isSports ? `"Aksi pilihan dari laga seru!"` : `"Penjelasan menarik dari pembahasan ini."`,
        });
      }
    }
  }

  const hookTypes: ('question' | 'shocking' | 'story' | 'controversial' | 'insightful')[] = [
    'shocking', 'question', 'insightful', 'controversial', 'story',
  ];

  return segmentsList.slice(0, 20).map((seg, idx) => {
    let s = Math.max(0, seg.start);
    let e = Math.min(d, seg.end);
    if (s >= e) s = Math.max(0, e - 15);

    // Cari quote asli dari transkrip Whisper lokal pada rentang s sampai e
    let realQuote = '';
    const matchingSegs = localSegments.filter(ls => ls.end >= s && ls.start <= e);
    if (matchingSegs.length > 0) {
      // Gabungkan 2 segment pertama sebagai quote representatif (max 15 kata)
      const fullText = matchingSegs.map(ms => ms.text).join(' ');
      const words = fullText.split(' ');
      realQuote = words.slice(0, 15).join(' ');
      if (words.length > 15) realQuote += '...';
    }

    return {
      id: `clip-${idx + 1}`,
      title: seg.title,
      hook: seg.hook,
      quote: realQuote || seg.hook.replace(/["']/g, ''),
      summary: realQuote ? `Klip transkrip asli: "${realQuote}"` : `Hasil ekstraksi otomatis segmen durasi pendek untuk ${topic}.`,
      startTime: Number(s.toFixed(1)),
      endTime: Number(e.toFixed(1)),
      duration: Number((e - s).toFixed(1)),
      viralScore: 99 - idx * 2 > 75 ? 99 - idx * 2 : 75,
      suggestedCaption: isSports
        ? `Momen luar biasa! ⚽🔥 #${titleKeywords[0] || 'sports'} #shorts`
        : `Poin penting yang wajib dicatat! 💡 #${titleKeywords[0] || 'tips'} #reels`,
      tags: isSports ? ['sports', 'highlights'] : ['knowledge', 'tips'],
      hookType: hookTypes[idx % hookTypes.length],
      recommendedFraming: defaultFraming,
    };
  });
}