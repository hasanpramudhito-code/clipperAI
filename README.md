# AI Video Clipper

Tool untuk memotong klip viral dari video YouTube atau file lokal, dengan reframing 9:16 otomatis via FFmpeg dan analisis AI menggunakan Gemini.

## Prasyarat

Install semua ini sebelum menjalankan:

1. **Node.js** v18+ → https://nodejs.org
2. **Python** 3.8+ → https://www.python.org
3. **FFmpeg** (pastikan `ffmpeg` & `ffprobe` bisa dijalankan dari terminal) → https://ffmpeg.org/download.html
4. **yt-dlp** via pip:
   ```
   pip install yt-dlp
   ```

## Cara Menjalankan

```bash
# 1. Clone repo
git clone <url-repo-ini>
cd clipper

# 2. Install dependencies
npm install

# 3. (Opsional) Tambahkan Gemini API key
#    Buat file .env.local lalu isi:
#    GEMINI_API_KEY=your_api_key_here
#    Tanpa API key, app tetap berjalan dengan mode heuristik otomatis.

# 4. Jalankan dev server
npm run dev
```

Buka http://localhost:3000

## Fitur

- Import video dari YouTube URL (download otomatis via yt-dlp)
- Upload video lokal (MP4, WebM, MOV)
- Analisis klip viral dengan Gemini AI atau heuristik otomatis
- Reframing ke 9:16, 1:1, atau 16:9
- Mode framing: center, speaker left/right, stacked split, blur background
- Subtitle overlay via FFmpeg drawtext
- Download hasil klip sebagai MP4