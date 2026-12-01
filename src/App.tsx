import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, ExternalLink, Globe, ShieldCheck } from 'lucide-react';
import type { DownloadJob, DownloadOptions, EngineHealth, HistoryItem, MediaInfo } from './types';
import {
  cancelJob,
  checkEngineHealth,
  createDownloadJob,
  deleteJob,
  fetchMediaInfo,
  listJobs,
  subscribeToJobEvents,
  triggerDirectBrowserDownload,
} from './lib/api';
import { isDirectMediaUrl } from './lib/platform';
import {
  addHistoryItem,
  clearHistory,
  getHistory,
  getSavedEngineUrl,
  getSavedOptions,
  saveEngineUrl,
  saveOptions,
} from './lib/storage';
import { Header } from './components/Header';
import { UrlInputBar } from './components/UrlInputBar';
import { MediaPreviewCard } from './components/MediaPreviewCard';
import { DownloadQueue } from './components/DownloadQueue';
import { EngineModal } from './components/EngineModal';
import { PreviewModal } from './components/PreviewModal';

const SUPPORTED_PLATFORMS = [
  'YouTube',
  'Instagram',
  'TikTok',
  'X / Twitter',
  'Facebook',
  'Vimeo',
  'Reddit',
  'Twitch',
  'Bilibili',
  'Direct MP4/MP3',
];

export function App() {
  const [engineUrl, setEngineUrl] = useState<string>(getSavedEngineUrl);
  const [health, setHealth] = useState<EngineHealth | null>(null);
  const [checkingEngine, setCheckingEngine] = useState(true);
  const [engineModalOpen, setEngineModalOpen] = useState(false);

  const [urlInput, setUrlInput] = useState('');
  const [batchMode, setBatchMode] = useState(false);
  const [inspecting, setInspecting] = useState(false);
  const [inspectError, setInspectError] = useState<string | null>(null);
  const [mediaInfo, setMediaInfo] = useState<MediaInfo | null>(null);
  const [options, setOptions] = useState<DownloadOptions>(getSavedOptions);

  const [jobs, setJobs] = useState<DownloadJob[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>(getHistory);
  const [submitting, setSubmitting] = useState(false);
  const [previewJob, setPreviewJob] = useState<DownloadJob | null>(null);

  const subscriptionsRef = useRef<Map<string, () => void>>(new Map());

  const handleJobUpdate = useCallback((updated: DownloadJob) => {
    setJobs((prev) => {
      const idx = prev.findIndex((j) => j.id === updated.id);
      if (idx === -1) return [updated, ...prev];
      const next = [...prev];
      next[idx] = updated;
      return next;
    });

    if (updated.status === 'completed') {
      const nextHist = addHistoryItem({
        id: updated.id,
        url: updated.url,
        title: updated.title || updated.fileName || updated.url,
        platform: updated.platform,
        quality: updated.quality,
        format: updated.format,
        audioOnly: updated.audioOnly,
        fileName: updated.fileName,
        fileSize: updated.fileSize,
        completedAt: updated.completedAt || Date.now(),
      });
      setHistory(nextHist);
    }
  }, []);

  const ensureSubscription = useCallback(
    (job: DownloadJob, currentEngineUrl: string) => {
      const activeStatuses = ['queued', 'extracting', 'downloading', 'merging'];
      if (!activeStatuses.includes(job.status)) return;
      if (subscriptionsRef.current.has(job.id)) return;

      const unsub = subscribeToJobEvents(
        currentEngineUrl,
        job.id,
        (updated) => {
          handleJobUpdate(updated);
          if (!activeStatuses.includes(updated.status)) {
            subscriptionsRef.current.delete(job.id);
          }
        },
        () => {
          subscriptionsRef.current.delete(job.id);
        }
      );
      subscriptionsRef.current.set(job.id, unsub);
    },
    [handleJobUpdate]
  );

  const refreshEngine = useCallback(
    async (targetUrl: string) => {
      setCheckingEngine(true);
      try {
        const res = await checkEngineHealth(targetUrl);
        setHealth(res);
        const existingJobs = await listJobs(targetUrl);
        setJobs(existingJobs);
        for (const job of existingJobs) {
          ensureSubscription(job, targetUrl);
        }
      } catch {
        setHealth(null);
      } finally {
        setCheckingEngine(false);
      }
    },
    [ensureSubscription]
  );

  useEffect(() => {
    refreshEngine(engineUrl);
    return () => {
      for (const unsub of subscriptionsRef.current.values()) {
        unsub();
      }
      subscriptionsRef.current.clear();
    };
  }, [engineUrl, refreshEngine]);

  const handleChangeOptions = (next: DownloadOptions) => {
    setOptions(next);
    saveOptions(next);
  };

  const handleSaveEngineUrl = (nextUrl: string) => {
    const saved = saveEngineUrl(nextUrl);
    setEngineUrl(saved);
    refreshEngine(saved);
  };

  const handleInspect = async () => {
    const target = urlInput.trim();
    if (!target) return;
    setInspecting(true);
    setInspectError(null);
    setMediaInfo(null);

    try {
      const info = await fetchMediaInfo(engineUrl, target, options.engine);
      setMediaInfo(info);
    } catch (err) {
      setInspectError(err instanceof Error ? err.message : 'Failed to fetch media info.');
    } finally {
      setInspecting(false);
    }
  };

  const startDownloadForUrl = async (
    targetUrl: string,
    meta?: Partial<MediaInfo>
  ) => {
    if (!health?.ok) {
      if (isDirectMediaUrl(targetUrl)) {
        triggerDirectBrowserDownload(targetUrl);
        return;
      }
      setEngineModalOpen(true);
      return;
    }

    const job = await createDownloadJob(engineUrl, {
      url: targetUrl,
      title: meta?.title,
      thumbnail: meta?.thumbnail,
      platform: meta?.platform,
      uploader: meta?.uploader,
      duration: meta?.duration,
      ...options,
    });
    handleJobUpdate(job);
    ensureSubscription(job, engineUrl);
  };

  const handleStartFromPreview = async () => {
    if (!mediaInfo) return;
    setSubmitting(true);
    setInspectError(null);
    try {
      await startDownloadForUrl(mediaInfo.url || urlInput.trim(), mediaInfo);
    } catch (err) {
      setInspectError(err instanceof Error ? err.message : 'Could not queue download.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickDownload = async (urls: string[]) => {
    setInspectError(null);
    setSubmitting(true);
    try {
      for (const u of urls) {
        const useMeta = mediaInfo && (mediaInfo.url === u || urlInput.trim() === u) ? mediaInfo : undefined;
        await startDownloadForUrl(u, useMeta);
      }
      if (batchMode) setUrlInput('');
    } catch (err) {
      setInspectError(err instanceof Error ? err.message : 'Failed to queue download.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (id: string) => {
    try {
      const updated = await cancelJob(engineUrl, id);
      handleJobUpdate(updated);
    } catch {
      // ignore
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteJob(engineUrl, id);
      setJobs((prev) => prev.filter((j) => j.id !== id));
    } catch {
      // ignore
    }
  };

  const handleRetry = async (job: DownloadJob) => {
    await startDownloadForUrl(job.url, {
      title: job.title,
      thumbnail: job.thumbnail,
      platform: job.platform,
      uploader: job.uploader,
      duration: job.duration,
    });
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#09090b] text-zinc-100">
      <Header
        engineUrl={engineUrl}
        health={health}
        checking={checkingEngine}
        onOpenEngineModal={() => setEngineModalOpen(true)}
      />

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-8 sm:px-6 sm:py-10">
        {/* Hero */}
        <div className="space-y-2 text-center sm:text-left">
          <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Download any video,{' '}
            <span className="bg-gradient-to-r from-orange-400 to-amber-300 bg-clip-text text-transparent">
              in full quality.
            </span>
          </h1>
          <p className="max-w-2xl text-sm text-zinc-400">
            Paste a link from YouTube, Instagram, TikTok, X, or 1,800+ supported sites. Powered
            by yt-dlp, OmniGet, and FFmpeg — hosted cleanly on GitHub Pages.
          </p>
        </div>

        {/* Engine offline notice */}
        {!checkingEngine && !health?.ok && (
          <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <div>
                <p className="font-semibold text-amber-100">
                  Companion Engine is currently offline
                </p>
                <p className="mt-0.5 text-amber-200/80">
                  Direct <code className="rounded bg-black/30 px-1">.mp4/.mp3</code> links still
                  download in browser-only mode. Start your local engine (
                  <code className="rounded bg-black/30 px-1">npm run engine</code>) or connect a
                  remote server for YouTube &amp; social platforms.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setEngineModalOpen(true)}
              className="shrink-0 rounded-xl border border-amber-400/40 bg-amber-400/15 px-3.5 py-2 font-semibold text-amber-100 transition hover:bg-amber-400/25"
            >
              Setup Engine
            </button>
          </div>
        )}

        {/* Input */}
        <UrlInputBar
          urlInput={urlInput}
          onChangeUrl={(val) => {
            setUrlInput(val);
            setInspectError(null);
          }}
          batchMode={batchMode}
          onToggleBatch={() => {
            setBatchMode((b) => !b);
            setMediaInfo(null);
          }}
          inspecting={inspecting}
          engineOnline={Boolean(health?.ok)}
          onInspect={handleInspect}
          onQuickDownload={handleQuickDownload}
        />

        {inspectError && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-300">
            {inspectError}
          </div>
        )}

        {/* Media Preview */}
        {mediaInfo && (
          <MediaPreviewCard
            info={mediaInfo}
            options={options}
            onChangeOptions={handleChangeOptions}
            onStartDownload={handleStartFromPreview}
            submitting={submitting}
          />
        )}

        {/* Queue & History */}
        <DownloadQueue
          engineUrl={engineUrl}
          jobs={jobs}
          history={history}
          onCancel={handleCancel}
          onDelete={handleDelete}
          onRetry={handleRetry}
          onPreview={(job) => setPreviewJob(job)}
          onClearHistory={() => {
            clearHistory();
            setHistory([]);
          }}
          onRedownloadUrl={(u) => {
            setBatchMode(false);
            setUrlInput(u);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />

        {/* Supported Platforms Footer Strip */}
        <section className="rounded-2xl border border-zinc-800/70 bg-zinc-900/25 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400">
              <Globe className="h-3.5 w-3.5 text-orange-400" />
              Supported Platforms
            </span>
            <span className="inline-flex items-center gap-1.5 text-[11px] text-zinc-500">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              Private &amp; Local — No ads, no tracking
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SUPPORTED_PLATFORMS.map((p) => (
              <span
                key={p}
                className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-[11px] text-zinc-400"
              >
                {p}
              </span>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-zinc-800/70 py-5 text-center text-xs text-zinc-500">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 sm:px-6">
          <span>SaveVid · Universal Video &amp; Audio Downloader</span>
          <span>
            Developed by{' '}
            <a
              href="https://mdziaulhasan.com/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-medium text-orange-400 transition hover:text-orange-300"
            >
              MD. Ziaul Hasan
              <ExternalLink className="h-3 w-3" />
            </a>
          </span>
        </div>
      </footer>

      <EngineModal
        open={engineModalOpen}
        onClose={() => setEngineModalOpen(false)}
        engineUrl={engineUrl}
        health={health}
        checking={checkingEngine}
        onSaveEngineUrl={handleSaveEngineUrl}
        onRetest={() => refreshEngine(engineUrl)}
      />

      <PreviewModal
        job={previewJob}
        engineUrl={engineUrl}
        onClose={() => setPreviewJob(null)}
      />
    </div>
  );
}

export default App;
