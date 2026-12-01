import { CheckCircle2, ChevronDown, Film, Music, Zap } from 'lucide-react';
import type { DownloadOptions, EngineMode } from '../types';

interface QualityPanelProps {
  options: DownloadOptions;
  onChangeOptions: (next: DownloadOptions) => void;
  availableQualities?: number[];
}

const DEFAULT_QUALITIES = [2160, 1440, 1080, 720, 480, 360];

export function QualityPanel({
  options,
  onChangeOptions,
  availableQualities,
}: QualityPanelProps) {
  const qualities =
    availableQualities && availableQualities.length > 0
      ? availableQualities
      : DEFAULT_QUALITIES;

  const handleAudioToggle = (audioOnly: boolean) => {
    onChangeOptions({
      ...options,
      audioOnly,
      format: audioOnly
        ? options.format === 'm4a' || options.format === 'mp3'
          ? options.format
          : 'mp3'
        : options.format === 'mp4' || options.format === 'mkv' || options.format === 'webm'
          ? options.format
          : 'mp4',
    });
  };

  return (
    <aside className="savevid-glass relative flex flex-col justify-between overflow-hidden rounded-2xl border border-indigo-400/20 p-5 shadow-2xl shadow-black/40">
      {/* Decorative bottom wave matching reference */}
      <svg
        viewBox="0 0 320 90"
        className="pointer-events-none absolute bottom-0 left-0 right-0 w-full opacity-80"
        preserveAspectRatio="none"
        fill="none"
      >
        <defs>
          <linearGradient id="waveGrad1" x1="0" y1="0" x2="320" y2="90" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#4F46E5" stopOpacity="0.65" />
            <stop offset="55%" stopColor="#2563EB" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#06B6D4" stopOpacity="0.85" />
          </linearGradient>
        </defs>
        <path
          d="M0 58C52 38 102 74 162 48C222 22 272 52 320 18V90H0V58Z"
          fill="url(#waveGrad1)"
        />
        <path
          d="M0 70C64 46 124 84 196 58C252 38 290 62 320 42V90H0V70Z"
          fill="#22D3EE"
          fillOpacity="0.22"
        />
      </svg>

      <div className="relative space-y-5 pb-14">
        <div className="flex items-center gap-2">
          <Zap className="h-4 w-4 text-amber-400" />
          <h2 className="font-display text-base font-semibold text-white">
            Choose Quality
          </h2>
        </div>

        {/* Quality Select */}
        <div className="space-y-1.5">
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 rounded bg-cyan-500/20 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-cyan-300 ring-1 ring-cyan-400/30">
              {options.audioOnly ? 'HQ' : 'HD'}
            </span>
            <select
              disabled={options.audioOnly}
              value={options.quality}
              onChange={(e) => onChangeOptions({ ...options, quality: e.target.value })}
              className="w-full appearance-none rounded-xl border border-indigo-400/25 bg-[#0b0e26]/90 py-2.5 pl-12 pr-9 text-xs font-medium text-white outline-none transition focus:border-cyan-400/60 disabled:opacity-50"
            >
              <option value="best">Best Available Quality</option>
              {qualities.map((q) => (
                <option key={q} value={String(q)}>
                  {q >= 2160
                    ? `${q}p (4K UHD)`
                    : q >= 1440
                      ? `${q}p (2K QHD)`
                      : q >= 1080
                        ? `${q}p (Full HD)`
                        : `${q}p`}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-indigo-300" />
          </div>
        </div>

        {/* Format Toggle (MP4 vs MP3) */}
        <div className="space-y-2">
          <label className="block text-xs font-medium text-indigo-200/80">
            Format
          </label>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => handleAudioToggle(false)}
              className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold transition-all ${
                !options.audioOnly
                  ? 'border-violet-400/70 bg-gradient-to-r from-indigo-600/80 to-purple-600/80 text-white shadow-lg shadow-indigo-600/30'
                  : 'border-indigo-400/20 bg-[#0b0e26]/70 text-slate-300 hover:border-indigo-400/40 hover:text-white'
              }`}
            >
              <Film className="h-3.5 w-3.5" />
              MP4
            </button>

            <button
              type="button"
              onClick={() => handleAudioToggle(true)}
              className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold transition-all ${
                options.audioOnly
                  ? 'border-cyan-400/70 bg-gradient-to-r from-cyan-500/80 to-indigo-600/80 text-white shadow-lg shadow-cyan-500/25'
                  : 'border-indigo-400/20 bg-[#0b0e26]/70 text-slate-300 hover:border-indigo-400/40 hover:text-white'
              }`}
            >
              <Music className="h-3.5 w-3.5" />
              MP3
            </button>
          </div>

          {/* Advanced compact container + engine row */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <select
              value={options.format}
              onChange={(e) => onChangeOptions({ ...options, format: e.target.value })}
              className="rounded-lg border border-indigo-400/20 bg-[#0b0e26]/80 px-2.5 py-1.5 font-mono-num text-[11px] uppercase text-indigo-200 outline-none focus:border-cyan-400/60"
              title="Container format"
            >
              {options.audioOnly ? (
                <>
                  <option value="mp3">MP3</option>
                  <option value="m4a">M4A</option>
                </>
              ) : (
                <>
                  <option value="mp4">MP4</option>
                  <option value="mkv">MKV</option>
                  <option value="webm">WEBM</option>
                </>
              )}
            </select>

            <select
              value={options.engine}
              onChange={(e) =>
                onChangeOptions({ ...options, engine: e.target.value as EngineMode })
              }
              className="rounded-lg border border-indigo-400/20 bg-[#0b0e26]/80 px-2 py-1.5 text-[11px] text-indigo-200 outline-none focus:border-cyan-400/60"
              title="Extraction engine"
            >
              <option value="auto">Auto Engine</option>
              <option value="yt-dlp">yt-dlp</option>
              <option value="omniget">OmniGet CLI</option>
            </select>
          </div>

          {!options.audioOnly && (
            <label className="flex cursor-pointer items-center gap-2 pt-1 text-[11px] text-indigo-200/80">
              <input
                type="checkbox"
                checked={options.subtitles}
                onChange={(e) =>
                  onChangeOptions({ ...options, subtitles: e.target.checked })
                }
                className="h-3.5 w-3.5 rounded border-indigo-400/40 bg-[#0b0e26] accent-cyan-400"
              />
              Embed Subtitles (when available)
            </label>
          )}
        </div>

        {/* Highlights matching reference */}
        <ul className="space-y-2 border-t border-indigo-400/15 pt-3 text-xs text-slate-200">
          {[
            'Ultra Fast Download',
            'High Quality Output',
            'Private & Local Engine',
          ].map((label) => (
            <li key={label} className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>{label}</span>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
