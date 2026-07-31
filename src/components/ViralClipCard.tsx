'use client';

import React from 'react';
import { Flame, Clock, Scissors, Play, MessageSquareQuote, Hash, UserCheck } from 'lucide-react';
import { ClipSegment } from '@/lib/types';

interface ViralClipCardProps {
  clip: ClipSegment;
  onOpenStudio: (clip: ClipSegment) => void;
}

export const ViralClipCard: React.FC<ViralClipCardProps> = ({ clip, onOpenStudio }) => {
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
        <h3 className="text-base font-bold text-white group-hover:text-brand-purple transition-colors leading-snug">
          {clip.title}
        </h3>

        {/* Hook Sentence */}
        <div className="mt-3 p-3 rounded-xl bg-dark-800/80 border border-white/5 text-xs italic text-gray-300 flex items-start space-x-2">
          <MessageSquareQuote className="w-4 h-4 text-brand-violet flex-shrink-0 mt-0.5" />
          <span>{clip.hook}</span>
        </div>

        {/* Summary */}
        <p className="mt-2 text-xs text-gray-400 line-clamp-2 leading-relaxed">
          {clip.summary}
        </p>
      </div>

      {/* Meta Info & Framing */}
      <div className="space-y-3 pt-3 border-t border-white/10">
        <div className="flex items-center justify-between text-xs text-gray-400">
          <span className="flex items-center space-x-1">
            <Clock className="w-3.5 h-3.5 text-brand-cyan" />
            <span>{clip.startTime.toFixed(0)}s - {clip.endTime.toFixed(0)}s ({clip.duration.toFixed(0)}s)</span>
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
