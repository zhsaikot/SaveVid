import {
  Captions,
  Clock,
  Cpu,
  Download,
  Film,
  Music,
  User,
} from 'lucide-react';
import type { DownloadOptions, EngineMode, MediaInfo } from '../types';
import { formatDuration, qualityLabel } from '../lib/platform';

interface MediaPreviewCardProps {
  info: MediaInfo;
  options: DownloadOptions;
  onChangeOptions: (next: DownloadOptions) => void;
  onStartDownload: () => void;
  submitting: boolean;
}

const VIDEO_CONTAINERS = ['mp4', 'mkv', 'webm'];
const AUDIO_CONTAINERS = ['m4a', 'mp3'];

export function MediaPreviewCard({
  info,
  options,
  onChangeOptions,
  onStartDownload,
  submitting,
}: MediaPreviewCardProps) {
  const availableQualities = info.qualities.length > 0 ? info.qualities : [1080, 720, 480, 360];

  const handleModeSwitch = (audioOnly: boolean) => {
    onChangeOptions({
      ...options,
      audioOnly,
      format: audioOnly
        ? AUDIO_CONTAINERS.includes(options.format)
          ? options.format
          : 'm4a'
        : VIDEO_CONTAINERS.includes(options.format)
          ? options.format
          : 'mp4',
    });
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/60 shadow-xl">
      <div className="grid gap-5 p-4 sm:grid-cols-[260px_1fr] sm:p-6">
        {/* Thumbnail */}
        <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950 sm:aspect-auto sm:h-40">
          {info.thumbnail ? (
            <img
              src={info.thumbnail}
              alt={info.title}
              className="h-full w-full object-cover"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-zinc-600">
              <Film className="h-10 w-10" />
            </div>
          )}
          {info.duration && (
            <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-md bg-black/80 px-2 py-0.5 font-mono-num text-xs font-medium text-white backdrop-blur-sm">
              <Clock className="h-3 w-3 text-orange-400" />
              {formatDuration(info.duration)}
            </span>
          )}
        </div>

        {/* Metadata & Controls */}
        <div className="flex flex-col justify-between space-y-4">
          <div>
            <div className="mb-1.5 flex flex-wrap items-center gap-2">
              <span className="rounded-md border border-orange-500/30 bg-orange-500/10 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-orange-300">
                {info.platform}
              </span>
              {info.uploader && (
                <span className="inline-flex items-center gap-1 text-xs text-zinc-400">
                  <User className="h-3 w-3" />
                  {info.uploader}
                </span>
              )}
              <span className="inline-flex items-center gap-1 text-[11px] text-zinc-500">
                <Cpu className="h-3 w-3" />
                via {info.engineUsed}
              </span>
            </div>

            <h2 className="line-clamp-2 font-display text-lg font-semibold leading-snug text-white">
              {info.title}
            </h2>
          </div>

          {/* Mode Tabs: Video vs Audio */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-zinc-800 bg-zinc-950 p-1">
              <button
                type="button"
                onClick={() => handleModeSwitch(false)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  !options.audioOnly
                    ? 'bg-zinc-800 text-white shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Film className="h-3.5 w-3.5 text-orange-400" />
                Video + Audio
              </button>
              <button
                type="button"
                onClick={() => handleModeSwitch(true)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  options.audioOnly
                    ? 'bg-zinc-800 text-white shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Music className="h-3.5 w-3.5 text-orange-400" />
                Audio Only
              </button>
            </div>

            {/* Container */}
            <div className="inline-flex rounded-xl border border-zinc-800 bg-zinc-950 p-1">
              {(options.audioOnly ? AUDIO_CONTAINERS : VIDEO_CONTAINERS).map((ext) => (
                <button
                  key={ext}
                  type="button"
                  onClick={() => onChangeOptions({ ...options, format: ext })}
                  className={`rounded-lg px-2.5 py-1.5 font-mono-num text-xs font-medium uppercase transition ${
                    options.format === ext
                      ? 'bg-orange-500/20 text-orange-300'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {ext}
                </button>
              ))}
            </div>
          </div>

          {/* Quality selector */}
          {!options.audioOnly && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onChangeOptions({ ...options, quality: 'best' })}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                  options.quality === 'best'
                    ? 'border-orange-500/60 bg-orange-500/15 text-orange-300'
                    : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                }`}
              >
                Best Available
              </button>
              {availableQualities.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onChangeOptions({ ...options, quality: String(q) })}
                  className={`rounded-lg border px-2.5 py-1 font-mono-num text-xs font-medium transition ${
                    options.quality === String(q)
                      ? 'border-orange-500/60 bg-orange-500/15 text-orange-300'
                      : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                  }`}
                >
                  {qualityLabel(q)}
                </button>
              ))}
            </div>
          )}

          {/* Extra options + Primary CTA */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800/80 pt-3">
            <div className="flex flex-wrap items-center gap-3">
              {!options.audioOnly && (
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
                  <input
                    type="checkbox"
                    checked={options.subtitles}
                    onChange={(e) =>
                      onChangeOptions({ ...options, subtitles: e.target.checked })
                    }
                    className="h-3.5 w-3.5 rounded border-zinc-700 bg-zinc-950 accent-orange-500"
                  />
                  <Captions className="h-3.5 w-3.5 text-zinc-400" />
                  Embed Subtitles
                </label>
              )}

              <select
                value={options.engine}
                onChange={(e) =>
                  onChangeOptions({ ...options, engine: e.target.value as EngineMode })
                }
                className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-xs text-zinc-300 outline-none focus:border-orange-500"
                title="Select extraction engine"
              >
                <option value="auto">Engine: Auto</option>
                <option value="yt-dlp">Engine: yt-dlp</option>
                <option value="omniget">Engine: OmniGet CLI</option>
              </select>
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={onStartDownload}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 px-5 py-2.5 text-sm font-semibold text-zinc-950 shadow-lg shadow-orange-500/20 transition hover:brightness-110 disabled:opacity-50 sm:w-auto"
            >
              <Download className="h-4 w-4" />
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
