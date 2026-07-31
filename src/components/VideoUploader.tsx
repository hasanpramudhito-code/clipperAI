'use client';

import React, { useState } from 'react';
import { UploadCloud, Youtube, Sparkles, AlertCircle, Loader2 } from 'lucide-react';
import { VideoSourceInfo } from '@/lib/types';

interface VideoUploaderProps {
  onVideoSelected: (source: VideoSourceInfo) => void;
  isAnalyzing: boolean;
}

export const VideoUploader: React.FC<VideoUploaderProps> = ({
  onVideoSelected,
  isAnalyzing,
}) => {
  const [activeTab, setActiveTab] = useState<'upload' | 'youtube'>('youtube');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [ytLoading, setYtLoading] = useState(false);
  const [ytError, setYtError] = useState('');

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const objectUrl = URL.createObjectURL(file);
      onVideoSelected({
        type: 'local',
        url: objectUrl,
        title: file.name,
        duration: 300,
        filePath: file.name,
      });
    }
  };

  const handleYouTubeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!youtubeUrl.trim()) return;

    setYtLoading(true);
    setYtError('');

    try {
      const res = await fetch('/api/youtube', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: youtubeUrl }),
      });

      const data = await res.json();
      if (data.success && data.info) {
        onVideoSelected({
          type: 'youtube',
          url: data.info.videoUrl,
          title: data.info.title,
          duration: data.info.duration,
          thumbnail: data.info.thumbnail,
          filePath: data.info.filePath,
        });
      } else {
        setYtError(data.error || 'Gagal memproses URL YouTube');
      }
    } catch {
      setYtError('Terjadi kesalahan koneksi server YouTube');
    } finally {
      setYtLoading(false);
    }
  };

  return (
    <div className="w-full glass-panel rounded-2xl p-6 border border-white/10 shadow-2xl">

      {/* Tabs Header */}
      <div className="flex items-center space-x-2 border-b border-white/10 pb-4 mb-6">
        <button
          onClick={() => setActiveTab('youtube')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
            activeTab === 'youtube'
              ? 'bg-red-600 text-white shadow-lg shadow-red-600/30'
              : 'text-gray-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <Youtube className="w-4 h-4" />
          <span>Import Link YouTube</span>
        </button>

        <button
          onClick={() => setActiveTab('upload')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
            activeTab === 'upload'
              ? 'bg-brand-cyan text-dark-900 font-bold shadow-lg shadow-brand-cyan/30'
              : 'text-gray-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <UploadCloud className="w-4 h-4" />
          <span>Upload File Lokal</span>
        </button>
      </div>

      {/* Tab Contents */}
      {activeTab === 'youtube' && (
        <form onSubmit={handleYouTubeSubmit} className="space-y-4">
          <p className="text-xs text-gray-400">Tempel URL video YouTube podcast/talkshow yang ingin Anda potong menjadi klip pendek 9:16:</p>

          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                <Youtube className="w-5 h-5 text-red-500" />
              </div>
              <input
                type="url"
                value={youtubeUrl}
                onChange={(e) => setYoutubeUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                className="w-full pl-11 pr-4 py-3 rounded-xl bg-dark-800 border border-white/10 text-white text-xs placeholder-gray-500 focus:outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500 transition-all"
              />
            </div>
            <button
              type="submit"
              disabled={ytLoading || isAnalyzing}
              className="flex items-center justify-center space-x-2 px-6 py-3 rounded-xl text-xs font-semibold bg-red-600 hover:bg-red-500 text-white shadow-lg shadow-red-600/30 transition-all disabled:opacity-50"
            >
              {ytLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Mengunduh...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Impor & Analisis</span>
                </>
              )}
            </button>
          </div>

          {ytError && (
            <div className="flex items-center space-x-2 text-xs text-red-400 bg-red-500/10 p-3 rounded-xl border border-red-500/20">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{ytError}</span>
            </div>
          )}
        </form>
      )}

      {activeTab === 'upload' && (
        <div className="space-y-4">
          <label className="flex flex-col items-center justify-center w-full h-40 border-2 border-dashed border-white/15 rounded-2xl cursor-pointer hover:border-brand-cyan/50 hover:bg-white/5 transition-all group">
            <div className="flex flex-col items-center justify-center pt-5 pb-6">
              <UploadCloud className="w-10 h-10 text-gray-400 group-hover:text-brand-cyan group-hover:scale-110 transition-all" />
              <p className="mt-2 text-xs font-semibold text-gray-200">
                Pilih atau seret file video MP4, WebM, MOV ke sini
              </p>
              <p className="text-[11px] text-gray-400 mt-1">Ukuran maksimal hingga 500MB</p>
            </div>
            <input
              type="file"
              accept="video/*"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
        </div>
      )}
    </div>
  );
};