'use client';

import React, { useState } from 'react';
import { Key, X, Check, ExternalLink, ShieldCheck } from 'lucide-react';

interface ApiKeyModalProps {
  isOpen: boolean;
  onClose: () => void;
  apiKey: string;
  onSaveApiKey: (key: string) => void;
}

export const ApiKeyModal: React.FC<ApiKeyModalProps> = ({
  isOpen,
  onClose,
  apiKey,
  onSaveApiKey,
}) => {
  const [inputKey, setInputKey] = useState(apiKey);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveApiKey(inputKey.trim());
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-md glass-panel rounded-2xl border border-white/10 p-6 shadow-2xl bg-dark-900/95">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-white/10">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-lg bg-brand-violet/20 flex items-center justify-center text-brand-violet">
              <Key className="w-4 h-4" />
            </div>
            <h3 className="text-lg font-bold text-white">Pengaturan Gemini API Key</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-gray-400 hover:text-white hover:bg-white/5 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleSave} className="mt-4 space-y-4">
          <p className="text-xs text-gray-300 leading-relaxed">
            Masukkan <strong>Google Gemini API Key</strong> Anda untuk mengaktifkan ekstraksi segmen viral tingkat lanjut dengan AI. Jika kosong, sistem akan menggunakan <strong>Engine Heuristik Pintar (Bawaan)</strong> secara gratis.
          </p>

          <div>
            <label className="block text-xs font-semibold text-gray-400 mb-1">
              Gemini API Key
            </label>
            <input
              type="password"
              value={inputKey}
              onChange={(e) => setInputKey(e.target.value)}
              placeholder="AIzaSy..."
              className="w-full px-4 py-2.5 rounded-xl bg-dark-800 border border-white/10 text-white placeholder-gray-500 focus:outline-none focus:border-brand-violet focus:ring-1 focus:ring-brand-violet text-sm transition-all"
            />
          </div>

          <div className="flex items-center justify-between text-[11px] text-gray-400 pt-1">
            <span className="flex items-center space-x-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>Tersimpan aman di localStorage browser</span>
            </span>
            <a
              href="https://aistudio.google.com/app/apikey"
              target="_blank"
              rel="noreferrer"
              className="flex items-center space-x-1 text-brand-cyan hover:underline"
            >
              <span>Dapatkan Key Gratis</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end space-x-3 pt-3 border-t border-white/10">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-medium text-gray-400 hover:text-white hover:bg-white/5 transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              className="flex items-center space-x-2 px-5 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-brand-violet to-brand-purple hover:from-brand-purple hover:to-brand-violet text-white shadow-lg shadow-brand-violet/30 transition-all"
            >
              <Check className="w-4 h-4" />
              <span>Simpan API Key</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
