import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  CheckCircle2,
  Cookie,
  Copy,
  QrCode,
  RefreshCw,
  Server,
  Share2,
  Terminal,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import type { CookiesStatus, EngineHealth } from '../types';
import { clearCookies, getCookiesStatus, saveCookiesContent } from '../lib/api';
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
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  const [cookiesStatus, setCookiesStatus] = useState<CookiesStatus | null>(null);
  const [cookiesText, setCookiesText] = useState('');
  const [cookiesBusy, setCookiesBusy] = useState(false);
  const [cookiesFeedback, setCookiesFeedback] = useState<string | null>(null);
  const [cookiesError, setCookiesError] = useState<string | null>(null);

  useEffect(() => {
    setDraftUrl(engineUrl);
  }, [engineUrl]);

  const remoteEndpoint =
    health?.tunnelUrl ||
    (!engineUrl.includes('127.0.0.1') && !engineUrl.includes('localhost')
      ? engineUrl
      : null);

  const shareableLink = remoteEndpoint
    ? buildShareableEngineUrl(remoteEndpoint)
    : null;

  useEffect(() => {
    if (!open || !shareableLink) {
      setQrDataUrl(null);
      return;
    }
    QRCode.toDataURL(shareableLink, {
      width: 180,
      margin: 1,
      color: { dark: '#070918', light: '#ffffff' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(null));
  }, [open, shareableLink]);

  useEffect(() => {
    if (!open || !health?.ok) return;
    getCookiesStatus(engineUrl)
      .then(setCookiesStatus)
      .catch(() => setCookiesStatus(null));
  }, [open, health?.ok, engineUrl]);

  if (!open) return null;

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

  const handleSaveCookies = async (rawContent: string) => {
    setCookiesBusy(true);
    setCookiesError(null);
    setCookiesFeedback(null);
    try {
      const next = await saveCookiesContent(engineUrl, rawContent);
      setCookiesStatus(next);
      setCookiesText('');
      setCookiesFeedback(
        `Saved cookies (${next.domains.length} domain${next.domains.length === 1 ? '' : 's'})`
      );
      onRetest();
    } catch (err) {
      setCookiesError(err instanceof Error ? err.message : 'Failed to save cookies.');
    } finally {
      setCookiesBusy(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    await handleSaveCookies(text);
    e.target.value = '';
  };

  const handleClearCookies = async () => {
    setCookiesBusy(true);
    setCookiesError(null);
    setCookiesFeedback(null);
    try {
      const next = await clearCookies(engineUrl);
      setCookiesStatus(next);
      setCookiesFeedback('Cleared saved cookies.');
      onRetest();
    } catch (err) {
      setCookiesError(err instanceof Error ? err.message : 'Failed to clear cookies.');
    } finally {
      setCookiesBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-4">
      <div className="savevid-glass max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-indigo-400/25 shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-indigo-400/15 bg-[#101432]/95 px-5 py-4 backdrop-blur-md">
          <div className="flex items-center gap-2.5">
            <Server className="h-5 w-5 text-cyan-400" />
            <h2 className="font-display text-base font-semibold text-white">
              SaveVid Engine &amp; Phone Connect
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
          <p className="text-xs leading-relaxed text-indigo-200/80">
            GitHub Pages serves static files only. To download from YouTube, Instagram,
            Facebook, or TikTok, SaveVid connects to your{' '}
            <strong className="text-white">Companion Engine</strong> on your PC (or via
            Cloudflare Tunnel for your phone).
          </p>

          {/* Engine URL Form */}
          <form onSubmit={handleSave} className="space-y-2">
            <label className="block text-xs font-medium text-indigo-100">
              Engine API Endpoint
            </label>
            <div className="flex gap-2">
              <input
                type="url"
                value={draftUrl}
                onChange={(e) => setDraftUrl(e.target.value)}
                placeholder={DEFAULT_ENGINE_URL}
                className="min-w-0 flex-1 rounded-xl border border-indigo-400/25 bg-[#0b0e26] px-3.5 py-2 font-mono-num text-xs text-white outline-none focus:border-cyan-400"
              />
              <button
                type="submit"
                className="rounded-xl bg-gradient-to-r from-indigo-500 to-purple-500 px-4 py-2 text-xs font-semibold text-white transition hover:brightness-110"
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
                className="text-[11px] text-indigo-300/70 hover:text-cyan-300"
              >
                Reset to local ({DEFAULT_ENGINE_URL})
              </button>
              <button
                type="button"
                onClick={onRetest}
                disabled={checking}
                className="inline-flex items-center gap-1.5 text-[11px] font-medium text-cyan-300 hover:text-cyan-200"
              >
                <RefreshCw className={`h-3 w-3 ${checking ? 'animate-spin' : ''}`} />
                Test Connection
              </button>
            </div>
          </form>

          {/* Status & Tools */}
          <div className="rounded-xl border border-indigo-400/20 bg-[#0b0e26]/75 p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-medium text-indigo-100">Engine Status</span>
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
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { name: 'yt-dlp', tool: health.tools.ytdlp },
                    { name: 'omniget-cli', tool: health.tools.omnigetCli },
                    { name: 'ffmpeg', tool: health.tools.ffmpeg },
                  ].map(({ name, tool }) => (
                    <div
                      key={name}
                      className="rounded-lg border border-indigo-400/15 bg-[#101432] p-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono-num font-medium text-white">{name}</span>
                        <span
                          className={`h-2 w-2 rounded-full ${
                            tool.available ? 'bg-emerald-400' : 'bg-zinc-600'
                          }`}
                        />
                      </div>
                      <p className="mt-1 truncate font-mono-num text-[10px] text-indigo-300/65">
                        {tool.available ? tool.version || 'ready' : 'not found'}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Phone QR Code & Share Link */}
                {shareableLink && (
                  <div className="rounded-xl border border-cyan-400/30 bg-cyan-500/10 p-3.5">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-200">
                        <QrCode className="h-4 w-4" />
                        Connect Phone (Scan or Open Link)
                      </span>
                      <button
                        type="button"
                        onClick={copyShareLink}
                        className="inline-flex items-center gap-1 rounded-lg bg-cyan-400 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-cyan-300"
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

                    <div className="flex flex-col items-center gap-3 sm:flex-row">
                      {qrDataUrl && (
                        <img
                          src={qrDataUrl}
                          alt="Scan to open SaveVid on phone"
                          className="h-28 w-28 shrink-0 rounded-xl bg-white p-1.5 shadow-md"
                        />
                      )}
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <p className="text-[11px] leading-relaxed text-indigo-100/85">
                          Point your phone camera at this QR code to open SaveVid already
                          linked to your PC tunnel!
                        </p>
                        <p className="flex items-center gap-1 truncate font-mono-num text-[10px] text-cyan-200/80">
                          <Share2 className="h-3 w-3 shrink-0" />
                          {shareableLink}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2.5 text-xs text-indigo-200/80">
                <p>Start the engine + Cloudflare Tunnel on your PC to use SaveVid anywhere:</p>
                <div className="flex items-center justify-between rounded-lg border border-indigo-400/20 bg-[#101432] px-3 py-2 font-mono-num text-white">
                  <span className="inline-flex items-center gap-2">
                    <Terminal className="h-3.5 w-3.5 text-cyan-400" />
                    npm run tunnel
                  </span>
                  <button
                    type="button"
                    onClick={copyCommand}
                    className="inline-flex items-center gap-1 rounded-md bg-indigo-500/25 px-2 py-1 text-[11px] text-indigo-100 hover:bg-indigo-500/40"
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
                <p className="text-[11px] text-indigo-300/70">
                  On your phone, open the <code className="text-cyan-300">?engine=https://...trycloudflare.com</code>{' '}
                  link or scan the QR code shown on your PC — opening the plain URL on a phone
                  won&apos;t reach <code className="text-indigo-200">127.0.0.1</code>.
                </p>
              </div>
            )}
          </div>

          {/* Site Cookies Manager (Instagram / Facebook / X) */}
          {health?.ok && (
            <div className="space-y-3 rounded-xl border border-indigo-400/20 bg-[#0b0e26]/75 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Cookie className="h-4 w-4 text-amber-400" />
                  <span className="text-xs font-semibold text-white">
                    Site Cookies (Instagram &amp; Facebook)
                  </span>
                </div>
                {cookiesStatus?.configured && (
                  <button
                    type="button"
                    disabled={cookiesBusy}
                    onClick={handleClearCookies}
                    className="inline-flex items-center gap-1 text-[11px] text-rose-300 hover:text-rose-200"
                  >
                    <Trash2 className="h-3 w-3" />
                    Clear
                  </button>
                )}
              </div>

              <p className="text-[11px] leading-relaxed text-indigo-200/75">
                Instagram &amp; login-gated Facebook videos often block anonymous requests. Export
                a Netscape <code className="text-cyan-300">cookies.txt</code> file (e.g. using
                the <em>Get cookies.txt LOCALLY</em> browser extension while logged in) and upload
                or paste it below.
              </p>

              {cookiesStatus?.configured && (
                <div className="rounded-lg border border-emerald-400/25 bg-emerald-500/10 px-3 py-2 text-[11px] text-emerald-200">
                  ✓ Cookies active ({cookiesStatus.domains.join(', ') || `${cookiesStatus.sizeBytes} bytes`})
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-indigo-400/25 bg-indigo-950/80 px-3 py-1.5 text-xs font-medium text-cyan-200 transition hover:bg-indigo-900">
                  <Upload className="h-3.5 w-3.5" />
                  Upload cookies.txt
                  <input
                    type="file"
                    accept=".txt"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="space-y-2">
                <textarea
                  value={cookiesText}
                  onChange={(e) => setCookiesText(e.target.value)}
                  rows={3}
                  placeholder="# Netscape HTTP Cookie File..."
                  className="w-full rounded-xl border border-indigo-400/20 bg-[#101432] p-2.5 font-mono-num text-[11px] text-white placeholder-indigo-300/40 outline-none focus:border-cyan-400"
                />
                {cookiesText.trim() && (
                  <button
                    type="button"
                    disabled={cookiesBusy}
                    onClick={() => void handleSaveCookies(cookiesText)}
                    className="rounded-xl bg-gradient-to-r from-indigo-500 to-purple-500 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
                  >
                    {cookiesBusy ? 'Saving...' : 'Save Pasted Cookies'}
                  </button>
                )}
              </div>

              {cookiesFeedback && (
                <p className="text-[11px] text-emerald-400">{cookiesFeedback}</p>
              )}
              {cookiesError && (
                <p className="text-[11px] text-rose-400">{cookiesError}</p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
