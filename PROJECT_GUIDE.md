# 🎬 AI Video Clipper — Technical Specification & Development Guide

Dokumen ini berisi panduan arsitektur, spesifikasi fitur, standar desain, dan alur implementasi untuk aplikasi **AI Video Clipper** di folder `d:\clipper`.

---

## 📌 1. Gambaran Umum Proyek

**AI Video Clipper** adalah aplikasi web modern berkinerja tinggi untuk memotong video durasi panjang (podcast, webinar, talkshow, video YouTube) menjadi klip-klip pendek (*short-form content*) yang siap diunggah ke TikTok, Instagram Reels, dan YouTube Shorts.

### Fitur Utama:
1. **Multi-Source Input**:
   * **YouTube Link Importer**: Memproses video dari URL YouTube.
   * **Local File Upload**: Drag-and-drop file video (MP4, WebM, MOV).
   * **Demo Sample Library**: Video sampel siap pakai untuk pengujian instan.
2. **AI Viral Segment Detection**:
   * Menggunakan Gemini AI untuk menganalisis transkrip/suara.
   * Menghasilkan daftar klip dengan **Viral Score (0-100)**, *Hook Reasoning*, *Timestamp Start/End*, rekomendasi Judul & Caption sosial media.
3. **Smart Reframing & Speaker Tracking (9:16 Vertical)**:
   * **Auto Face Centering**: Pemotongan rasio 9:16 yang menargetkan posisi pembicara.
   * **Multi-Speaker Framing**: Pilihan fokus (Kiri, Kanan, Center, atau Stacked Split-Screen atas-bawah untuk podcast 2 orang).
4. **Custom Subtitle Burn-In**:
   * Subtitle animasi kata-per-kata (*karaoke highlight*).
   * Pilihan warna font neon, posisi (Bawah, Tengah), dan ukuran font.
5. **FFmpeg Video Rendering**:
   * Pemotongan video & pembentukan subtitle langsung menggunakan FFmpeg native di backend.
   * Streaming preview & tombol unduh MP4.

---

## 🏗️ 2. Tech Stack & Arsitektur

* **Framework**: Next.js 14+ (App Router)
* **Frontend**: React, Tailwind CSS, Lucide Icons, Glassmorphic Dark UI
* **Media Processing**: FFmpeg v8.1.2 (System CLI / `child_process`)
* **AI Analysis Engine**: Gemini AI SDK (`@google/genai`) + Heuristic Fallback
* **Audio Transcriber**: FFmpeg audio extraction + Web Speech / Gemini Multi-modal

---

## 📂 3. Struktur Direktori Proyek

```
d:/clipper/
├── public/
│   ├── samples/             # Sample video & audio files
│   └── uploads/             # Processed clips and downloaded videos
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── analyze/     # Route untuk AI Viral Analysis
│   │   │   ├── youtube/     # Route untuk download YouTube URL
│   │   │   ├── render-clip/ # Route pemotong video via FFmpeg
│   │   │   └── video/       # Route streamer file video lokal
│   │   ├── layout.tsx
│   │   ├── globals.css
│   │   └── page.tsx         # Dashboard Utama
│   ├── components/
│   │   ├── Header.tsx       # Header aplikasi & status API Key
│   │   ├── VideoUploader.tsx# Component Upload & YouTube Input
│   │   ├── ViralClipCard.tsx# Kartu klip viral hasil deteksi AI
│   │   ├── ClipStudioModal.tsx # Editor klip & reframing studio
│   │   └── ApiKeyModal.tsx  # Settings modal untuk Gemini Key
│   └── lib/
│       ├── ffmpeg.ts        # Helper fungsi pemrosesan FFmpeg
│       ├── gemini.ts        # Helper integrasi Gemini AI
│       └── youtube.ts       # Helper pemprosesan link YouTube
├── PROJECT_GUIDE.md          # Dokumen Panduan Utama (File Ini)
├── next.config.mjs
├── tailwind.config.js
├── tsconfig.json
└── package.json
```

---

## 🎨 4. Design System & Aesthetics

* **Theme**: Deep Glassmorphic Dark Mode (`#0b0f19` main background, `#161f32` card background).
* **Accent Colors**:
  * Primary Viral Violet: `#8b5cf6` / `#a855f7`
  * Electric Cyan: `#06b6d4` / `#22d3ee`
  * High-Score Amber: `#f59e0b` / `#fbbf24`
* **Typography**: Clean Sans-Serif (`Inter`, `Plus Jakarta Sans`, atau System Font).
* **Interactive Elements**: Hover glows, micro-animations, progress bars beranimasi, badge skor viral dengan gradasi neon.

---

## 🚀 5. Tahapan Eksekusi

1. **Inisialisasi Project**: Setup Next.js, Tailwind CSS, dan Lucide Icons.
2. **Implementasi Backend Helper & API Routes**:
   * `ffmpeg.ts` (helper pemotong video 9:16 / 16:9 + subtitle ASS).
   * `youtube.ts` (helper unduh video dari link YouTube).
   * `gemini.ts` (helper analisis transkrip & penentu viral score).
3. **Pengembangan UI Frontend**:
   * Dashboard interaktif & Uploader.
   * List klip viral terdeteksi.
   * Studio Editor & Modal Render.
4. **Pengujian & Verifikasi**:
   * Uji coba pemotongan video lokal dan YouTube.
   * Uji coba render subtitle dan reframing pembicara.
