'use client';

import React, { useState } from 'react';
import { Flame, Clock, Scissors, MessageSquareQuote, Hash, UserCheck, ChevronDown, ChevronUp, FileText } from 'lucide-react';
import { ClipSegment } from '@/lib/types';
import { TranscriptSegment } from '@/lib/whisper';

interface ViralClipCardProps {
  clip: ClipSegment;
  transcriptSegments: TranscriptSegment[];
  onOpenStudio: (clip: ClipSegment) => void;
}

export const ViralClipCard: React.FC<ViralClipCardProps> = ({ clip, transcriptSegments, onOpenStudio }) => {
  const [showTranscript, setShowTranscript] = useState(false);

  // Ambil segmen transkrip yang masuk dalam rentang waktu klip ini
  const clipTranscript = transcriptSegments.filter(
    (s) => s.end > clip.startTime && s.start < clip.endTime
  );

  const getScoreColor = (score: number) => {
    if (score >= 92) return 'from-amber-400 to-red-500 text-amber-300 border-amber-500/30';
    if (score >= 85) return 'from-brand-violet to-brand-purple text-purple-300 border-purple-500/30';
    return 'from-brand-cyan to-blue-500 text-cyan-300 border-cyan-500/30';
  };

  const getHookBadge = (type: string) => {
    switch (type) {
      case 'shocking': return { label: '🔥 Hook Mengejutkan', bg: 'bg-red-500/10 text-red-400 border-red-500/20' };
      case 'controversial': return { label: '⚡ Debat / Kontroversi', bg: 'bg-amber-500/10 text-amber-400 border-amber-500/20' };
      case 'story': return { label: '📖 Cerita Inspiratif', bg: 'bg-purple-500/10 text-purple-400 border-purple-500/20' };
      case 'question': return { label: '❓ Tanya Jawab', bg: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20' };
      default: return { label: '💡 Wawasan Penting', bg: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' };
    }
  };

  const hookInfo = getHookBadge(clip.hookType);
  const scoreColor = getScoreColor(clip.viralScore);

  return (
    <div className="glass-card rounded-2xl p-5 border border-white/10 flex flex-col justify-between space-y-4 hover:border-brand-violet/40 transition-all duration-300">

      {/* Top Header & Score */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${hookInfo.bg}`}>
            {hookInfo.label}
          </span>
          <div className="flex items-center space-x-1.5 bg-dark-800 px-3 py-1 rounded-full border border-white/10">
            <Flame className="w-4 h-4 text-amber-400 animate-pulse" />
            <span className="text-xs text-gray-400">Viral Score:</span>
            <span className="text-xs font-black text-amber-400">{clip.viralScore}/100</span>
          </div>
        </div>

        {/* Title */}
        <h3 className="text-base font-bold text-white leading-snug">{clip.title}</h3>

        {/* Quote — tampil kalau ada */}
        {clip.quote && (
          <div className="mt-3 p-3 rounded-xl bg-black/50 border border-amber-400/20 text-center">
            <MessageSquareQuote className="w-4 h-4 text-amber-400 mx-auto mb-1" />
            <p className="text-xs text-amber-200 italic font-medium leading-relaxed">
              &ldquo;{clip.quote}&rdquo;
            </p>
          </div>
        )}

        {/* Hook (jika tidak ada quote) */}
        {!clip.quote && (
          <div className="mt-3 p-3 rounded-xl bg-dark-800/80 border border-white/5 text-xs italic text-gray-300 flex items-start space-x-2">
            <MessageSquareQuote className="w-4 h-4 text-brand-violet flex-shrink-0 mt-0.5" />
            <span>{clip.hook}</span>
          </div>
        )}

        {/* Summary */}
        <p className="mt-2 text-xs text-gray-400 line-clamp-2 leading-relaxed">{clip.summary}</p>

        {/* Transkrip expandable */}
        {clipTranscript.length > 0 && (
          <div className="mt-3">
            <button
              onClick={() => setShowTranscript(!showTranscript)}
              className="flex items-center space-x-1.5 text-[11px] text-gray-400 hover:text-brand-cyan transition-colors"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Transkrip ({clipTranscript.length} segmen)</span>
              {showTranscript ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>

            {showTranscript && (
              <div className="mt-2 max-h-40 overflow-y-auto rounded-xl bg-dark-900/80 border border-white/5 p-3 space-y-1.5">
                {clipTranscript.map((seg, i) => (
                  <div key={i} className="flex items-start space-x-2">
                    <span className="text-[10px] text-brand-cyan font-mono flex-shrink-0 pt-0.5">
                      {seg.start.toFixed(0)}s
                    </span>
                    <p className="text-[11px] text-gray-300 leading-relaxed">{seg.text}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Meta Info */}
      <div className="space-y-3 pt-3 border-t border-white/10">
        <div className="flex items-center justify-between text-xs text-gray-400">
          <span className="flex items-center space-x-1">
            <Clock className="w-3.5 h-3.5 text-brand-cyan" />
            <span>{clip.startTime.toFixed(0)}s – {clip.endTime.toFixed(0)}s ({clip.duration.toFixed(0)}s)</span>
          </span>
          <span className="flex items-center space-x-1 text-gray-300">
            <UserCheck className="w-3.5 h-3.5 text-brand-purple" />
            <span className="capitalize">{clip.recommendedFraming?.replace('_', ' ') || 'Center'}</span>
          </span>
        </div>

        {/* Tags */}
        <div className="flex flex-wrap gap-1">
          {clip.tags.map((tag, idx) => (
            <span key={idx} className="text-[10px] text-gray-400 bg-dark-800 px-2 py-0.5 rounded border border-white/5 flex items-center space-x-0.5">
              <Hash className="w-2.5 h-2.5 text-brand-violet" />
              <span>{tag}</span>
            </span>
          ))}
        </div>

        {/* Action Button */}
        <button
          onClick={() => onOpenStudio(clip)}
          className="w-full flex items-center justify-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-brand-violet to-brand-purple hover:from-brand-purple hover:to-brand-violet text-white shadow-lg shadow-brand-violet/20 hover:shadow-brand-violet/40 transition-all duration-200"
        >
          <Scissors className="w-4 h-4" />
          <span>Buka Studio & Cut Klip (9:16)</span>
        </button>
      </div>
    </div>
  );
};