'use client';

import React, { useState, useEffect } from 'react';
import { Header } from '@/components/Header';
import { ApiKeyModal } from '@/components/ApiKeyModal';
import { VideoUploader } from '@/components/VideoUploader';
import { ViralClipCard } from '@/components/ViralClipCard';
import { ClipStudioModal } from '@/components/ClipStudioModal';
import { VideoSourceInfo, ClipSegment } from '@/lib/types';
import { analyzeVideoForViralClipsClient } from '@/lib/geminiClient';
import { TranscriptSegment } from '@/lib/whisper';
import { Sparkles, Film, Flame, Loader2, Play, CheckCircle2, Scissors, Info } from 'lucide-react';

export default function Home() {
  const [apiKey, setApiKey] = useState('');
  const [isApiKeyModalOpen, setIsApiKeyModalOpen] = useState(false);

  const [selectedVideo, setSelectedVideo] = useState<VideoSourceInfo | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [clips, setClips] = useState<ClipSegment[]>([]);
  const [transcriptSegments, setTranscriptSegments] = useState<TranscriptSegment[]>([]);
  const [activeClipForStudio, setActiveClipForStudio] = useState<ClipSegment | null>(null);

  useEffect(() => {
    const savedKey = localStorage.getItem('gemini_api_key');
    if (savedKey) setApiKey(savedKey);
  }, []);

  const handleSaveApiKey = (key: string) => {
    setApiKey(key);
    localStorage.setItem('gemini_api_key', key);
  };

  const handleVideoSelected = (source: VideoSourceInfo) => {
    setSelectedVideo(source);
    setClips([]);
    setTranscriptSegments([]);
    triggerAnalysis(source);
  };

  const triggerAnalysis = async (source: VideoSourceInfo) => {
    setIsAnalyzing(true);
    setClips([]);
    setTranscriptSegments([]);

    try {
      // 1. Fetch metadata & transkrip dari backend (offline / lokal)
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          videoTitle: source.title,
          filePath: source.filePath,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setTranscriptSegments(data.transcriptSegments ?? []);

        let generatedClips;

        if (data.sportsClips && data.sportsClips.length > 0) {
          // Video olahraga: gunakan hasil sports analyzer lokal (tidak perlu Gemini)
          console.log(`Sports clips dari server: ${data.sportsClips.length} klip`);
          generatedClips = data.sportsClips;
        } else {
          // Video non-olahraga: panggil Gemini dari browser
          console.log('Backend OK, memproses analisis klip via Gemini di browser...');
          generatedClips = await analyzeVideoForViralClipsClient(
            data.videoTitle,
            data.duration,
            apiKey,
            data.heatmapData,
            data.transcriptPromptText
          );
        }

        setClips(generatedClips);
      }
    } catch (err) {
      console.error('Gagal menganalisis video:', err);
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-dark-900 text-gray-100 selection:bg-brand-violet selection:text-white">
      
      <Header apiKey={apiKey} onOpenApiKeyModal={() => setIsApiKeyModalOpen(true)} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        
        {/* Hero Banner */}
        <div className="relative rounded-3xl p-8 overflow-hidden bg-gradient-to-r from-brand-violet/20 via-brand-purple/10 to-brand-cyan/20 border border-white/10 shadow-2xl">
          <div className="relative z-10 max-w-3xl space-y-3">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-brand-violet/20 border border-brand-violet/30 text-brand-purple text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Auto-Detect Hook & Reframing 9:16</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight leading-tight">
              Potong Bagian Paling <span className="bg-gradient-to-r from-amber-400 via-brand-purple to-brand-cyan bg-clip-text text-transparent">Viral & Menarik</span> Video Anda
            </h2>
            <p className="text-sm text-gray-300 leading-relaxed">
              Teknologi AI cerdas untuk memindai transkrip audio, menentukan skor potensial viral (0–100), mengatur speaker tracking otomatis, dan menambahkan subtitle animasi kata per kata untuk TikTok, Shorts, dan Reels.
            </p>
          </div>
          <div className="absolute right-[-40px] bottom-[-40px] w-80 h-80 bg-brand-violet/20 rounded-full blur-3xl pointer-events-none" />
        </div>

        {/* Video Import Section */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-white flex items-center space-x-2">
              <Film className="w-5 h-5 text-brand-cyan" />
              <span>1. Masukkan Video / YouTube URL</span>
            </h3>
            {selectedVideo && (
              <span className="text-xs text-emerald-400 font-semibold flex items-center space-x-1">
                <CheckCircle2 className="w-4 h-4" />
                <span>Video Terpilih</span>
              </span>
            )}
          </div>
          <VideoUploader onVideoSelected={handleVideoSelected} isAnalyzing={isAnalyzing} />
        </section>

        {/* Selected Video Info Banner */}
        {selectedVideo && (
          <div className="glass-panel rounded-2xl p-4 border border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center space-x-3 min-w-0">
              <div className="w-12 h-12 rounded-xl bg-brand-violet/20 flex items-center justify-center text-brand-violet flex-shrink-0">
                <Play className="w-6 h-6 fill-brand-violet" />
              </div>
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-white truncate">{selectedVideo.title}</h4>
                <p className="text-xs text-gray-400">Tipe Input: <span className="uppercase text-brand-cyan font-bold">{selectedVideo.type}</span></p>
              </div>
            </div>
            <button
              onClick={() => triggerAnalysis(selectedVideo)}
              disabled={isAnalyzing}
              className="flex items-center space-x-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-brand-violet to-brand-purple hover:from-brand-purple hover:to-brand-violet text-white shadow-lg shadow-brand-violet/20 transition-all disabled:opacity-50 flex-shrink-0"
            >
              {isAnalyzing ? (
                <><Loader2 className="w-4 h-4 animate-spin" /><span>Memindai AI...</span></>
              ) : (
                <><Sparkles className="w-4 h-4" /><span>Ulangi Analisis AI</span></>
              )}
            </button>
          </div>
        )}

        {/* AI Results Section */}
        <section className="space-y-6">
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div className="flex items-center space-x-2">
              <Flame className="w-6 h-6 text-amber-400 animate-bounce" />
              <h3 className="text-xl font-bold text-white">2. Klip Berpotensi Viral Terdeteksi</h3>
            </div>
            {clips.length > 0 && (
              <span className="text-xs font-semibold text-gray-400 bg-dark-800 px-3 py-1 rounded-full border border-white/10">
                Ditemukan <strong className="text-white">{clips.length}</strong> Segmen
              </span>
            )}
          </div>

          {isAnalyzing && (
            <div className="py-16 text-center space-y-4 glass-panel rounded-2xl border border-white/10">
              <Loader2 className="w-10 h-10 text-brand-violet animate-spin mx-auto" />
              <div>
                <h4 className="text-sm font-bold text-white">Memproses Audio & Transkripsi Video...</h4>
                <p className="text-xs text-gray-400 mt-1">Whisper mentranskrip audio, Gemini AI mengevaluasi skor viral dan memilih quote terbaik</p>
              </div>
            </div>
          )}

          {!isAnalyzing && clips.length === 0 && (
            <div className="py-16 text-center space-y-3 glass-panel rounded-2xl border border-white/10">
              <Info className="w-10 h-10 text-gray-500 mx-auto" />
              <h4 className="text-sm font-bold text-gray-300">Belum Ada Klip Terdeteksi</h4>
              <p className="text-xs text-gray-400 max-w-md mx-auto">
                Masukkan URL YouTube atau upload file video untuk memicu deteksi klip viral AI secara otomatis.
              </p>
            </div>
          )}

          {!isAnalyzing && clips.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {clips.map((clip) => (
                <ViralClipCard
                  key={clip.id}
                  clip={clip}
                  transcriptSegments={transcriptSegments}
                  onOpenStudio={(c) => setActiveClipForStudio(c)}
                />
              ))}
            </div>
          )}
        </section>
      </main>

      <footer className="w-full border-t border-white/10 py-6 text-center text-xs text-gray-500 glass-panel mt-auto">
        <p>AI Video Clipper & Reframer — Built for Content Creators, Podcasts & Talkshows</p>
      </footer>

      <ClipStudioModal
        clip={activeClipForStudio}
        videoSource={selectedVideo}
        transcriptSegments={transcriptSegments}
        onClose={() => setActiveClipForStudio(null)}
      />

      <ApiKeyModal
        isOpen={isApiKeyModalOpen}
        onClose={() => setIsApiKeyModalOpen(false)}
        apiKey={apiKey}
        onSaveApiKey={handleSaveApiKey}
      />
    </div>
  );
}