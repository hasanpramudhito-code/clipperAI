'use client';

import React from 'react';
import { Scissors, Key, Sparkles, Film, Cpu } from 'lucide-react';

interface HeaderProps {
  apiKey: string;
  onOpenApiKeyModal: () => void;
}

export const Header: React.FC<HeaderProps> = ({ apiKey, onOpenApiKeyModal }) => {
  return (
    <header className="sticky top-0 z-30 w-full glass-panel border-b border-white/10 backdrop-blur-xl bg-dark-900/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
        
        {/* Brand Logo & Name */}
        <div className="flex items-center space-x-3">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-brand-violet via-brand-purple to-brand-cyan flex items-center justify-center shadow-lg shadow-brand-violet/25">
            <Scissors className="w-6 h-6 text-white transform -rotate-12" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-xl font-extrabold tracking-tight bg-gradient-to-r from-white via-gray-100 to-gray-400 bg-clip-text text-transparent">
                CLIPPER<span className="text-brand-violet font-black">.AI</span>
              </h1>
              <span className="px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase rounded-full bg-brand-violet/20 text-brand-violet border border-brand-violet/30">
                PRO V1.0
              </span>
            </div>
            <p className="text-xs text-gray-400 font-medium">Smart Viral Video Auto-Clipper & Reframer</p>
          </div>
        </div>

        {/* Action Buttons & Status */}
        <div className="flex items-center space-x-3">
          <div className="hidden md:flex items-center space-x-2 px-3 py-1.5 rounded-lg bg-dark-800/80 border border-white/5 text-xs text-gray-300">
            <Cpu className="w-4 h-4 text-brand-cyan animate-pulse" />
            <span>Engine: <strong className="text-white font-semibold">Gemini 1.5 Flash + FFmpeg 8.1</strong></span>
          </div>

          <button
            onClick={onOpenApiKeyModal}
            className={`flex items-center space-x-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all duration-200 border ${
              apiKey
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20'
                : 'bg-amber-500/10 border-amber-500/30 text-amber-300 hover:bg-amber-500/20'
            }`}
          >
            <Key className="w-4 h-4" />
            <span>{apiKey ? 'API Key Active' : 'Set Gemini API Key'}</span>
            {!apiKey && (
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
