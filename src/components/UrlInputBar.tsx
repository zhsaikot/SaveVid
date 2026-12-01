import { useState } from 'react';
import {
  ClipboardPaste,
  Download,
  Layers,
  Link2,
  Loader2,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { detectPlatform, isValidHttpUrl } from '../lib/platform';

interface UrlInputBarProps {
  urlInput: string;
  onChangeUrl: (val: string) => void;
  batchMode: boolean;
  onToggleBatch: () => void;
  inspecting: boolean;
  engineOnline: boolean;
  onInspect: () => void;
  onQuickDownload: (urls: string[]) => void;
}

export function UrlInputBar({
  urlInput,
  onChangeUrl,
  batchMode,
  onToggleBatch,
  inspecting,
  engineOnline,
  onInspect,
  onQuickDownload,
}: UrlInputBarProps) {
  const [pasteError, setPasteError] = useState<string | null>(null);

  const lines = urlInput
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const validUrls = lines.filter(isValidHttpUrl);
  const singleUrl = !batchMode ? urlInput.trim() : validUrls[0] || '';
  const platform = detectPlatform(singleUrl);

  const handlePaste = async () => {
    setPasteError(null);
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        onChangeUrl(batchMode && urlInput.trim() ? `${urlInput.trim()}\n${text}` : text.trim());
      }
    } catch {
      setPasteError('Clipboard access blocked — press Ctrl+V directly.');
      setTimeout(() => setPasteError(null), 3000);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (batchMode) {
      if (validUrls.length > 0) onQuickDownload(validUrls);
      return;
    }
    if (isValidHttpUrl(urlInput)) {
      onInspect();
    }
  };

  return (
    <section className="relative overflow-hidden rounded-2xl border border-zinc-800/90 bg-zinc-900/50 p-4 shadow-2xl shadow-black/40 sm:p-6">
      {/* Ambient top glow */}
      <div className="pointer-events-none absolute -top-24 left-1/2 h-44 w-96 -translate-x-1/2 rounded-full bg-orange-500/12 blur-3xl" />

      <div className="relative">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-700/80 bg-zinc-800/70 px-2.5 py-1 text-xs font-medium text-zinc-300">
              <Sparkles className="h-3.5 w-3.5 text-orange-400" />
              1,800+ Supported Sites
            </span>
            {singleUrl && isValidHttpUrl(singleUrl) && (
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium ${platform.colorClass}`}
              >
                {platform.label}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleBatch}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
              batchMode
                ? 'border-orange-500/40 bg-orange-500/15 text-orange-300'
                : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            {batchMode ? 'Batch Mode: ON' : 'Batch Mode'}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {batchMode ? (
            <div className="relative">
              <textarea
                value={urlInput}
                onChange={(e) => onChangeUrl(e.target.value)}
                rows={4}
                placeholder={'Paste multiple video URLs (one per line):\nhttps://youtu.be/...\nhttps://www.instagram.com/reel/...'}
                className="w-full resize-y rounded-xl border border-zinc-700/80 bg-zinc-950/90 px-4 py-3 text-sm text-zinc-100 placeholder-zinc-500 outline-none transition focus:border-orange-500/70 focus:ring-2 focus:ring-orange-500/20"
              />
              {urlInput && (
                <button
                  type="button"
                  onClick={() => onChangeUrl('')}
                  className="absolute right-3 top-3 rounded-lg p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200"
                  title="Clear URLs"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          ) : (
            <div className="relative flex items-center">
              <Link2 className="pointer-events-none absolute left-3.5 h-4 w-4 text-zinc-500" />
              <input
                type="url"
                value={urlInput}
                onChange={(e) => onChangeUrl(e.target.value)}
                placeholder="Paste any YouTube, Instagram, TikTok, X, Facebook, or direct video link..."
                className="w-full rounded-xl border border-zinc-700/80 bg-zinc-950/90 py-3.5 pl-10 pr-24 text-sm text-zinc-100 placeholder-zinc-500 outline-none transition focus:border-orange-500/70 focus:ring-2 focus:ring-orange-500/20"
              />
              <div className="absolute right-2 flex items-center gap-1">
                {urlInput ? (
                  <button
                    type="button"
                    onClick={() => onChangeUrl('')}
                    className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-100"
                    title="Clear input"
                  >
                    <X className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handlePaste}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700/70 bg-zinc-800/80 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-zinc-700"
                    title="Paste from clipboard"
                  >
                    <ClipboardPaste className="h-3.5 w-3.5 text-orange-400" />
                    Paste
                  </button>
                )}
              </div>
            </div>
          )}

          {pasteError && (
            <p className="text-xs text-amber-400">{pasteError}</p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <p className="text-xs text-zinc-500">
              {batchMode
                ? `${validUrls.length} valid URL${validUrls.length === 1 ? '' : 's'} detected`
                : 'Inspect to choose quality & format, or click Quick Download'}
            </p>

            <div className="flex w-full items-center gap-2 sm:w-auto">
              {!batchMode && (
                <button
                  type="submit"
                  disabled={!isValidHttpUrl(urlInput) || inspecting || !engineOnline}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-sm font-medium text-zinc-100 transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-45 sm:flex-initial"
                >
                  {inspecting ? (
                    <Loader2 className="h-4 w-4 animate-spin text-orange-400" />
                  ) : (
                    <Search className="h-4 w-4 text-orange-400" />
                  )}
                  {inspecting ? 'Fetching Info...' : 'Inspect'}
                </button>
              )}

              <button
                type="button"
                disabled={
                  validUrls.length === 0 ||
                  (!engineOnline && !(validUrls.length === 1 && platform.isDirectMedia))
                }
                onClick={() => onQuickDownload(validUrls)}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 px-5 py-2.5 text-sm font-semibold text-zinc-950 shadow-lg shadow-orange-500/20 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45 sm:flex-initial"
              >
                <Download className="h-4 w-4" />
                {batchMode
                  ? `Download All (${validUrls.length})`
                  : !engineOnline && platform.isDirectMedia
                    ? 'Direct Download'
                    : 'Quick Download'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </section>
  );
}
