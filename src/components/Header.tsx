import { Activity, Cpu, Settings2, WifiOff } from 'lucide-react';
import type { EngineHealth } from '../types';

interface HeaderProps {
  engineUrl: string;
  health: EngineHealth | null;
  checking: boolean;
  onOpenEngineModal: () => void;
}

export function Header({ engineUrl, health, checking, onOpenEngineModal }: HeaderProps) {
  const isOnline = Boolean(health?.ok);
  const isLocal = engineUrl.includes('127.0.0.1') || engineUrl.includes('localhost');

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-[#09090b]/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-amber-600 shadow-lg shadow-orange-500/20">
            <svg viewBox="0 0 24 24" className="h-5 w-5 text-white" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 4v12m0 0-4.5-4.5M12 16l4.5-4.5" />
              <path d="M5 20h14" />
            </svg>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display text-lg font-bold tracking-tight text-white">
                OmniGet
              </span>
              <span className="rounded-md border border-orange-500/30 bg-orange-500/10 px-1.5 py-0.5 font-mono-num text-[10px] font-semibold uppercase tracking-wider text-orange-400">
                Web
              </span>
            </div>
            <p className="hidden text-xs text-zinc-400 sm:block">
              Universal Video &amp; Audio Downloader
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenEngineModal}
            className={`group flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-all ${
              isOnline
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/15'
                : 'border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/15'
            }`}
            title="Configure download engine connection"
          >
            {checking ? (
              <Activity className="h-3.5 w-3.5 animate-pulse" />
            ) : isOnline ? (
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
              </span>
            ) : (
              <WifiOff className="h-3.5 w-3.5" />
            )}

            <span className="hidden sm:inline">
              {checking
                ? 'Connecting...'
                : isOnline
                  ? isLocal
                    ? 'Local Engine Ready'
                    : 'Remote Engine Ready'
                  : 'Engine Offline'}
            </span>
            <span className="sm:hidden">{isOnline ? 'Ready' : 'Offline'}</span>

            <Settings2 className="h-3.5 w-3.5 opacity-70 transition-transform group-hover:rotate-45" />
          </button>

          {isOnline && health && (
            <button
              type="button"
              onClick={onOpenEngineModal}
              className="hidden items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-900/90 px-2.5 py-1.5 text-[11px] text-zinc-400 transition hover:border-zinc-700 hover:text-zinc-200 md:flex"
              title="Detected backend tools"
            >
              <Cpu className="h-3 w-3 text-orange-400" />
              <span>
                {[
                  health.tools.ytdlp.available && 'yt-dlp',
                  health.tools.omnigetCli.available && 'omniget',
                  health.tools.ffmpeg.available && 'ffmpeg',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
