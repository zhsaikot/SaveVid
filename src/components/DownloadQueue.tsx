import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Download,
  Film,
  Loader2,
  Music,
  Play,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import type { DownloadJob } from '../types';
import { formatBytes } from '../lib/platform';
import { getJobFileUrl } from '../lib/api';

interface DownloadQueueProps {
  engineUrl: string;
  jobs: DownloadJob[];
  limit?: number;
  title?: string;
  onViewAll?: () => void;
  onCancel: (id: string) => void;
  onDelete: (id: string) => void;
  onRetry: (job: DownloadJob) => void;
  onPreview: (job: DownloadJob) => void;
  onOpenCookies?: () => void;
}

export function DownloadQueue({
  engineUrl,
  jobs,
  limit,
  title = 'Recent Downloads',
  onViewAll,
  onCancel,
  onDelete,
  onRetry,
  onPreview,
  onOpenCookies,
}: DownloadQueueProps) {
  const visibleJobs = typeof limit === 'number' ? jobs.slice(0, limit) : jobs;

  return (
    <section className="savevid-glass overflow-hidden rounded-2xl border border-indigo-400/20 shadow-2xl shadow-black/40">
      <div className="flex items-center justify-between border-b border-indigo-400/15 px-5 py-3.5">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-indigo-300" />
          <h3 className="font-display text-sm font-semibold text-white">
            {title}
          </h3>
          {jobs.length > 0 && (
            <span className="rounded-full bg-indigo-500/20 px-2 py-0.5 font-mono-num text-[11px] text-indigo-200">
              {jobs.length}
            </span>
          )}
        </div>

        {onViewAll && jobs.length > 0 && (
          <button
            type="button"
            onClick={onViewAll}
            className="inline-flex items-center gap-1 text-xs font-medium text-indigo-300 transition hover:text-cyan-300"
          >
            View All
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {visibleJobs.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-1.5 px-6 py-10 text-center">
          <p className="text-sm font-medium text-indigo-100/80">
            No downloads in this session yet
          </p>
          <p className="text-xs text-indigo-300/60">
            Paste any video link above and click Download to see live progress here.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-indigo-400/10">
          {visibleJobs.map((job) => {
            const isRunning =
              job.status === 'queued' ||
              job.status === 'extracting' ||
              job.status === 'downloading' ||
              job.status === 'merging';

            const progressPct =
              job.status === 'completed'
                ? 100
                : Math.max(job.progress || 0, isRunning ? 6 : 0);

            return (
              <div
                key={job.id}
                className="grid grid-cols-1 items-center gap-3 px-5 py-3.5 transition hover:bg-white/[0.03] md:grid-cols-[minmax(0,2.2fr)_minmax(140px,1.2fr)_minmax(110px,0.9fr)_minmax(90px,0.7fr)_auto]"
              >
                {/* Media Info */}
                <div className="flex min-w-0 items-center gap-3.5">
                  <div className="relative h-12 w-20 shrink-0 overflow-hidden rounded-lg border border-indigo-400/20 bg-[#0b0e26]">
                    {job.thumbnail ? (
                      <img
                        src={job.thumbnail}
                        alt=""
                        className="h-full w-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center">
                        {job.audioOnly ? (
                          <Music className="h-5 w-5 text-cyan-400" />
                        ) : (
                          <Film className="h-5 w-5 text-indigo-400" />
                        )}
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-white">
                      {job.fileName || job.title || job.url}
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-indigo-200/70">
                      <span className="capitalize text-cyan-300">{job.platform}</span>
                      <span>·</span>
                      <span className="font-mono-num uppercase">
                        {job.audioOnly
                          ? `Audio (${job.format})`
                          : `${job.quality === 'best' ? 'Best HD' : `${job.quality}p`} · ${job.format}`}
                      </span>
                    </div>
                    {job.error && (
                      <div className="mt-1 space-y-1">
                        <p className="text-[11px] leading-snug text-rose-400">
                          {job.error}
                        </p>
                        {/cookies/i.test(job.error) && onOpenCookies && (
                          <button
                            type="button"
                            onClick={onOpenCookies}
                            className="text-[11px] font-medium text-cyan-300 underline underline-offset-2 hover:text-cyan-200"
                          >
                            Open Site Cookies Settings →
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="w-full">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#0a0d24] ring-1 ring-white/5">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        job.status === 'completed'
                          ? 'bg-gradient-to-r from-emerald-500 to-green-400'
                          : job.status === 'error'
                            ? 'bg-rose-500'
                            : job.status === 'merging'
                              ? 'bg-gradient-to-r from-purple-500 to-fuchsia-400'
                              : 'bg-gradient-to-r from-blue-500 to-cyan-400'
                      }`}
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>

                {/* Status + Size wrapper on mobile (contents on md+ to preserve 5-col grid) */}
                <div className="flex items-center justify-between gap-2 md:contents">
                  {/* Status */}
                  <div className="flex items-center gap-1.5 text-xs font-medium">
                    {job.status === 'completed' && (
                      <span className="inline-flex items-center gap-1.5 text-emerald-400">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        Completed
                      </span>
                    )}
                    {job.status === 'queued' && (
                      <span className="inline-flex items-center gap-1.5 text-indigo-300/75">
                        <Clock className="h-4 w-4 shrink-0" />
                        Queued
                      </span>
                    )}
                    {job.status === 'extracting' && (
                      <span className="inline-flex items-center gap-1.5 text-cyan-300">
                        <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                        Extracting...
                      </span>
                    )}
                    {job.status === 'downloading' && (
                      <span className="inline-flex items-center gap-1.5 font-mono-num text-cyan-300">
                        <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                        {Math.round(job.progress)}%
                      </span>
                    )}
                    {job.status === 'merging' && (
                      <span className="inline-flex items-center gap-1.5 text-purple-300">
                        <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                        Merging...
                      </span>
                    )}
                    {job.status === 'error' && (
                      <span className="inline-flex items-center gap-1.5 text-rose-400">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        Failed
                      </span>
                    )}
                    {job.status === 'cancelled' && (
                      <span className="text-slate-400">Cancelled</span>
                    )}
                  </div>

                  {/* Size / Speed */}
                  <div className="font-mono-num text-xs text-indigo-200/75">
                    {job.status === 'completed' && job.fileSize
                      ? formatBytes(job.fileSize)
                      : job.status === 'downloading' && job.totalBytes
                        ? `${formatBytes(job.downloadedBytes)} / ${formatBytes(job.totalBytes)}`
                        : job.speed || '—'}
                  </div>
                </div>

                {/* Circular Icon Action Buttons */}
                <div className="flex items-center justify-end gap-2 pt-1 md:pt-0">
                  {job.status === 'completed' && (
                    <>
                      <button
                        type="button"
                        onClick={() => onPreview(job)}
                        className="flex h-9 w-9 items-center justify-center rounded-full border border-indigo-400/25 bg-indigo-950/70 text-white transition hover:border-cyan-400/60 hover:bg-indigo-800/80 md:h-8 md:w-8"
                        title="Preview in browser"
                      >
                        <Play className="ml-0.5 h-3.5 w-3.5 text-cyan-300" />
                      </button>

                      <a
                        href={getJobFileUrl(engineUrl, job.id, false)}
                        download={job.fileName || 'video'}
                        className="flex h-9 items-center gap-1.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 px-3.5 text-xs font-semibold text-slate-950 shadow-md shadow-emerald-500/20 transition hover:brightness-110 md:h-8 md:px-3"
                        title="Save file to your device"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Save</span>
                      </a>
                    </>
                  )}

                  {isRunning && (
                    <button
                      type="button"
                      onClick={() => onCancel(job.id)}
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-indigo-400/25 bg-indigo-950/70 text-indigo-200 transition hover:border-rose-400/50 hover:text-rose-300"
                      title="Cancel download"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}

                  {(job.status === 'error' || job.status === 'cancelled') && (
                    <button
                      type="button"
                      onClick={() => onRetry(job)}
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-indigo-400/25 bg-indigo-950/70 text-cyan-300 transition hover:bg-indigo-800/80"
                      title="Retry download"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  )}

                  {!isRunning && (
                    <button
                      type="button"
                      onClick={() => onDelete(job.id)}
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-indigo-400/20 bg-indigo-950/50 text-indigo-300/70 transition hover:border-rose-400/40 hover:text-rose-400"
                      title="Remove from list"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
