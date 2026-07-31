# Jalankan sebagai Administrator
# Script ini download, ekstrak, dan daftarkan FFmpeg ke PATH Windows secara otomatis

$ffmpegDir = "C:\ffmpeg"
$binDir = "$ffmpegDir\bin"
$zipUrl = "https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip"
$zipPath = "$env:TEMP\ffmpeg.zip"

Write-Host "== FFmpeg Auto-Installer ==" -ForegroundColor Cyan

# 1. Cek sudah ada belum
if (Get-Command ffmpeg -ErrorAction SilentlyContinue) {
    Write-Host "FFmpeg sudah terinstall: $(ffmpeg -version 2>&1 | Select-Object -First 1)" -ForegroundColor Green
    exit 0
}

# 2. Download
Write-Host "Mendownload FFmpeg..." -ForegroundColor Yellow
Invoke-WebRequest -Uri $zipUrl -OutFile $zipPath -UseBasicParsing

# 3. Ekstrak
Write-Host "Mengekstrak..." -ForegroundColor Yellow
if (Test-Path $ffmpegDir) { Remove-Item $ffmpegDir -Recurse -Force }
Expand-Archive -Path $zipPath -DestinationPath $env:TEMP\ffmpeg_extracted -Force

# Cari folder bin di dalam hasil ekstrak (nama folder berubah tiap versi)
$extracted = Get-ChildItem "$env:TEMP\ffmpeg_extracted" -Directory | Select-Object -First 1
Move-Item $extracted.FullName $ffmpegDir -Force
Remove-Item "$env:TEMP\ffmpeg_extracted" -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item $zipPath -Force -ErrorAction SilentlyContinue

# 4. Daftarkan ke System PATH
Write-Host "Mendaftarkan ke PATH..." -ForegroundColor Yellow
$currentPath = [Environment]::GetEnvironmentVariable("Path", "Machine")
if ($currentPath -notlike "*$binDir*") {
    [Environment]::SetEnvironmentVariable("Path", "$currentPath;$binDir", "Machine")
    Write-Host "PATH updated." -ForegroundColor Green
} else {
    Write-Host "PATH sudah ada." -ForegroundColor Green
}

# 5. Refresh PATH di sesi ini
$env:PATH = [Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [Environment]::GetEnvironmentVariable("Path", "User")

# 6. Verifikasi
Write-Host ""
if (Get-Command ffmpeg -ErrorAction SilentlyContinue) {
    Write-Host "BERHASIL! FFmpeg terinstall." -ForegroundColor Green
    Write-Host (ffmpeg -version 2>&1 | Select-Object -First 1) -ForegroundColor Gray
    Write-Host ""
    Write-Host "Sekarang tutup terminal dan jalankan ulang: npm run dev" -ForegroundColor Cyan
} else {
    Write-Host "Instalasi selesai. Tutup terminal & buka baru, lalu cek: ffmpeg -version" -ForegroundColor Yellow
}