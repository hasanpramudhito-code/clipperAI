import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'AI Video Clipper — Auto Viral Shorts & Reels Generator',
  description: 'Aplikasi AI Video Clipper otomatis untuk memotong video podcast/talkshow menjadi klip berpotensi viral dengan subtitle animasi dan speaker tracking 9:16.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id">
      <body className="bg-dark-900 text-gray-100 antialiased min-h-screen">
        {children}
      </body>
    </html>
  );
}
