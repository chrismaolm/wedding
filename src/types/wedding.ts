export interface PhotoItem {
  id: string;
  url: string;
  title?: string;
  caption?: string;
  quote?: string;
  date?: string;
  location?: string;
  likes: number;
  isCustomUpload?: boolean;
}

export interface CoupleInfo {
  partner1: string;
  partner2: string;
  date: string;
  venue: string;
  quote: string;
  vowSnippet: string;
}

export interface MusicTrackConfig {
  source: 'builtin' | 'uploaded';
  title: string;
  artist: string;
  fileName?: string;
  volume: number;
}

export interface DanmakuMessage {
  id: string;
  text: string;
  sender: string;
  lane: number;
  speed: number;
  delay: number;
  createdAt: number;
}
