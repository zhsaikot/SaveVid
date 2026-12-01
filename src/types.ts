export type EngineMode = 'auto' | 'yt-dlp' | 'omniget';

export type JobStatus =
  | 'queued'
  | 'extracting'
  | 'downloading'
  | 'merging'
  | 'completed'
  | 'error'
  | 'cancelled';

export interface ToolStatus {
  available: boolean;
  version?: string;
}

export interface EngineHealth {
  ok: boolean;
  service: string;
  version: string;
  downloadsDir: string;
  tunnelUrl?: string | null;
  cookiesConfigured?: boolean;
  activeJobs: number;
  totalJobs: number;
  tools: {
    ytdlp: ToolStatus;
    omnigetCli: ToolStatus;
    ffmpeg: ToolStatus;
  };
}

export interface CookiesStatus {
  configured: boolean;
  sizeBytes: number;
  domains: string[];
  updatedAt: number | null;
}

export interface MediaInfo {
  title: string;
  uploader: string;
  platform: string;
  duration: number | null;
  thumbnail: string | null;
  url: string;
  qualities: number[];
  subtitles: string[];
  formatCount: number;
  isPlaylist: boolean;
  engineUsed: string;
}

export interface DownloadJob {
  id: string;
  url: string;
  title: string;
  thumbnail: string | null;
  platform: string;
  uploader: string;
  duration: number | null;
  quality: string;
  format: string;
  audioOnly: boolean;
  subtitles: boolean;
  engine: EngineMode;
  status: JobStatus;
  progress: number;
  downloadedBytes: number | null;
  totalBytes: number | null;
  speed: string | null;
  eta: string | null;
  fileName: string | null;
  fileSize: number | null;
  error: string | null;
  createdAt: number;
  completedAt: number | null;
}

export interface DownloadOptions {
  quality: string;
  format: string;
  audioOnly: boolean;
  subtitles: boolean;
  engine: EngineMode;
}

export interface HistoryItem {
  id: string;
  url: string;
  title: string;
  platform: string;
  quality: string;
  format: string;
  audioOnly: boolean;
  fileName: string | null;
  fileSize: number | null;
  completedAt: number;
}
