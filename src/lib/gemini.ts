import { GoogleGenerativeAI } from '@google/generative-ai';
import { ClipSegment } from './types';

export async function analyzeVideoForViralClips(
  videoTitle: string,
  durationSeconds: number,
  userApiKey?: string,
  customPrompt?: string,
  heatmapData?: { start_time: number; end_time: number; value: number }[]
): Promise<ClipSegment[]> {
  const apiKey = userApiKey || process.env.GEMINI_API_KEY;

  if (apiKey) {
    try {
      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

      // Identify most replayed timestamps if heatmap exists
      let heatmapContext = '';
      if (heatmapData && heatmapData.length > 0) {
        // Sort by value descending and take top 5 peaks
        const peaks = [...heatmapData]
          .sort((a, b) => b.value - a.value)
          .slice(0, 5)
          .map(p => `from ${p.start_time}s to ${p.end_time}s (intensity: ${p.value.toFixed(2)})`);
        heatmapContext = `\nCRITICAL: YouTube heatmap shows the most replayed / popular segments at these intervals:\n${peaks.join('\n')}\nPrioritize selecting clip timestamps near or covering these peaks!`;
      }

      const prompt = `You are a viral TikTok, Reels, and YouTube Shorts editor expert.
Analyze a video titled "${videoTitle}" with duration of ${durationSeconds} seconds.${heatmapContext}

Generate 15 to 20 highly engaging, viral-potential short clip segments.
Rules:
- IMPORTANT: Duration of each clip must be strictly between 15 seconds and 120 seconds (2 minutes). Do NOT exceed 120 seconds.
- If a popular/high-intensity heatmap range is long, divide it into multiple consecutive clips (e.g. part 1, part 2) of maximum 120 seconds each.
- Return ONLY a valid JSON array matching this TypeScript structure without markdown wrapping:
[
  {
    "id": "clip-1",
    "title": "Short punchy clip title",
    "hook": "Strong opening hook sentence",
    "summary": "Brief summary of what happens in this clip",
    "startTime": 1.0,
    "endTime": 8.0,
    "duration": 7.0,
    "viralScore": 95,
    "suggestedCaption": "Viral caption with hashtags #viral #podcast #shorts",
    "tags": ["podcast", "insights", "tech"],
    "hookType": "shocking",
    "recommendedFraming": "center"
  }
]

Rules:
- viralScore must be an integer between 75 and 99.
- hookType must be one of: "question", "shocking", "story", "controversial", "insightful".
- recommendedFraming must be one of: "center", "speaker_left", "speaker_right", "stacked_split", "blur_bg".
- Ensure startTime and endTime are STRICTLY within the video duration (0 to ${durationSeconds} seconds).
${customPrompt ? `Additional user instructions: ${customPrompt}` : ''}`;

      const result = await model.generateContent(prompt);
      const responseText = result.response.text();
      
      const cleanedJson = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
      const parsedClips: ClipSegment[] = JSON.parse(cleanedJson);
      
      if (Array.isArray(parsedClips) && parsedClips.length > 0) {
        return parsedClips;
      }
    } catch (err) {
      console.warn('Gemini AI API call failed or key invalid, falling back to Smart Heuristic Engine:', err);
    }
  }

  return generateSmartHeuristicClips(videoTitle, durationSeconds, heatmapData);
}

function generateSmartHeuristicClips(
  title: string,
  duration: number,
  heatmapData?: { start_time: number; end_time: number; value: number }[]
): ClipSegment[] {
  const d = Math.max(10, duration);
  
  const cleanTitle = title.replace(/[_\-\(\)#]/g, ' ').replace(/\s+/g, ' ').trim();
  const titleKeywords = cleanTitle.split(' ').filter(w => w.length > 3).slice(0, 3);
  const topic = titleKeywords.length > 0 ? titleKeywords.join(' ') : 'Topik Utama';

  // Check if title has sports keywords
  const isSports = /vs|goal|match|highlight|sepakbola|football|bola|lapangan|pertandingan/i.test(cleanTitle);
  const defaultFraming = isSports ? ('blur_bg' as const) : ('center' as const);

  // Generate dynamic segment list up to 20 clips based on duration & heatmap peaks
  const segmentsList: { start: number; end: number; title: string; hook: string }[] = [];
  
  if (heatmapData && heatmapData.length > 0) {
    // Sort peaks descending by replay intensity value
    const sortedPeaks = [...heatmapData].sort((a, b) => b.value - a.value);
    
    let clipIndex = 1;
    for (const peak of sortedPeaks) {
      if (segmentsList.length >= 20) break;

      const peakDuration = peak.end_time - peak.start_time;
      const maxClipDuration = 120; // 2 minutes maximum

      if (peakDuration > maxClipDuration) {
        // Divide long peak range into consecutive 120s sub-clips
        let currentStart = peak.start_time;
        let partIndex = 1;
        while (currentStart < peak.end_time && segmentsList.length < 20) {
          const currentEnd = Math.min(peak.end_time, currentStart + maxClipDuration);
          if (currentEnd - currentStart >= 10) { // Only take segments at least 10s
            segmentsList.push({
              start: currentStart,
              end: currentEnd,
              title: `[Momen Populer Puncak ${clipIndex} - Bagian ${partIndex}] ${topic}`,
              hook: isSports 
                ? `"Puncak aksi seru bagian ke-${partIndex} dari momen terpopuler laga ini!"` 
                : `"Ini kelanjutan bagian ke-${partIndex} dari cuplikan paling dicari!"`
            });
            partIndex++;
          }
          currentStart = currentEnd;
        }
      } else {
        // Standard peak range
        let start = peak.start_time;
        let end = peak.end_time;
        if (end - start < 15) {
          end = Math.min(d, start + 30);
        }
        segmentsList.push({
          start,
          end,
          title: `[Momen Terpopuler Puncak ${clipIndex}] ${topic}`,
          hook: isSports
            ? `"Detik-detik aksi terpopuler yang paling banyak ditonton ulang!"`
            : `"Masuk ke segmen perbincangan terhangat yang paling banyak diulang!"`
        });
      }
      clipIndex++;
    }
  }

  // Fallback to time slices if no heatmap data or too few clips generated
  if (segmentsList.length < 15) {
    const sliceCount = 15 - segmentsList.length;
    const sliceDuration = d / (sliceCount + 1);
    for (let i = 0; i < sliceCount; i++) {
      const start = (i + 0.5) * sliceDuration;
      const end = Math.min(d, start + Math.min(60, sliceDuration * 0.8));
      if (end - start >= 10) {
        segmentsList.push({
          start,
          end,
          title: isSports ? `Aksi Pilihan Pertandingan - Bagian ${i + 1}` : `Segmen Pembahasan Menarik ${topic} - Bagian ${i + 1}`,
          hook: isSports 
            ? `"Berikut aksi pilihan dari jalannya laga yang seru!"`
            : `"Simak penjelasan menarik lainnya dari pembahasan kali ini."`
        });
      }
    }
  }

  // Map to ClipSegment structure
  return segmentsList.slice(0, 20).map((seg, idx) => {
    let s = Math.max(0, seg.start);
    let e = Math.min(d, seg.end);
    if (s >= e) {
      s = Math.max(0, e - 15);
    }
    
    // Choose dynamic hook type & tags
    const hookTypes: ('question' | 'shocking' | 'story' | 'controversial' | 'insightful')[] = [
      'shocking', 'question', 'insightful', 'controversial', 'story'
    ];
    const hookType = hookTypes[idx % hookTypes.length];

    return {
      id: `clip-${idx + 1}`,
      title: seg.title,
      hook: seg.hook,
      summary: `Hasil ekstraksi otomatis segmen durasi pendek untuk ${topic}.`,
      startTime: Number(s.toFixed(1)),
      endTime: Number(e.toFixed(1)),
      duration: Number((e - s).toFixed(1)),
      viralScore: 99 - (idx * 2) > 75 ? 99 - (idx * 2) : 75,
      suggestedCaption: isSports 
        ? `Momen luar biasa! Gimana analisis kalian? ⚽🔥 #${titleKeywords[0] || 'sports'} #shorts`
        : `Poin penting yang wajib dicatat. Simpan video ini! 💡 #${titleKeywords[0] || 'tips'} #reels`,
      tags: isSports ? ['sports', 'highlights'] : ['knowledge', 'tips'],
      hookType,
      recommendedFraming: defaultFraming
    };
  });
}
