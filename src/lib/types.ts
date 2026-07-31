export interface ClipSegment {
  id: string;
  title: string;
  hook: string;
  summary: string;
  startTime: number; // in seconds
  endTime: number;   // in seconds
  duration: number;  // in seconds
  viralScore: number; // 0 to 100
  suggestedCaption: string;
  tags: string[];
  quote?: string;
  hookType: 'question' | 'shocking' | 'story' | 'controversial' | 'insightful';
  recommendedFraming?: FramingMode;
}

export type AspectRatio = '9:16' | '16:9' | '1:1';

export type FramingMode = 'center' | 'speaker_left' | 'speaker_right' | 'stacked_split' | 'auto_track' | 'blur_bg';

export interface SubtitleSettings {
  enabled: boolean;
  style: 'word_highlight' | 'bounce' | 'classic';
  fontColor: string;     // e.g. '#ffff00' (Yellow), '#ffffff' (White), '#00ffff' (Cyan)
  highlightColor: string; // e.g. '#ff007f' (Neon Pink), '#8b5cf6' (Violet)
  fontSize: number;       // 16 to 36
  position: 'bottom' | 'center';
}

export interface RenderRequest {
  videoPath: string;
  clipId: string;
  startTime: number;
  endTime: number;
  aspectRatio: AspectRatio;
  framingMode: FramingMode;
  subtitleSettings: SubtitleSettings;
  subtitleText?: string;
  quoteText?: string;
}

export interface VideoSourceInfo {
  type: 'local' | 'youtube' | 'sample';
  url: string;
  title: string;
  duration: number;
  thumbnail?: string;
  filePath: string;
}
