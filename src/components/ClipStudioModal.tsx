'use client';

import React, { useState, useRef } from 'react';
import {
  X, Scissors, Download, Copy, Play, Pause, Check, Loader2, FileText,
  Smartphone, Monitor, Square, Users, User, Type, Palette, Sliders, MessageSquareQuote
} from 'lucide-react';
import { ClipSegment, AspectRatio, FramingMode, SubtitleSettings, VideoSourceInfo } from '@/lib/types';
import { TranscriptSegment } from '@/lib/whisper';

interface ClipStudioModalProps {
  clip: ClipSegment | null;
  videoSource: VideoSourceInfo | null;
  transcriptSegments: TranscriptSegment[];
  onClose: () => void;
}

export const ClipStudioModal: React.FC<ClipStudioModalProps> = ({
  clip,
  videoSource,
  transcriptSegments,
  onClose,
}) => {
  if (!clip || !videoSource) return null;

  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('9:16');
  const [framingMode, setFramingMode] = useState<FramingMode>(
    clip.recommendedFraming || 'center'
  );
  const [startTime, setStartTime] = useState<number>(clip.startTime);
  const [endTime, setEndTime] = useState<number>(clip.endTime);

  const [subtitleSettings, setSubtitleSettings] = useState<SubtitleSettings>({
    enabled: true,
    style: 'word_highlight',
    fontColor: 'yellow',
    highlightColor: '#ff007f',
    fontSize: 24,
    position: 'bottom',
  });

  const [isRendering, setIsRendering] = useState(false);
  const [quoteEnabled, setQuoteEnabled] = useState<boolean>(!!clip.quote);
  const [quoteText, setQuoteText] = useState<string>(clip.quote || '');
  const [currentTime, setCurrentTime] = useState<number>(startTime);
  const [renderedClipUrl, setRenderedClipUrl] = useState<string | null>(null);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [copiedCaption, setCopiedCaption] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const togglePlay = () => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
      } else {
        videoRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const handleRender = async () => {
    setIsRendering(true);
    setRenderError(null);
    setRenderedClipUrl(null);

    try {
      const res = await fetch('/api/render-clip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          videoPath: videoSource.filePath,
          clipId: clip.id,
          startTime,
          endTime,
          aspectRatio,
          framingMode,
          subtitleSettings,
          subtitleText: clip.hook || 'AI VIRAL SHORT',
          quoteText: quoteEnabled ? quoteText : undefined,
        }),
      });

      const data = await res.json();
      if (data.success && data.clipUrl) {
        setRenderedClipUrl(data.clipUrl);
      } else {
        setRenderError(data.error || 'Gagal memotong video.');
      }
    } catch (err: any) {
      setRenderError('Kesalahan jaringan server saat rendering.');
    } finally {
      setIsRendering(false);
    }
  };

  const copyCaptionToClipboard = () => {
    navigator.clipboard.writeText(
      `${clip.title}\n\n${clip.suggestedCaption}\n\n${clip.tags.map((t) => `#${t}`).join(' ')}`
    );
    setCopiedCaption(true);
    setTimeout(() => setCopiedCaption(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-lg animate-fade-in overflow-y-auto">
      <div className="relative w-full max-w-5xl glass-panel rounded-3xl border border-white/10 shadow-2xl bg-dark-900/95 overflow-hidden my-auto max-h-[92vh] flex flex-col">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-dark-800/50">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-brand-violet/20 flex items-center justify-center text-brand-violet">
              <Scissors className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Studio Reframing & Editor Klip</h3>
              <p className="text-xs text-gray-400">Atur format 9:16, pelacak pembicara, dan gaya subtitle</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Studio Body Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-6 overflow-y-auto">
          
          {/* Left Column: Player & Preview (5 cols) */}
          <div className="lg:col-span-5 flex flex-col items-center justify-center space-y-4">
            
            {/* Video Preview Container with Aspect Ratio Dynamic Frame */}
            <div
              className={`relative bg-black rounded-2xl overflow-hidden border border-white/15 shadow-2xl flex items-center justify-center transition-all duration-300 ${
                aspectRatio === '9:16'
                  ? 'w-[260px] h-[460px]'
                  : aspectRatio === '1:1'
                  ? 'w-[340px] h-[340px]'
                  : 'w-[420px] h-[236px]'
              }`}
            >
              {renderedClipUrl ? (
                <video
                  src={renderedClipUrl}
                  controls
                  autoPlay
                  className="w-full h-full object-cover"
                />
              ) : (
                <video
                  ref={videoRef}
                  src={videoSource.url} onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                  className="w-full h-full object-cover"
                  onEnded={() => setIsPlaying(false)}
                />
              )}

              {!renderedClipUrl && (
                <button
                  onClick={togglePlay}
                  className="absolute inset-0 m-auto w-14 h-14 rounded-full bg-brand-violet/80 hover:bg-brand-violet text-white flex items-center justify-center shadow-lg transition-transform hover:scale-110"
                >
                  {isPlaying ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 ml-0.5" />}
                </button>
              )}

              {/* Speaker Framing Overlay Guide */}
              {aspectRatio === '9:16' && !renderedClipUrl && (
                <div className="absolute inset-0 pointer-events-none border-2 border-brand-violet/40 rounded-2xl flex items-center justify-center">
                  <span className="text-[10px] uppercase font-bold text-white/70 bg-black/60 px-2 py-0.5 rounded backdrop-blur">
                    {framingMode === 'stacked_split' ? 'Stacked 2 Pembicara' : `Fokus: ${framingMode}`}
                  </span>
                </div>
              )}
            </div>

            {/* Playback Controls */}
            <div className="text-center">
              <p className="text-xs font-semibold text-white">{clip.title}</p>
              <p className="text-[11px] text-gray-400 mt-0.5">
                {startTime.toFixed(1)}s — {endTime.toFixed(1)}s (Durasi: {(endTime - startTime).toFixed(1)}s)
              </p>
            </div>
          </div>


            {/* Transkrip Klip */}
            {(() => {
              const segs = transcriptSegments.filter(s => s.end > clip.startTime && s.start < clip.endTime);
              if (segs.length === 0) return null;
              return (
                <div className="w-full">
                  <div className="flex items-center space-x-2 mb-2">
                    <FileText className="w-4 h-4 text-brand-cyan" />
                    <span className="text-xs font-bold uppercase tracking-wider text-gray-300">Transkrip Segmen Klip</span>
                  </div>
                  <div className="max-h-48 overflow-y-auto rounded-xl bg-dark-900/80 border border-white/5 p-3 space-y-2">
                    {segs.map((seg, i) => (
                      <div key={i} className="flex items-start space-x-2">
                        <span className="text-[10px] text-brand-cyan font-mono flex-shrink-0 pt-0.5">{seg.start.toFixed(0)}s</span>
                        <p className="text-[11px] text-gray-300 leading-relaxed">{seg.text}</p>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

          {/* Right Column: Editing Controls (7 cols) */}
          <div className="lg:col-span-7 space-y-6">
            
            {/* 1. Aspect Ratio Selector */}
            <div>
              <label className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-gray-300 mb-2">
                <Smartphone className="w-4 h-4 text-brand-cyan" />
                <span>1. Rasio Aspek Video</span>
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: '9:16', label: '9:16 Portrait', desc: 'TikTok / Shorts', icon: Smartphone },
                  { id: '1:1', label: '1:1 Square', desc: 'Instagram Feed', icon: Square },
                  { id: '16:9', label: '16:9 Landscape', desc: 'YouTube Original', icon: Monitor },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setAspectRatio(item.id as AspectRatio)}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        aspectRatio === item.id
                          ? 'bg-brand-violet/20 border-brand-violet text-white shadow-md'
                          : 'bg-dark-800 border-white/10 text-gray-400 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      <Icon className="w-4 h-4 mb-1 text-brand-violet" />
                      <p className="text-xs font-bold">{item.label}</p>
                      <p className="text-[10px] text-gray-400">{item.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Speaker Tracking & Framing Mode */}
            {aspectRatio === '9:16' && (
              <div>
                <label className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-gray-300 mb-2">
                  <Users className="w-4 h-4 text-brand-purple" />
                  <span>2. Pelacak Pembicara (Speaker Framing)</span>
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: 'center', label: 'Auto Center', desc: 'Pembicara Tengah' },
                    { id: 'speaker_left', label: 'Speaker Kiri', desc: 'Fokus Host Kiri' },
                    { id: 'speaker_right', label: 'Speaker Kanan', desc: 'Fokus Tamu Kanan' },
                    { id: 'stacked_split', label: 'Split Screen', desc: 'Atas-Bawah 2 Orang' },
                    { id: 'blur_bg', label: 'Blur Background', desc: 'Sisi Atas-Bawah Blur (Olahraga)' },
                  ].map((mode) => (
                    <button
                      key={mode.id}
                      onClick={() => setFramingMode(mode.id as FramingMode)}
                      className={`p-2.5 rounded-xl border text-left transition-all ${
                        framingMode === mode.id
                          ? 'bg-brand-purple/20 border-brand-purple text-white shadow-md'
                          : 'bg-dark-800 border-white/10 text-gray-400 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      <p className="text-xs font-bold">{mode.label}</p>
                      <p className="text-[10px] text-gray-400">{mode.desc}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 3. Subtitle Customization */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-gray-300">
                  <Type className="w-4 h-4 text-amber-400" />
                  <span>3. Subtitle Animasi (Burn-in)</span>
                </label>
                <input
                  type="checkbox"
                  checked={subtitleSettings.enabled}
                  onChange={(e) => setSubtitleSettings({ ...subtitleSettings, enabled: e.target.checked })}
                  className="w-4 h-4 accent-brand-violet rounded cursor-pointer"
                />
              </div>

              {subtitleSettings.enabled && (
                <div className="p-3 rounded-xl bg-dark-800 border border-white/10 grid grid-cols-2 gap-3">
                  <div>
                    <span className="text-[11px] text-gray-400 block mb-1">Warna Font Subtitle</span>
                    <div className="flex space-x-2">
                      {['yellow', 'white', 'cyan', 'lime'].map((c) => (
                        <button
                          key={c}
                          onClick={() => setSubtitleSettings({ ...subtitleSettings, fontColor: c })}
                          className={`w-6 h-6 rounded-full border-2 ${
                            subtitleSettings.fontColor === c ? 'border-white scale-110' : 'border-transparent'
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="text-[11px] text-gray-400 block mb-1">Posisi Teks</span>
                    <select
                      value={subtitleSettings.position}
                      onChange={(e) => setSubtitleSettings({ ...subtitleSettings, position: e.target.value as any })}
                      className="w-full px-2 py-1 rounded bg-dark-900 border border-white/10 text-white text-xs"
                    >
                      <option value="bottom">Bawah (Standard TikTok)</option>
                      <option value="center">Tengah Frame</option>
                    </select>
                  </div>
                </div>
              )}
            </div>
            {/* 3b. Quote Pembicara */}
            <div>
              <label className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-gray-300 mb-2">
                <span className="flex items-center space-x-2">
                  <MessageSquareQuote className="w-4 h-4 text-amber-400" />
                  <span>3b. Quote Pembicara (Podcast Style)</span>
                </span>
                <input
                  type="checkbox"
                  checked={quoteEnabled}
                  onChange={(e) => setQuoteEnabled(e.target.checked)}
                  className="w-4 h-4 accent-amber-400 cursor-pointer"
                />
              </label>
              {quoteEnabled && (
                <textarea
                  value={quoteText}
                  onChange={(e) => setQuoteText(e.target.value)}
                  rows={2}
                  placeholder="Quote terbaik dari pembicara..."
                  className="w-full px-3 py-2 rounded-lg bg-dark-800 border border-amber-400/30 text-white text-xs font-medium resize-none focus:outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400 transition-all placeholder-gray-500"
                />
              )}
              {quoteEnabled && quoteText && (
                <div className="mt-2 p-3 rounded-xl bg-black/60 border border-amber-400/20 text-center">
                  <p className="text-amber-300 text-xs font-bold italic leading-relaxed">&ldquo;{quoteText}&rdquo;</p>
                </div>
              )}
            </div>

            {/* 4. Fine Trimmer Controls */}
            <div>
              <label className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-gray-300 mb-2">
                <Sliders className="w-4 h-4 text-emerald-400" />
                <span>4. Precision Time Trimmer</span>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="text-[11px] text-gray-400">Detik Mulai (Start)</span>
                  <input
                    type="number"
                    step="0.5"
                    value={startTime}
                    onChange={(e) => setStartTime(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-1.5 rounded-lg bg-dark-800 border border-white/10 text-white text-xs font-mono"
                  />
                </div>
                <div>
                  <span className="text-[11px] text-gray-400">Detik Selesai (End)</span>
                  <input
                    type="number"
                    step="0.5"
                    value={endTime}
                    onChange={(e) => setEndTime(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-1.5 rounded-lg bg-dark-800 border border-white/10 text-white text-xs font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Render Error */}
            {renderError && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-400">
                {renderError}
              </div>
            )}

            {/* Render Action Footer */}
            <div className="pt-4 border-t border-white/10 flex items-center justify-between gap-3">
              <button
                onClick={copyCaptionToClipboard}
                className="flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-dark-800 hover:bg-white/10 text-gray-300 transition-colors"
              >
                {copiedCaption ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                <span>{copiedCaption ? 'Caption Tersalin!' : 'Salin Caption AI'}</span>
              </button>

              <div className="flex items-center space-x-2">
                {renderedClipUrl && (
                  <button
                    onClick={handleRender}
                    disabled={isRendering}
                    className="flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-dark-800 hover:bg-white/10 text-gray-300 transition-colors border border-white/10"
                  >
                    {isRendering ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Scissors className="w-4 h-4" />
                    )}
                    <span>Render Ulang</span>
                  </button>
                )}

                {renderedClipUrl ? (
                  <a
                    href={renderedClipUrl}
                    download={`viral_clip_${clip.id}.mp4`}
                    className="flex items-center space-x-2 px-6 py-3 rounded-xl text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-dark-900 shadow-lg shadow-emerald-500/30 transition-all"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download Video (.MP4)</span>
                  </a>
                ) : (
                  <button
                    onClick={handleRender}
                    disabled={isRendering}
                    className="flex items-center space-x-2 px-6 py-3 rounded-xl text-xs font-bold bg-gradient-to-r from-brand-violet to-brand-purple hover:from-brand-purple hover:to-brand-violet text-white shadow-lg shadow-brand-violet/30 transition-all disabled:opacity-50"
                  >
                    {isRendering ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Rendering Klip via FFmpeg...</span>
                      </>
                    ) : (
                      <>
                        <Scissors className="w-4 h-4" />
                        <span>Render & Potong Klip Now</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
