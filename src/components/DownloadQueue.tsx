import {
  AlertCircle,
  CheckCircle2,
  Download,
  Film,
  History,
  Loader2,
  Music,
  Play,
  RotateCcw,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { DownloadJob, HistoryItem } from '../types';
import { formatBytes } from '../lib/platform';
import { getJobFileUrl } from '../lib/api';

interface DownloadQueueProps {
  engineUrl: string;
  jobs: DownloadJob[];
  history: HistoryItem[];
  onCancel: (id: string) => void;
  onDelete: (id: string) => void;
  onRetry: (job: DownloadJob) => void;
  onPreview: (job: DownloadJob) => void;
  onClearHistory: () => void;
  onRedownloadUrl: (url: string) => void;
}

const STATUS_META: Record<
  DownloadJob['status'],
  { label: string; badgeClass: string }
> = {
  queued: {
    label: 'Queued',
    badgeClass: 'border-zinc-700 bg-zinc-800 text-zinc-300',
  },
  extracting: {
    label: 'Extracting',
    badgeClass: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
  },
  downloading: {
    label: 'Downloading',
    badgeClass: 'border-orange-500/30 bg-orange-500/10 text-orange-300',
  },
  merging: {
    label: 'Merging FFmpeg',
    badgeClass: 'border-purple-500/30 bg-purple-500/10 text-purple-300',
  },
  completed: {
    label: 'Ready',
    badgeClass: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  },
  error: {
    label: 'Failed',
    badgeClass: 'border-red-500/30 bg-red-500/10 text-red-300',
  },
  cancelled: {
    label: 'Cancelled',
    badgeClass: 'border-zinc-700 bg-zinc-800 text-zinc-400',
  },
};

export function DownloadQueue({
  engineUrl,
  jobs,
  history,
  onCancel,
  onDelete,
  onRetry,
  onPreview,
  onClearHistory,
  onRedownloadUrl,
}: DownloadQueueProps) {
  if (jobs.length === 0 && history.length === 0) {
    return null;
  }

  return (
    <div className="space-y-6">
      {jobs.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-zinc-400">
              Active &amp; Recent Queue ({jobs.length})
            </h3>
          </div>

          <div className="space-y-3">
            {jobs.map((job) => {
              const meta = STATUS_META[job.status];
              const isRunning =
                job.status === 'queued' ||
                job.status === 'extracting' ||
                job.status === 'downloading' ||
                job.status === 'merging';

              return (
                <div
                  key={job.id}
                  className="rounded-2xl border border-zinc-800/90 bg-zinc-900/50 p-4 transition hover:border-zinc-700/80"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
                        {job.thumbnail ? (
                          <img
                            src={job.thumbnail}
                            alt=""
                            className="h-full w-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : job.audioOnly ? (
                          <Music className="h-5 w-5 text-orange-400" />
                        ) : (
                          <Film className="h-5 w-5 text-orange-400" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
                          >
                            {isRunning && <Loader2 className="h-3 w-3 animate-spin" />}
                            {job.status === 'completed' && (
                              <CheckCircle2 className="h-3 w-3" />
                            )}
                            {job.status === 'error' && (
                              <AlertCircle className="h-3 w-3" />
                            )}
                            {meta.label}
                          </span>
                          <span className="font-mono-num text-[11px] uppercase text-zinc-400">
                            {job.audioOnly
                              ? `Audio · ${job.format}`
                              : `${job.quality === 'best' ? 'Best' : `${job.quality}p`} · ${job.format}`}
                          </span>
                          {job.fileSize && (
                            <span className="font-mono-num text-[11px] text-zinc-500">
                              {formatBytes(job.fileSize)}
                            </span>
                          )}
                        </div>

                        <p className="mt-1 truncate text-sm font-medium text-zinc-100">
                          {job.fileName || job.title || job.url}
                        </p>

                        {job.error && (
                          <p className="mt-1 text-xs text-red-400">{job.error}</p>
                        )}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
                      {job.status === 'completed' && (
                        <>
                          <button
                            type="button"
                            onClick={() => onPreview(job)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs font-medium text-zinc-100 transition hover:bg-zinc-700"
                          >
                            <Play className="h-3.5 w-3.5 text-orange-400" />
                            Preview
                          </button>

                          <a
                            href={getJobFileUrl(engineUrl, job.id, false)}
                            download={job.fileName || 'video'}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 shadow-sm transition hover:bg-emerald-400"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Save File
                          </a>
                        </>
                      )}

                      {isRunning && (
                        <button
                          type="button"
                          onClick={() => onCancel(job.id)}
                          className="inline-flex items-center gap-1 rounded-xl border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs font-medium text-zinc-300 transition hover:border-red-500/40 hover:text-red-300"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Cancel
                        </button>
                      )}

                      {(job.status === 'error' || job.status === 'cancelled') && (
                        <button
                          type="button"
                          onClick={() => onRetry(job)}
                          className="inline-flex items-center gap-1 rounded-xl border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs font-medium text-zinc-200 transition hover:bg-zinc-700"
                        >
                          <RotateCcw className="h-3.5 w-3.5 text-orange-400" />
                          Retry
                        </button>
                      )}

                      {!isRunning && (
                        <button
                          type="button"
                          onClick={() => onDelete(job.id)}
                          className="rounded-xl border border-zinc-800 bg-zinc-950 p-2 text-zinc-500 transition hover:border-red-500/30 hover:text-red-400"
                          title="Remove and clean up temp file"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Progress bar */}
                  {(isRunning || job.status === 'completed') && (
                    <div className="mt-3 space-y-1.5">
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            job.status === 'completed'
                              ? 'bg-emerald-500'
                              : job.status === 'merging'
                                ? 'bg-purple-500'
                                : 'bg-gradient-to-r from-orange-500 to-amber-400'
                          }`}
                          style={{ width: `${Math.max(job.progress || 0, isRunning ? 3 : 100)}%` }}
                        />
                      </div>
                      {isRunning && (
                        <div className="flex flex-wrap items-center justify-between gap-2 font-mono-num text-[11px] text-zinc-400">
                          <span>{job.progress.toFixed(1)}%</span>
                          <div className="flex items-center gap-3">
                            {job.totalBytes && (
                              <span>
                                {formatBytes(job.downloadedBytes)} / {formatBytes(job.totalBytes)}
                              </span>
                            )}
                            {job.speed && <span className="text-orange-300">{job.speed}</span>}
                            {job.eta && <span>ETA {job.eta}</span>}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* History */}
      {history.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="inline-flex items-center gap-2 font-display text-sm font-semibold uppercase tracking-wider text-zinc-400">
              <History className="h-4 w-4 text-zinc-500" />
              Recent History
            </h3>
            <button
              type="button"
              onClick={onClearHistory}
              className="text-xs text-zinc-500 transition hover:text-zinc-300"
            >
              Clear history
            </button>
          </div>

          <div className="divide-y divide-zinc-800/70 overflow-hidden rounded-2xl border border-zinc-800/80 bg-zinc-900/30">
            {history.slice(0, 8).map((item) => (
              <div
                key={`${item.id}-${item.completedAt}`}
                className="flex items-center justify-between gap-3 px-4 py-3 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-zinc-200">{item.title}</p>
                  <p className="mt-0.5 truncate font-mono-num text-[11px] text-zinc-500">
                    {item.platform} · {item.audioOnly ? 'Audio' : `${item.quality}p`} ·{' '}
                    {item.format.toUpperCase()}
                    {item.fileSize ? ` · ${formatBytes(item.fileSize)}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onRedownloadUrl(item.url)}
                  className="shrink-0 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-[11px] font-medium text-zinc-300 transition hover:border-orange-500/40 hover:text-orange-300"
                >
                  Load URL
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
