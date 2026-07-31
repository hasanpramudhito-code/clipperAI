# Panduan Instalasi — AI Video Clipper

Dokumen ini menjelaskan cara menjalankan aplikasi AI Video Clipper di komputer Windows kamu dari nol, tanpa perlu pengalaman coding.

---

## Yang Kamu Butuhkan

Sebelum mulai, pastikan komputer kamu sudah terinstall 4 hal berikut. Ikuti urutannya.

---

### 1. Node.js

Node.js adalah runtime yang menjalankan aplikasi ini.

1. Buka https://nodejs.org
2. Klik tombol **"LTS"** (bukan Current) → download installer `.msi`
3. Jalankan installer, klik Next terus sampai selesai
4. Buka **Command Prompt** (tekan `Win + R`, ketik `cmd`, Enter)
5. Ketik perintah berikut untuk verifikasi:
   ```
   node --version
   ```
   Harus muncul angka seperti `v20.x.x` atau lebih baru. Kalau muncul, berarti berhasil.

---

### 2. Python

Python digunakan untuk mendownload video dari YouTube.

1. Buka https://www.python.org/downloads/
2. Klik **"Download Python 3.x.x"** (versi terbaru)
3. Jalankan installer
4. **PENTING:** Centang kotak **"Add Python to PATH"** di bagian bawah sebelum klik Install Now
5. Klik **Install Now**
6. Verifikasi di Command Prompt:
   ```
   python --version
   ```
   Harus muncul `Python 3.x.x`.

---

### 3. yt-dlp

yt-dlp adalah tool untuk mendownload video YouTube. Install via Command Prompt:

```
pip install yt-dlp
```

Tunggu sampai selesai. Verifikasi:
```
python -m yt_dlp --version
```
Harus muncul angka versi seperti `2025.x.x`.

---

### 4. FFmpeg

FFmpeg adalah tool yang memotong dan mengolah video. Ini sedikit lebih manual tapi ikuti langkah berikut:

1. Buka https://www.gyan.dev/ffmpeg/builds/
2. Di bagian **"release builds"**, download file **`ffmpeg-release-essentials.zip`**
3. Ekstrak file zip tersebut (klik kanan → Extract All)
4. Buka folder hasil ekstrak, masuk ke folder `bin` — di dalamnya ada file `ffmpeg.exe` dan `ffprobe.exe`
5. Copy path folder `bin` tersebut (contoh: `C:\ffmpeg\bin`)
6. Tambahkan ke PATH Windows:
   - Tekan `Win + S`, cari **"Edit the system environment variables"**, buka
   - Klik **"Environment Variables"**
   - Di bagian **"System variables"**, cari **Path**, klik dua kali
   - Klik **New**, paste path folder `bin` tadi
   - Klik OK di semua jendela
7. **Tutup dan buka ulang** Command Prompt, lalu verifikasi:
   ```
   ffmpeg -version
   ```
   Harus muncul teks panjang dimulai dengan `ffmpeg version ...`.

---

## Download & Jalankan Aplikasi

Setelah 4 tool di atas terinstall, lanjut ke langkah ini.

### 5. Download Kode dari GitHub

**Cara A — Download ZIP (lebih mudah):**

1. Buka https://github.com/hasanpramudhito-code/clipperAI
2. Klik tombol hijau **"Code"** → pilih **"Download ZIP"**
3. Ekstrak file ZIP ke folder mana saja, misalnya `C:\clipperAI`

**Cara B — Git Clone (jika kamu punya Git):**

Buka Command Prompt lalu jalankan:
```
git clone https://github.com/hasanpramudhito-code/clipperAI.git
cd clipperAI
```

---

### 6. Install Dependencies Aplikasi

1. Buka **Command Prompt**
2. Masuk ke folder aplikasi:
   ```
   cd C:\clipperAI
   ```
   (Sesuaikan dengan folder tempat kamu ekstrak tadi)
3. Jalankan:
   ```
   npm install
   ```
   Tunggu sampai selesai. Akan ada banyak teks yang berjalan — itu normal.

---

### 7. (Opsional) Tambahkan Gemini API Key

Aplikasi ini tetap bisa berjalan **tanpa API key** menggunakan mode analisis otomatis. Tapi kalau kamu ingin analisis klip yang lebih cerdas dan akurat, kamu bisa tambahkan Gemini API key gratis:

1. Buka https://aistudio.google.com/app/apikey
2. Login dengan akun Google, klik **"Create API Key"**
3. Copy API key yang muncul
4. Di folder aplikasi, buat file baru bernama **`.env.local`** (perhatikan ada titik di depan)
5. Isi file tersebut dengan:
   ```
   GEMINI_API_KEY=isi_api_key_kamu_di_sini
   ```
6. Simpan file

---

### 8. Jalankan Aplikasi

Di Command Prompt (pastikan masih di folder aplikasi), jalankan:

```
npm run dev
```

Tunggu sampai muncul teks seperti:
```
▲ Next.js ready
- Local: http://localhost:3000
```

Buka browser, ketik **http://localhost:3000** — aplikasi sudah jalan!

---

## Cara Pakai

1. Paste URL video YouTube di kolom yang tersedia
2. Klik **"Impor & Analisis"** — aplikasi akan mendownload video dan menganalisis klip terbaik secara otomatis
3. Pilih klip yang menarik dari daftar hasil
4. Klik **"Buka Studio"** untuk mengatur format (9:16, framing, subtitle)
5. Klik **"Render & Potong Klip"** lalu download hasilnya

---

## Troubleshooting

| Masalah | Solusi |
|---|---|
| `node` tidak dikenali | Restart Command Prompt setelah install Node.js |
| `python` tidak dikenali | Pastikan centang "Add Python to PATH" saat install, lalu restart CMD |
| `ffmpeg` tidak dikenali | Pastikan path folder `bin` sudah ditambahkan ke System PATH, lalu restart CMD |
| Download YouTube gagal | Jalankan `pip install -U yt-dlp` untuk update ke versi terbaru |
| Port 3000 sudah dipakai | Jalankan `npm run dev -- -p 3001` lalu buka http://localhost:3001 |

---

## Menghentikan Aplikasi

Di Command Prompt yang sedang menjalankan aplikasi, tekan **Ctrl + C**.

Untuk menjalankan lagi, cukup ulangi langkah 8.