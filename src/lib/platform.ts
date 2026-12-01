export interface PlatformMeta {
  id: string;
  label: string;
  colorClass: string;
  isDirectMedia: boolean;
}

const DIRECT_EXT_RE = /\.(mp4|webm|mkv|mov|avi|m4v|mp3|m4a|wav|flac|ogg|opus)(\?.*)?$/i;

export function isValidHttpUrl(input: string): boolean {
  try {
    const u = new URL(input.trim());
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isDirectMediaUrl(input: string): boolean {
  try {
    const u = new URL(input.trim());
    return DIRECT_EXT_RE.test(u.pathname + u.search);
  } catch {
    return false;
  }
}

export function detectPlatform(input: string): PlatformMeta {
  const raw = input.trim();
  if (!raw) {
    return {
      id: 'web',
      label: 'Any URL',
      colorClass: 'bg-zinc-800 text-zinc-300 border-zinc-700',
      isDirectMedia: false,
    };
  }

  let hostname = '';
  try {
    hostname = new URL(raw).hostname.toLowerCase();
  } catch {
    return {
      id: 'web',
      label: 'Link',
      colorClass: 'bg-zinc-800 text-zinc-300 border-zinc-700',
      isDirectMedia: false,
    };
  }

  if (hostname.includes('youtube.com') || hostname.includes('youtu.be')) {
    return {
      id: 'youtube',
      label: 'YouTube',
      colorClass: 'bg-red-500/15 text-red-400 border-red-500/30',
      isDirectMedia: false,
    };
  }
  if (hostname.includes('instagram.com')) {
    return {
      id: 'instagram',
      label: 'Instagram',
      colorClass: 'bg-pink-500/15 text-pink-400 border-pink-500/30',
      isDirectMedia: false,
    };
  }
  if (hostname.includes('tiktok.com')) {
    return {
      id: 'tiktok',
      label: 'TikTok',
      colorClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
      isDirectMedia: false,
    };
  }
  if (hostname.includes('x.com') || hostname.includes('twitter.com')) {
    return {
      id: 'twitter',
      label: 'X / Twitter',
      colorClass: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
      isDirectMedia: false,
    };
  }
  if (hostname.includes('facebook.com') || hostname.includes('fb.watch')) {
    return {
      id: 'facebook',
      label: 'Facebook',
      colorClass: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
      isDirectMedia: false,
    };
  }
  if (hostname.includes('vimeo.com')) {
    return {
      id: 'vimeo',
      label: 'Vimeo',
      colorClass: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
      isDirectMedia: false,
    };
  }
  if (hostname.includes('reddit.com') || hostname.includes('redd.it')) {
    return {
      id: 'reddit',
      label: 'Reddit',
      colorClass: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
      isDirectMedia: false,
    };
  }
  if (hostname.includes('twitch.tv')) {
    return {
      id: 'twitch',
      label: 'Twitch',
      colorClass: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
      isDirectMedia: false,
    };
  }
  if (hostname.includes('bilibili.com')) {
    return {
      id: 'bilibili',
      label: 'Bilibili',
      colorClass: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
      isDirectMedia: false,
    };
  }
  if (isDirectMediaUrl(raw)) {
    return {
      id: 'direct',
      label: 'Direct File',
      colorClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
      isDirectMedia: true,
    };
  }

  return {
    id: 'web',
    label: hostname.replace(/^www\./, ''),
    colorClass: 'bg-zinc-800 text-zinc-300 border-zinc-700',
    isDirectMedia: false,
  };
}

export function formatDuration(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds <= 0) return '';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function formatBytes(bytes: number | null): string {
  if (bytes === null || !Number.isFinite(bytes) || bytes <= 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx++;
  }
  return `${val >= 100 || idx === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[idx]}`;
}

export function qualityLabel(q: number | string): string {
  const num = Number(q);
  if (!Number.isFinite(num)) return 'Best Available';
  if (num >= 2160) return `${num}p (4K)`;
  if (num >= 1440) return `${num}p (2K)`;
  if (num >= 1080) return `${num}p (HD)`;
  return `${num}p`;
}
