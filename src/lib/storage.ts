import type { DownloadOptions, HistoryItem } from '../types';

const ENGINE_URL_KEY = 'omniget_web_engine_url';
const OPTIONS_KEY = 'omniget_web_options';
const HISTORY_KEY = 'omniget_web_history';

export const DEFAULT_ENGINE_URL = 'http://127.0.0.1:8787';

export function getSavedEngineUrl(): string {
  try {
    const val = localStorage.getItem(ENGINE_URL_KEY);
    return val ? val.replace(/\/+$/, '') : DEFAULT_ENGINE_URL;
  } catch {
    return DEFAULT_ENGINE_URL;
  }
}

export function saveEngineUrl(url: string): string {
  const normalized = (url.trim() || DEFAULT_ENGINE_URL).replace(/\/+$/, '');
  try {
    localStorage.setItem(ENGINE_URL_KEY, normalized);
  } catch {
    // ignore storage quota errors
  }
  return normalized;
}

export function getSavedOptions(): DownloadOptions {
  const fallback: DownloadOptions = {
    quality: 'best',
    format: 'mp4',
    audioOnly: false,
    subtitles: false,
    engine: 'auto',
  };
  try {
    const raw = localStorage.getItem(OPTIONS_KEY);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

export function saveOptions(opts: DownloadOptions): void {
  try {
    localStorage.setItem(OPTIONS_KEY, JSON.stringify(opts));
  } catch {
    // ignore
  }
}

export function getHistory(): HistoryItem[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addHistoryItem(item: HistoryItem): HistoryItem[] {
  const current = getHistory().filter((h) => h.id !== item.id);
  const next = [item, ...current].slice(0, 30);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function clearHistory(): void {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    // ignore
  }
}
