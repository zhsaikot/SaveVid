import { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  RefreshCw,
  Server,
  Share2,
  Terminal,
  X,
  XCircle,
} from 'lucide-react';
import type { EngineHealth } from '../types';
import { buildShareableEngineUrl, DEFAULT_ENGINE_URL } from '../lib/storage';

interface EngineModalProps {
  open: boolean;
  onClose: () => void;
  engineUrl: string;
  health: EngineHealth | null;
  checking: boolean;
  onSaveEngineUrl: (url: string) => void;
  onRetest: () => void;
}

export function EngineModal({
  open,
  onClose,
  engineUrl,
  health,
  checking,
  onSaveEngineUrl,
  onRetest,
}: EngineModalProps) {
  const [draftUrl, setDraftUrl] = useState(engineUrl);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  useEffect(() => {
    setDraftUrl(engineUrl);
  }, [engineUrl]);

  if (!open) return null;

  const remoteEndpoint =
    health?.tunnelUrl ||
    (!engineUrl.includes('127.0.0.1') && !engineUrl.includes('localhost') ? engineUrl : null);

  const shareableLink = remoteEndpoint ? buildShareableEngineUrl(remoteEndpoint) : null;

  const copyCommand = async () => {
    await navigator.clipboard.writeText('npm run tunnel');
    setCopiedCmd(true);
    setTimeout(() => setCopiedCmd(false), 2000);
  };

  const copyShareLink = async () => {
    if (!shareableLink) return;
    await navigator.clipboard.writeText(shareableLink);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2000);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveEngineUrl(draftUrl);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-4">
      <div className="savevid-glass max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-indigo-400/25 shadow-2xl">
        <div className="flex items-center justify-between border-b border-indigo-400/15 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Server className="h-5 w-5 text-cyan-400" />
            <h2 className="font-display text-base font-semibold text-white">
              SaveVid Engine Connection
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-indigo-300/70 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 p-5">
          <p className="text-xs leading-relaxed text-zinc-400">
            GitHub Pages serves static files only. To extract and merge streams from YouTube,
            Instagram, TikTok, or X, SaveVid connects to your local{' '}
            <strong className="text-zinc-200">SaveVid Companion Engine</strong> (or any
            self-hosted Docker/tunnel URL).
          </p>

          {/* Engine URL Form */}
          <form onSubmit={handleSave} className="space-y-2">
            <label className="block text-xs font-medium text-zinc-300">
              Engine API Endpoint
            </label>
            <div className="flex gap-2">
              <input
                type="url"
                value={draftUrl}
                onChange={(e) => setDraftUrl(e.target.value)}
                placeholder={DEFAULT_ENGINE_URL}
                className="flex-1 rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2 font-mono-num text-xs text-zinc-100 outline-none focus:border-orange-500"
              />
              <button
                type="submit"
                className="rounded-xl bg-orange-500 px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-orange-400"
              >
                Save
              </button>
            </div>
            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => {
                  setDraftUrl(DEFAULT_ENGINE_URL);
                  onSaveEngineUrl(DEFAULT_ENGINE_URL);
                }}
                className="text-[11px] text-zinc-500 hover:text-orange-400"
              >
                Reset to local ({DEFAULT_ENGINE_URL})
              </button>
              <button
                type="button"
                onClick={onRetest}
                disabled={checking}
                className="inline-flex items-center gap-1.5 text-[11px] font-medium text-orange-400 hover:text-orange-300"
              >
                <RefreshCw className={`h-3 w-3 ${checking ? 'animate-spin' : ''}`} />
                Test Connection
              </button>
            </div>
          </form>

          {/* Status & Tools */}
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-medium text-zinc-300">Engine Status</span>
              {health?.ok ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" />
                  Connected (v{health.version})
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400">
                  <XCircle className="h-4 w-4" />
                  Offline / Unreachable
                </span>
              )}
            </div>

            {health?.ok ? (
              <div className="space-y-2 text-xs">
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { name: 'yt-dlp', tool: health.tools.ytdlp },
                    { name: 'omniget-cli', tool: health.tools.omnigetCli },
                    { name: 'ffmpeg', tool: health.tools.ffmpeg },
                  ].map(({ name, tool }) => (
                    <div
                      key={name}
                      className="rounded-lg border border-zinc-800 bg-zinc-950 p-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono-num font-medium text-zinc-200">{name}</span>
                        <span
                          className={`h-2 w-2 rounded-full ${
                            tool.available ? 'bg-emerald-400' : 'bg-zinc-600'
                          }`}
                        />
                      </div>
                      <p className="mt-1 truncate font-mono-num text-[10px] text-zinc-500">
                        {tool.available ? tool.version || 'ready' : 'not found'}
                      </p>
                    </div>
                  ))}
                </div>
                <p className="truncate pt-1 font-mono-num text-[11px] text-zinc-500">
                  Cache dir: {health.downloadsDir}
                </p>

                {shareableLink && (
                  <div className="mt-3 rounded-xl border border-orange-500/30 bg-orange-500/10 p-3">
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-orange-300">
                        <Share2 className="h-3.5 w-3.5" />
                        Use Anywhere Link (Phone / Other PC)
                      </span>
                      <button
                        type="button"
                        onClick={copyShareLink}
                        className="inline-flex items-center gap-1 rounded-md bg-orange-500 px-2 py-0.5 text-[11px] font-semibold text-zinc-950 hover:bg-orange-400"
                      >
                        {copiedShare ? (
                          <>
                            <Check className="h-3 w-3" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            Copy Link
                          </>
                        )}
                      </button>
                    </div>
                    <p className="truncate font-mono-num text-[11px] text-zinc-300">
                      {shareableLink}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2.5 text-xs text-zinc-400">
                <p>Start the engine + Cloudflare Tunnel on your PC to use SaveVid anywhere:</p>
                <div className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 font-mono-num text-zinc-200">
                  <span className="inline-flex items-center gap-2">
                    <Terminal className="h-3.5 w-3.5 text-orange-400" />
                    npm run tunnel
                  </span>
                  <button
                    type="button"
                    onClick={copyCommand}
                    className="inline-flex items-center gap-1 rounded-md bg-zinc-800 px-2 py-1 text-[11px] text-zinc-300 hover:bg-zinc-700"
                  >
                    {copiedCmd ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
                <p className="text-[11px] text-zinc-500">
                  Or double-click <code className="text-zinc-300">server/start-anywhere.cmd</code> on
                  Windows. Using HTTPS on Brave/Chrome? Either paste the{' '}
                  <code className="text-zinc-300">https://...trycloudflare.com</code> URL above or
                  allow local network access for this site.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
