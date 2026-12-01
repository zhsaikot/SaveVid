import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  ExternalLink,
  Globe,
  History as HistoryIcon,
  Server,
  Settings2,
  ShieldCheck,
  Smartphone,
  Trash2,
  WifiOff,
} from 'lucide-react';
import type {
  DownloadJob,
  DownloadOptions,
  EngineHealth,
  HistoryItem,
  MediaInfo,
} from './types';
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
import { formatBytes, isDirectMediaUrl } from './lib/platform';
import { extractSharedUrlFromQuery, usePwaInstall } from './lib/pwa';
import {
  addHistoryItem,
  clearHistory,
  DEFAULT_ENGINE_URL,
  getHistory,
  getSavedEngineUrl,
  getSavedOptions,
  saveEngineUrl,
  saveOptions,
} from './lib/storage';
import {
  BrandLogo,
  MobileBottomNav,
  Sidebar,
  type NavTab,
} from './components/Sidebar';
import { HeroArt } from './components/HeroArt';
import { QualityPanel } from './components/QualityPanel';
import { UrlInputBar } from './components/UrlInputBar';
import { MediaPreviewCard } from './components/MediaPreviewCard';
import { DownloadQueue } from './components/DownloadQueue';
import { EngineModal } from './components/EngineModal';
import { PreviewModal } from './components/PreviewModal';

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('home');

  const [engineUrl, setEngineUrl] = useState<string>(getSavedEngineUrl);
  const [health, setHealth] = useState<EngineHealth | null>(null);
  const [checkingEngine, setCheckingEngine] = useState(true);
  const [engineModalOpen, setEngineModalOpen] = useState(false);

  const [urlInput, setUrlInput] = useState(() => extractSharedUrlFromQuery() || '');
  const [batchMode, setBatchMode] = useState(false);
  const [inspecting, setInspecting] = useState(false);
  const [inspectError, setInspectError] = useState<string | null>(null);
  const [mediaInfo, setMediaInfo] = useState<MediaInfo | null>(null);
  const [options, setOptions] = useState<DownloadOptions>(getSavedOptions);

  const [jobs, setJobs] = useState<DownloadJob[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>(getHistory);
  const [submitting, setSubmitting] = useState(false);
  const [previewJob, setPreviewJob] = useState<DownloadJob | null>(null);

  const { canInstall, isInstalled, isIos, promptInstall } = usePwaInstall();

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
        // If a stale remote/tunnel URL failed, fall back to local engine if reachable
        if (targetUrl !== DEFAULT_ENGINE_URL) {
          try {
            const localRes = await checkEngineHealth(DEFAULT_ENGINE_URL);
            const fallbackUrl =
              localRes.tunnelUrl && localRes.tunnelUrl !== targetUrl
                ? localRes.tunnelUrl.replace(/\/+$/, '')
                : DEFAULT_ENGINE_URL;
            const activeUrl =
              fallbackUrl !== DEFAULT_ENGINE_URL
                ? await checkEngineHealth(fallbackUrl)
                    .then(() => fallbackUrl)
                    .catch(() => DEFAULT_ENGINE_URL)
                : DEFAULT_ENGINE_URL;
            saveEngineUrl(activeUrl);
            setEngineUrl(activeUrl);
            setHealth(localRes);
            const existingJobs = await listJobs(activeUrl);
            setJobs(existingJobs);
            for (const job of existingJobs) {
              ensureSubscription(job, activeUrl);
            }
            return;
          } catch {
            // local also unreachable
          }
        }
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

  const startDownloadForUrl = async (targetUrl: string, meta?: Partial<MediaInfo>) => {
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
        const useMeta =
          mediaInfo && (mediaInfo.url === u || urlInput.trim() === u)
            ? mediaInfo
            : undefined;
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

  const activeDownloadCount = jobs.filter((j) =>
    ['queued', 'extracting', 'downloading', 'merging'].includes(j.status)
  ).length;

  const isOnline = Boolean(health?.ok);
  const isRemote =
    Boolean(health?.tunnelUrl) ||
    (!engineUrl.includes('127.0.0.1') && !engineUrl.includes('localhost'));

  return (
    <div className="relative min-h-[100dvh] overflow-x-hidden bg-[#070918] p-0 sm:p-4 lg:p-6">
      {/* Ambient Cosmic Glow Background */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-24 -top-24 h-96 w-96 rounded-full bg-indigo-600/20 blur-[120px]" />
        <div className="absolute -right-24 top-1/4 h-96 w-96 rounded-full bg-violet-600/20 blur-[120px]" />
        <div className="absolute bottom-0 left-1/3 h-80 w-80 rounded-full bg-cyan-500/15 blur-[120px]" />
      </div>

      {/* Main Window Shell */}
      <div className="relative mx-auto flex min-h-[100dvh] w-full max-w-[1280px] overflow-hidden border-indigo-400/20 bg-[#0b0e24]/92 shadow-[0_25px_90px_rgba(4,6,20,0.85)] backdrop-blur-2xl sm:min-h-[calc(100dvh-2rem)] sm:rounded-3xl sm:border lg:min-h-[calc(100dvh-3rem)]">
        <Sidebar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          activeDownloadCount={activeDownloadCount}
          health={health}
          engineUrl={engineUrl}
          onOpenEngineModal={() => setEngineModalOpen(true)}
          canInstallPwa={canInstall}
          onInstallPwa={() => void promptInstall()}
        />

        {/* Right Workspace Pane */}
        <div className="flex min-w-0 flex-1 flex-col justify-between">
          {/* Top Utility Bar */}
          <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-indigo-400/15 bg-[#0b0e24]/85 px-4 py-3 backdrop-blur-xl sm:px-7 sm:py-3.5 lg:static lg:bg-transparent lg:backdrop-blur-none">
            <div className="flex items-center gap-2.5">
              <div className="lg:hidden">
                <BrandLogo small />
              </div>
              <div className="lg:hidden">
                <div className="font-display text-base font-bold leading-tight text-white">
                  SaveVid
                </div>
                <div className="text-[10px] text-indigo-300/70">Download Engine</div>
              </div>
              <span className="hidden text-xs font-medium text-indigo-200/70 lg:inline">
                {activeTab === 'home' && 'Universal Video & Audio Downloader'}
                {activeTab === 'downloads' && 'Active Queue & Completed Files'}
                {activeTab === 'history' && 'Download History'}
                {activeTab === 'settings' && 'Engine & Connection Settings'}
                {activeTab === 'about' && 'About SaveVid'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {canInstall && (
                <button
                  type="button"
                  onClick={() => void promptInstall()}
                  className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/35 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25 lg:hidden"
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  Install
                </button>
              )}

              {isOnline && health && (
                <div className="hidden items-center gap-1.5 rounded-full border border-indigo-400/20 bg-indigo-950/60 px-3 py-1.5 text-[11px] text-indigo-200 sm:flex">
                  <Cpu className="h-3.5 w-3.5 text-cyan-400" />
                  <span>
                    {[
                      health.tools.ytdlp.available && 'yt-dlp',
                      health.tools.omnigetCli.available && 'omniget',
                      health.tools.ffmpeg.available && 'ffmpeg',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </div>
              )}

              <button
                type="button"
                onClick={() => setEngineModalOpen(true)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-medium transition sm:gap-2 sm:px-3 ${
                  isOnline
                    ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                    : 'border-amber-400/35 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                }`}
              >
                {checkingEngine ? (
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
                  {checkingEngine
                    ? 'Checking...'
                    : isOnline
                      ? isRemote
                        ? 'Tunnel Ready'
                        : 'Engine Ready'
                      : 'Engine Offline'}
                </span>
                <span className="sm:hidden">
                  {checkingEngine ? '...' : isOnline ? 'Ready' : 'Offline'}
                </span>
                <Settings2 className="h-3.5 w-3.5 opacity-75" />
              </button>
            </div>
          </header>

          {/* Main Content */}
          <main className="flex-1 space-y-5 p-4 sm:space-y-6 sm:p-7">
            {/* Offline Banner */}
            {!checkingEngine && !isOnline && (
              <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-amber-400/30 bg-amber-500/10 p-4 text-xs text-amber-100 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  <div>
                    <p className="font-semibold">Companion Engine is Offline</p>
                    <p className="mt-0.5 text-amber-200/80">
                      Direct <code className="rounded bg-black/30 px-1">.mp4/.mp3</code> links
                      download in browser-only mode. Run{' '}
                      <code className="rounded bg-black/30 px-1">npm run tunnel</code> on your
                      PC or connect an engine URL for YouTube, TikTok &amp; social sites.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEngineModalOpen(true)}
                  className="shrink-0 rounded-xl bg-amber-400/20 px-3.5 py-2 font-semibold text-amber-100 ring-1 ring-amber-400/40 transition hover:bg-amber-400/30"
                >
                  Setup Engine
                </button>
              </div>
            )}

            {/* HOME VIEW */}
            {activeTab === 'home' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 gap-5 sm:gap-6 xl:grid-cols-[1fr_290px]">
                  {/* Left Hero + Input */}
                  <div className="flex flex-col justify-between space-y-4 sm:space-y-5">
                    <div className="flex items-center justify-between gap-4">
                      <div className="space-y-2">
                        <h1 className="font-display text-[28px] font-bold leading-[1.15] tracking-tight text-white sm:text-4xl lg:text-[42px]">
                          Download Videos
                          <br />
                          Faster &amp;{' '}
                          <span className="bg-gradient-to-r from-cyan-400 via-sky-400 to-indigo-400 bg-clip-text text-transparent">
                            Easier
                          </span>
                        </h1>
                        <p className="max-w-md text-xs text-indigo-200/75 sm:text-sm">
                          Paste the video link, choose your quality, and download in seconds.
                        </p>
                      </div>

                      <HeroArt />
                    </div>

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
                      engineOnline={isOnline}
                      onInspect={handleInspect}
                      onQuickDownload={handleQuickDownload}
                    />

                    {inspectError && (
                      <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
                        {inspectError}
                      </div>
                    )}

                    {mediaInfo && (
                      <MediaPreviewCard
                        info={mediaInfo}
                        options={options}
                        onChangeOptions={handleChangeOptions}
                        onStartDownload={handleStartFromPreview}
                        onDismiss={() => setMediaInfo(null)}
                        submitting={submitting}
                      />
                    )}
                  </div>

                  {/* Right Choose Quality Panel */}
                  <QualityPanel
                    options={options}
                    onChangeOptions={handleChangeOptions}
                    availableQualities={mediaInfo?.qualities}
                  />
                </div>

                {/* Recent Downloads Table */}
                <DownloadQueue
                  engineUrl={engineUrl}
                  jobs={jobs}
                  limit={4}
                  title="Recent Downloads"
                  onViewAll={() => setActiveTab('downloads')}
                  onCancel={handleCancel}
                  onDelete={handleDelete}
                  onRetry={handleRetry}
                  onPreview={(job) => setPreviewJob(job)}
                  onOpenCookies={() => setEngineModalOpen(true)}
                />
              </div>
            )}

            {/* DOWNLOADS VIEW */}
            {activeTab === 'downloads' && (
              <DownloadQueue
                engineUrl={engineUrl}
                jobs={jobs}
                title="All Downloads"
                onCancel={handleCancel}
                onDelete={handleDelete}
                onRetry={handleRetry}
                onPreview={(job) => setPreviewJob(job)}
                onOpenCookies={() => setEngineModalOpen(true)}
              />
            )}

            {/* HISTORY VIEW */}
            {activeTab === 'history' && (
              <section className="savevid-glass overflow-hidden rounded-2xl border border-indigo-400/20 shadow-xl">
                <div className="flex items-center justify-between border-b border-indigo-400/15 px-5 py-3.5">
                  <div className="flex items-center gap-2">
                    <HistoryIcon className="h-4 w-4 text-cyan-400" />
                    <h2 className="font-display text-sm font-semibold text-white">
                      Download History ({history.length})
                    </h2>
                  </div>
                  {history.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        clearHistory();
                        setHistory([]);
                      }}
                      className="inline-flex items-center gap-1.5 text-xs text-rose-300 hover:text-rose-200"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Clear
                    </button>
                  )}
                </div>

                {history.length === 0 ? (
                  <div className="px-6 py-12 text-center text-sm text-indigo-200/70">
                    Your completed downloads will appear here automatically.
                  </div>
                ) : (
                  <div className="divide-y divide-indigo-400/10">
                    {history.map((item) => (
                      <div
                        key={`${item.id}-${item.completedAt}`}
                        className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-white">
                            {item.title}
                          </p>
                          <p className="mt-0.5 truncate font-mono-num text-[11px] text-indigo-200/70">
                            {item.platform} · {item.audioOnly ? 'Audio' : `${item.quality}p`} ·{' '}
                            {item.format.toUpperCase()}
                            {item.fileSize ? ` · ${formatBytes(item.fileSize)}` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setBatchMode(false);
                            setUrlInput(item.url);
                            setActiveTab('home');
                          }}
                          className="rounded-xl border border-indigo-400/25 bg-indigo-950/70 px-3 py-1.5 text-xs font-medium text-cyan-200 transition hover:bg-indigo-800/80"
                        >
                          Load URL
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* SETTINGS VIEW */}
            {activeTab === 'settings' && (
              <div className="grid gap-6 md:grid-cols-2">
                <section className="savevid-glass space-y-4 rounded-2xl border border-indigo-400/20 p-5">
                  <div className="flex items-center gap-2">
                    <Server className="h-4 w-4 text-cyan-400" />
                    <h2 className="font-display text-base font-semibold text-white">
                      Engine &amp; PWA App
                    </h2>
                  </div>
                  <p className="text-xs leading-relaxed text-indigo-200/75">
                    Connect SaveVid to your local engine (<code>http://127.0.0.1:8787</code>) or
                    a Cloudflare Tunnel URL to use SaveVid from any phone or computer.
                  </p>
                  <div className="flex items-center justify-between rounded-xl border border-indigo-400/15 bg-[#0b0e26]/80 px-3.5 py-2.5 text-xs">
                    <span className="truncate font-mono-num text-indigo-200">{engineUrl}</span>
                    {isOnline ? (
                      <span className="inline-flex items-center gap-1 text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Online
                      </span>
                    ) : (
                      <span className="text-amber-300">Offline</span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setEngineModalOpen(true)}
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 via-purple-500 to-fuchsia-500 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-purple-500/25 transition hover:brightness-110"
                    >
                      Configure Engine &amp; Tunnel
                    </button>

                    {canInstall && (
                      <button
                        type="button"
                        onClick={() => void promptInstall()}
                        className="inline-flex items-center gap-2 rounded-xl border border-cyan-400/35 bg-cyan-500/15 px-4 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25"
                      >
                        <Smartphone className="h-3.5 w-3.5" />
                        Install App
                      </button>
                    )}
                  </div>

                  {isInstalled && (
                    <p className="text-[11px] text-emerald-400">
                      ✓ Running as an installed SaveVid PWA app
                    </p>
                  )}
                  {isIos && (
                    <p className="text-[11px] text-indigo-200/75">
                      iOS tip: Tap the Safari <strong>Share</strong> icon and choose{' '}
                      <strong>Add to Home Screen</strong> to install SaveVid.
                    </p>
                  )}
                </section>

                <QualityPanel
                  options={options}
                  onChangeOptions={handleChangeOptions}
                />
              </div>
            )}

            {/* ABOUT VIEW */}
            {activeTab === 'about' && (
              <section className="savevid-glass space-y-4 rounded-2xl border border-indigo-400/20 p-5 sm:p-6">
                <div className="flex items-center gap-2.5">
                  <Globe className="h-5 w-5 text-cyan-400" />
                  <h2 className="font-display text-lg font-bold text-white">
                    About SaveVid
                  </h2>
                </div>
                <p className="max-w-2xl text-sm leading-relaxed text-indigo-100/80">
                  SaveVid is a fast, ad-free PWA video and audio downloader built for GitHub
                  Pages with a local or Cloudflare-tunneled companion engine powered by{' '}
                  <strong className="text-white">yt-dlp</strong>,{' '}
                  <strong className="text-white">OmniGet CLI</strong>, and{' '}
                  <strong className="text-white">FFmpeg</strong>.
                </p>
                <div className="grid gap-3 sm:grid-cols-3">
                  {[
                    {
                      title: '1,800+ Platforms',
                      desc: 'YouTube, Instagram, TikTok, X, Facebook, Vimeo, Bilibili & more.',
                    },
                    {
                      title: 'Installable PWA',
                      desc: 'Add to Android, iOS, or Desktop Home Screen and share links directly.',
                    },
                    {
                      title: 'Private & Anywhere',
                      desc: 'Runs locally on your machine or anywhere via Cloudflare Tunnel.',
                    },
                  ].map((card) => (
                    <div
                      key={card.title}
                      className="rounded-xl border border-indigo-400/15 bg-[#0b0e26]/75 p-4"
                    >
                      <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        {card.title}
                      </div>
                      <p className="text-xs text-indigo-200/70">{card.desc}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </main>

          {/* Footer (Preserving exact brand & developer info + mobile bottom-nav clearance) */}
          <footer className="border-t border-indigo-400/15 px-4 pt-4 pb-24 text-xs text-indigo-200/65 sm:px-7 lg:pb-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>SaveVid · Universal Video &amp; Audio Downloader</span>
              <span>
                Developed by{' '}
                <a
                  href="https://mdziaulhasan.com/"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-cyan-300 transition hover:text-cyan-200"
                >
                  MD. Ziaul Hasan
                  <ExternalLink className="h-3 w-3" />
                </a>
              </span>
            </div>
          </footer>
        </div>
      </div>

      {/* Fixed Native-Feel Mobile Bottom Navigation */}
      <MobileBottomNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        activeDownloadCount={activeDownloadCount}
      />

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
