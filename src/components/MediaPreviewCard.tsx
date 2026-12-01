import { Clock, Cpu, Download, Film, User, X } from 'lucide-react';
import type { DownloadOptions, MediaInfo } from '../types';
import { formatDuration, qualityLabel } from '../lib/platform';

interface MediaPreviewCardProps {
  info: MediaInfo;
  options: DownloadOptions;
  onChangeOptions: (next: DownloadOptions) => void;
  onStartDownload: () => void;
  onDismiss: () => void;
  submitting: boolean;
}

export function MediaPreviewCard({
  info,
  options,
  onChangeOptions,
  onStartDownload,
  onDismiss,
  submitting,
}: MediaPreviewCardProps) {
  const availableQualities =
    info.qualities.length > 0 ? info.qualities : [1080, 720, 480, 360];

  return (
    <section className="savevid-glass relative overflow-hidden rounded-2xl border border-cyan-400/25 p-4 shadow-xl sm:p-5">
      <button
        type="button"
        onClick={onDismiss}
        className="absolute right-3 top-3 rounded-lg p-1.5 text-indigo-300/70 hover:bg-white/10 hover:text-white"
        title="Close preview"
      >
        <X className="h-4 w-4" />
      </button>

      <div className="grid gap-4 sm:grid-cols-[220px_1fr]">
        <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-indigo-400/20 bg-[#0b0e26] sm:h-32">
          {info.thumbnail ? (
            <img
              src={info.thumbnail}
              alt={info.title}
              className="h-full w-full object-cover"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-indigo-400">
              <Film className="h-8 w-8" />
            </div>
          )}
          {info.duration && (
            <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-md bg-black/80 px-2 py-0.5 font-mono-num text-[11px] font-medium text-white">
              <Clock className="h-3 w-3 text-cyan-400" />
              {formatDuration(info.duration)}
            </span>
          )}
        </div>

        <div className="flex flex-col justify-between space-y-3 pr-6">
          <div>
            <div className="mb-1 flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-md bg-cyan-500/15 px-2 py-0.5 text-[11px] font-semibold uppercase text-cyan-300 ring-1 ring-cyan-400/30">
                {info.platform}
              </span>
              {info.uploader && (
                <span className="inline-flex items-center gap-1 text-indigo-200/75">
                  <User className="h-3 w-3" />
                  {info.uploader}
                </span>
              )}
              <span className="inline-flex items-center gap-1 text-[11px] text-indigo-300/60">
                <Cpu className="h-3 w-3" />
                {info.engineUsed}
              </span>
            </div>

            <h3 className="line-clamp-2 font-display text-base font-semibold text-white">
              {info.title}
            </h3>
          </div>

          {!options.audioOnly && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onChangeOptions({ ...options, quality: 'best' })}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                  options.quality === 'best'
                    ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                    : 'border-indigo-400/20 bg-[#0b0e26]/70 text-indigo-200/80 hover:border-indigo-400/40'
                }`}
              >
                Best
              </button>
              {availableQualities.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onChangeOptions({ ...options, quality: String(q) })}
                  className={`rounded-lg border px-2.5 py-1 font-mono-num text-[11px] font-medium transition ${
                    options.quality === String(q)
                      ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                      : 'border-indigo-400/20 bg-[#0b0e26]/70 text-indigo-200/80 hover:border-indigo-400/40'
                  }`}
                >
                  {qualityLabel(q)}
                </button>
              ))}
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              disabled={submitting}
              onClick={onStartDownload}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 via-purple-500 to-fuchsia-500 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-purple-500/25 transition hover:brightness-110 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              {options.audioOnly
                ? `Download ${options.format.toUpperCase()}`
                : `Download ${options.quality === 'best' ? 'Best' : `${options.quality}p`} ${options.format.toUpperCase()}`}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
