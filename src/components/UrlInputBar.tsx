import { useState } from 'react';
import {
  ClipboardPaste,
  Download,
  Layers,
  Link2,
  Loader2,
  Search,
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

const SUPPORTED_BADGES = [
  { name: 'YouTube', badge: '▶', bg: 'bg-red-600 text-white' },
  { name: 'TikTok', badge: '♪', bg: 'bg-zinc-900 text-cyan-300 ring-1 ring-cyan-400/40' },
  { name: 'Facebook', badge: 'f', bg: 'bg-blue-600 text-white' },
  { name: 'Instagram', badge: '◎', bg: 'bg-gradient-to-tr from-amber-500 via-pink-500 to-purple-600 text-white' },
  { name: 'Vimeo', badge: 'v', bg: 'bg-sky-500 text-white' },
];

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
        onChangeUrl(
          batchMode && urlInput.trim() ? `${urlInput.trim()}\n${text}` : text.trim()
        );
      }
    } catch {
      setPasteError('Clipboard access blocked — press Ctrl+V directly.');
      setTimeout(() => setPasteError(null), 3000);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (validUrls.length > 0) {
      onQuickDownload(validUrls);
    }
  };

  return (
    <div className="space-y-3">
      <form onSubmit={handleSubmit} className="space-y-3">
        {batchMode ? (
          <div className="savevid-glass relative rounded-2xl border border-indigo-400/25 p-3 shadow-xl">
            <textarea
              value={urlInput}
              onChange={(e) => onChangeUrl(e.target.value)}
              rows={3}
              placeholder={'Paste multiple video URLs (one per line):\nhttps://youtu.be/...\nhttps://www.instagram.com/reel/...'}
              className="w-full resize-y bg-transparent px-2 py-1 text-base text-white placeholder-indigo-200/45 outline-none sm:text-sm"
            />
            {urlInput && (
              <button
                type="button"
                onClick={() => onChangeUrl('')}
                className="absolute right-3 top-3 rounded-lg p-1 text-indigo-300/70 hover:bg-white/10 hover:text-white"
                title="Clear URLs"
              >
                <X className="h-4 w-4" />
              </button>
            )}
            <div className="mt-2 flex items-center justify-between border-t border-indigo-400/15 pt-2.5">
              <span className="text-xs text-indigo-200/70">
                {validUrls.length} valid URL{validUrls.length === 1 ? '' : 's'} detected
              </span>
              <button
                type="submit"
                disabled={validUrls.length === 0 || !engineOnline}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 via-purple-500 to-fuchsia-500 px-5 py-2 text-sm font-semibold text-white shadow-lg shadow-purple-500/30 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Download className="h-4 w-4" />
                Download All ({validUrls.length})
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-stretch">
            {/* Pill Input Container matching reference */}
            <div className="savevid-glass relative flex flex-1 items-center rounded-2xl border border-indigo-400/25 p-1.5 shadow-xl transition focus-within:border-cyan-400/60 focus-within:ring-2 focus-within:ring-cyan-400/20">
              <Link2 className="ml-2.5 h-4 w-4 shrink-0 text-indigo-300 sm:ml-3" />
              <input
                type="url"
                inputMode="url"
                autoCapitalize="none"
                autoCorrect="off"
                value={urlInput}
                onChange={(e) => onChangeUrl(e.target.value)}
                placeholder="Paste video URL here..."
                className="min-w-0 flex-1 bg-transparent px-2.5 py-2.5 text-base text-white placeholder-indigo-200/45 outline-none sm:px-3 sm:text-sm"
              />

              <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
                {urlInput && (
                  <button
                    type="button"
                    onClick={() => onChangeUrl('')}
                    className="rounded-lg p-2 text-indigo-300/70 transition hover:bg-white/10 hover:text-white"
                    title="Clear input"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}

                {isValidHttpUrl(urlInput) && engineOnline && (
                  <button
                    type="button"
                    disabled={inspecting}
                    onClick={onInspect}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-indigo-400/25 bg-indigo-950/70 px-2.5 py-2 text-xs font-medium text-cyan-200 transition hover:bg-indigo-900/80 disabled:opacity-50 sm:px-3"
                    title="Preview video thumbnail & available qualities"
                  >
                    {inspecting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Search className="h-3.5 w-3.5" />
                    )}
                    <span className="hidden sm:inline">Preview</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handlePaste}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-indigo-400/20 bg-indigo-500/20 px-3 py-2 text-xs font-medium text-indigo-100 transition hover:bg-indigo-500/30"
                >
                  <ClipboardPaste className="h-3.5 w-3.5 text-cyan-300" />
                  <span>Paste</span>
                </button>
              </div>
            </div>

            {/* Primary Download Button */}
            <button
              type="submit"
              disabled={
                validUrls.length === 0 ||
                (!engineOnline && !(validUrls.length === 1 && platform.isDirectMedia))
              }
              className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-500 via-purple-500 to-fuchsia-500 px-6 py-3 text-sm font-semibold text-white shadow-xl shadow-purple-500/30 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Download className="h-4 w-4" />
              {!engineOnline && platform.isDirectMedia ? 'Direct Save' : 'Download'}
            </button>
          </div>
        )}
      </form>

      {pasteError && <p className="text-xs text-amber-300">{pasteError}</p>}

      {/* Supported strip + Batch toggle matching reference */}
      <div className="savevid-glass flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-400/15 px-4 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-indigo-200/70">Supported:</span>
          {SUPPORTED_BADGES.map((p) => (
            <span
              key={p.name}
              className="inline-flex items-center gap-1.5 text-slate-200"
            >
              <span
                className={`inline-flex h-4 w-4 items-center justify-center rounded text-[10px] font-bold ${p.bg}`}
              >
                {p.badge}
              </span>
              <span className="hidden sm:inline">{p.name}</span>
            </span>
          ))}
          <span className="text-indigo-300/70">+ 1,800 More</span>
        </div>

        <button
          type="button"
          onClick={onToggleBatch}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
            batchMode
              ? 'border-cyan-400/50 bg-cyan-400/15 text-cyan-200'
              : 'border-indigo-400/20 bg-white/5 text-indigo-200/80 hover:bg-white/10 hover:text-white'
          }`}
        >
          <Layers className="h-3 w-3" />
          {batchMode ? 'Single URL' : 'Batch Mode'}
        </button>
      </div>
    </div>
  );
}
