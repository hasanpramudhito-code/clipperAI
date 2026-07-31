import { GoogleGenerativeAI } from '@google/generative-ai';
import { ClipSegment } from './types';

export async function analyzeVideoForViralClips(
  videoTitle: string,
  durationSeconds: number,
  userApiKey?: string,
  customPrompt?: string,
  heatmapData?: { start_time: number; end_time: number; value: number }[],
  transcript?: string,
): Promise<ClipSegment[]> {
  const apiKey = userApiKey || process.env.GEMINI_API_KEY;

  if (apiKey) {
    try {
      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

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
        transcriptContext = `\n\nTRANSKRIPSI VIDEO (dengan timestamp per segmen):\n${trimmed}\n\nGunakan transkrip di atas untuk:\n1. Menentukan bagian paling menarik berdasarkan ISI KONTEN\n2. Mengisi field "quote" dengan 1 kalimat terbaik/paling impactful dari pembicara dalam rentang klip tersebut (ambil langsung dari transkrip, bukan karangan). Kalau ada transkrip, field "quote" harus terisi.`;
      }

      const prompt = `Kamu adalah editor TikTok, Reels, dan YouTube Shorts yang ahli memilih klip viral.
Analisis video berjudul "${videoTitle}" dengan durasi ${durationSeconds} detik.${heatmapContext}${transcriptContext}

Hasilkan 15 hingga 20 segmen klip pendek yang sangat engaging dan berpotensi viral.
Aturan:
- Durasi setiap klip WAJIB antara 15 detik hingga 120 detik. JANGAN melebihi 120 detik.
- Kalau range populer terlalu panjang, pecah jadi beberapa klip berurutan masing-masing maksimal 120 detik.
- Kembalikan HANYA array JSON valid sesuai struktur TypeScript berikut tanpa markdown wrapping:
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
- Field "quote" WAJIB diisi dengan kalimat yang diambil langsung dari transkrip jika transkrip tersedia (tidak boleh kosong atau dibuat-buat).
${customPrompt ? `Instruksi tambahan dari user: ${customPrompt}` : ''}`;

      const result = await model.generateContent(prompt);
      const responseText = result.response.text();
      const cleanedJson = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
      const parsedClips: ClipSegment[] = JSON.parse(cleanedJson);

      if (Array.isArray(parsedClips) && parsedClips.length > 0) {
        return parsedClips;
      }
    } catch (err) {
      console.warn('Gemini API call failed, falling back to heuristic:', err);
    }
  }

  return generateSmartHeuristicClips(videoTitle, durationSeconds, heatmapData);
}

function generateSmartHeuristicClips(
  title: string,
  duration: number,
  heatmapData?: { start_time: number; end_time: number; value: number }[],
): ClipSegment[] {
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
    return {
      id: `clip-${idx + 1}`,
      title: seg.title,
      hook: seg.hook,
      quote: seg.hook.replace(/["']/g, ""),
      summary: `Hasil ekstraksi otomatis segmen durasi pendek untuk ${topic}.`,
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