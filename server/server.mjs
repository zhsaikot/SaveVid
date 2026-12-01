import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || '0.0.0.0';
const MAX_CONCURRENT = Number(process.env.MAX_CONCURRENT || 3);

const DOWNLOADS_DIR =
  process.env.OMNIGET_WEB_DIR ||
  path.join(os.homedir(), 'Downloads', 'OmniGet', 'web');

const COOKIES_FILE =
  process.env.OMNIGET_COOKIES_FILE ||
  path.join(path.dirname(DOWNLOADS_DIR), 'cookies.txt');

fs.mkdirSync(DOWNLOADS_DIR, { recursive: true });

function getActiveCookiesFile() {
  try {
    if (fs.existsSync(COOKIES_FILE) && fs.statSync(COOKIES_FILE).size > 0) {
      return COOKIES_FILE;
    }
  } catch {
    // ignore
  }
  return null;
}

function summarizeCookies() {
  const file = getActiveCookiesFile();
  if (!file) {
    return { configured: false, sizeBytes: 0, domains: [], updatedAt: null };
  }
  const st = fs.statSync(file);
  const raw = fs.readFileSync(file, 'utf8');
  const domains = new Set();
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const parts = trimmed.split('\t');
    if (parts.length >= 7 && parts[0]) {
      domains.add(parts[0].replace(/^\./, ''));
    }
  }
  return {
    configured: true,
    sizeBytes: st.size,
    domains: Array.from(domains).slice(0, 25),
    updatedAt: st.mtimeMs,
  };
}

// ---------------------------------------------------------------------------
// Tool discovery (yt-dlp, omniget-cli, ffmpeg)
// ---------------------------------------------------------------------------
function candidateDirs() {
  const dirs = [];
  if (process.platform === 'win32') {
    const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
    dirs.push(path.join(appData, 'wtf.tonho.omniget', 'bin'));
    dirs.push(path.join(os.homedir(), 'bin'));
    dirs.push(path.join(os.homedir(), '.gemini', 'antigravity', 'scratch', 'bin'));
  } else if (process.platform === 'darwin') {
    dirs.push(path.join(os.homedir(), 'Library', 'Application Support', 'wtf.tonho.omniget', 'bin'));
    dirs.push('/opt/homebrew/bin', '/usr/local/bin');
  } else {
    const xdg = process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local', 'share');
    dirs.push(path.join(xdg, 'wtf.tonho.omniget', 'bin'));
    dirs.push('/usr/local/bin', '/usr/bin');
  }
  const pathEnv = process.env.PATH || '';
  for (const p of pathEnv.split(path.delimiter)) {
    if (p) dirs.push(p);
  }
  return dirs;
}

function findBinary(name, envOverride) {
  if (envOverride && fs.existsSync(envOverride)) {
    return envOverride;
  }
  const exts = process.platform === 'win32' ? ['.exe', '.cmd', '.bat', ''] : [''];
  for (const dir of candidateDirs()) {
    for (const ext of exts) {
      const candidate = path.join(dir, `${name}${ext}`);
      try {
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return candidate;
        }
      } catch {
        // ignore inaccessible dirs
      }
    }
  }
  return null;
}

function resolveTools() {
  const ytdlp = findBinary('yt-dlp', process.env.YTDLP_PATH);
  const omnigetCli = findBinary('omniget-cli', process.env.OMNIGET_CLI_PATH) || findBinary('omniget', process.env.OMNIGET_CLI_PATH);
  const ffmpeg = findBinary('ffmpeg', process.env.FFMPEG_PATH);
  return { ytdlp, omnigetCli, ffmpeg };
}

async function getToolVersion(binPath, args = ['--version']) {
  if (!binPath) return null;
  try {
    const useShell = process.platform === 'win32' && /\.(cmd|bat)$/i.test(binPath);
    const { stdout } = await execFileAsync(binPath, args, {
      timeout: 5000,
      shell: useShell,
      windowsHide: true,
    });
    return stdout.trim().split(/\r?\n/)[0] || 'installed';
  } catch {
    return null;
  }
}

function spawnBin(binPath, args, options = {}) {
  const useShell = process.platform === 'win32' && /\.(cmd|bat)$/i.test(binPath);
  return spawn(binPath, args, {
    ...options,
    shell: useShell,
    windowsHide: true,
  });
}

// ---------------------------------------------------------------------------
// Job Store & SSE Broadcasting
// ---------------------------------------------------------------------------
/** @type {Map<string, any>} */
const jobs = new Map();
/** @type {Map<string, Set<http.ServerResponse>>} */
const sseClients = new Map();
const pendingQueue = [];
let activeCount = 0;

function serializeJob(job) {
  return {
    id: job.id,
    url: job.url,
    title: job.title,
    thumbnail: job.thumbnail,
    platform: job.platform,
    uploader: job.uploader,
    duration: job.duration,
    quality: job.quality,
    format: job.format,
    audioOnly: job.audioOnly,
    subtitles: job.subtitles,
    engine: job.engine,
    status: job.status, // queued | extracting | downloading | merging | completed | error | cancelled
    progress: job.progress,
    downloadedBytes: job.downloadedBytes,
    totalBytes: job.totalBytes,
    speed: job.speed,
    eta: job.eta,
    fileName: job.fileName,
    fileSize: job.fileSize,
    error: job.error,
    createdAt: job.createdAt,
    completedAt: job.completedAt,
  };
}

function broadcastJob(job) {
  const clients = sseClients.get(job.id);
  if (!clients || clients.size === 0) return;
  const payload = `data: ${JSON.stringify(serializeJob(job))}\n\n`;
  for (const res of clients) {
    try {
      res.write(payload);
    } catch {
      clients.delete(res);
    }
  }
}

function parseBytesString(str) {
  if (!str) return null;
  const m = str.trim().match(/^([\d.]+)\s*(B|KiB|MiB|GiB|KB|MB|GB)$/i);
  if (!m) return null;
  const val = parseFloat(m[1]);
  const unit = m[2].toUpperCase();
  const mult = {
    B: 1,
    KB: 1000,
    MB: 1000 ** 2,
    GB: 1000 ** 3,
    KIB: 1024,
    MIB: 1024 ** 2,
    GIB: 1024 ** 3,
  }[unit] || 1;
  return Math.round(val * mult);
}

// ---------------------------------------------------------------------------
// Media Info Extraction
// ---------------------------------------------------------------------------
function validateHttpUrl(raw) {
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error('Invalid URL format.');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http:// and https:// URLs are supported.');
  }
  return parsed.toString();
}

function summarizeYtdlpInfo(data, originalUrl) {
  const formats = Array.isArray(data.formats) ? data.formats : [];
  const heights = new Set();
  const audioFormats = [];
  const videoFormats = [];

  for (const f of formats) {
    const hasVideo = f.vcodec && f.vcodec !== 'none';
    const hasAudio = f.acodec && f.acodec !== 'none';
    if (hasVideo && typeof f.height === 'number' && f.height > 0) {
      heights.add(f.height);
      videoFormats.push({
        formatId: f.format_id,
        ext: f.ext,
        height: f.height,
        width: f.width || null,
        fps: f.fps || null,
        vcodec: f.vcodec,
        acodec: f.acodec,
        filesize: f.filesize || f.filesize_approx || null,
        hasAudio,
      });
    } else if (!hasVideo && hasAudio) {
      audioFormats.push({
        formatId: f.format_id,
        ext: f.ext,
        abr: f.abr || null,
        acodec: f.acodec,
        filesize: f.filesize || f.filesize_approx || null,
      });
    }
  }

  const standardPresets = [2160, 1440, 1080, 720, 480, 360, 240];
  const sortedHeights = Array.from(heights).sort((a, b) => b - a);
  const qualities = standardPresets.filter((h) => sortedHeights.some((avail) => avail >= h - 40 && avail <= h + 40));
  for (const h of sortedHeights) {
    if (!qualities.some((q) => Math.abs(q - h) <= 40) && h >= 144) {
      qualities.push(h);
    }
  }
  qualities.sort((a, b) => b - a);

  const subtitles = data.subtitles ? Object.keys(data.subtitles) : [];
  const autoSubs = data.automatic_captions ? Object.keys(data.automatic_captions).slice(0, 15) : [];

  return {
    title: data.title || 'Untitled Video',
    uploader: data.uploader || data.channel || data.extractor_key || '',
    platform: (data.extractor_key || data.extractor || 'web').toLowerCase(),
    duration: typeof data.duration === 'number' ? data.duration : null,
    thumbnail: data.thumbnail || (Array.isArray(data.thumbnails) && data.thumbnails.at(-1)?.url) || null,
    url: data.webpage_url || originalUrl,
    qualities: qualities.length > 0 ? qualities : [1080, 720, 480, 360],
    subtitles: Array.from(new Set([...subtitles, ...autoSubs])).slice(0, 20),
    formatCount: formats.length,
    isPlaylist: data._type === 'playlist',
    engineUsed: 'yt-dlp',
  };
}

async function resolveShareUrl(rawUrl) {
  const url = validateHttpUrl(rawUrl);
  try {
    const u = new URL(url);
    const host = u.hostname.toLowerCase();
    const isShareLink =
      ((host.includes('facebook.com') || host.includes('fb.watch')) &&
        (u.pathname.includes('/share/') || host.includes('fb.watch'))) ||
      (host.includes('instagram.com') &&
        (u.pathname.includes('/share/') || host.startsWith('l.')));
    if (!isShareLink) return url;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const res = await fetch(url, {
        method: 'GET',
        redirect: 'follow',
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        },
      });
      if (res.url && /^https?:\/\//i.test(res.url) && !res.url.includes('/login')) {
        return res.url;
      }
    } finally {
      clearTimeout(timer);
    }
  } catch {
    // keep original URL on error
  }
  return url;
}

function prefersOmnigetCli(rawUrl) {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase().replace(/^www\./, '');
    return ['instagram.com', 'threads.net', 'threads.com', 'x.com', 'twitter.com', 'bilibili.com', 'b23.tv'].some(
      (d) => host === d || host.endsWith(`.${d}`)
    );
  } catch {
    return false;
  }
}

function formatFriendlyError(rawMsg) {
  const msg = String(rawMsg || '');
  if (
    /login page|rate-limit|rate limit|login_required|require_login|Sign in to confirm|cookies-from-browser|HTTP Error 401|HTTP Error 403/i.test(
      msg
    )
  ) {
    const hasCookies = Boolean(getActiveCookiesFile());
    return hasCookies
      ? `Authentication or rate-limit error even with cookies.txt (${msg.slice(0, 140)}). Refresh your cookies.txt in Settings → Site Cookies.`
      : 'This Instagram/Facebook video requires login cookies (or anonymous access is rate-limited). Open Settings → Site Cookies in SaveVid and paste/upload your cookies.txt to download it.';
  }
  return msg;
}

async function fetchMediaInfo(rawUrl, preferredEngine = 'auto') {
  const url = await resolveShareUrl(rawUrl);
  const tools = resolveTools();
  const cookieFile = getActiveCookiesFile();

  const tryYtdlp = async () => {
    if (!tools.ytdlp) throw new Error('yt-dlp not found');
    const useShell = process.platform === 'win32' && /\.(cmd|bat)$/i.test(tools.ytdlp);
    const args = ['-J', '--no-playlist', '--no-warnings', '--no-check-formats'];
    if (cookieFile) {
      args.push('--cookies', cookieFile);
    }
    args.push(url);
    const { stdout } = await execFileAsync(tools.ytdlp, args, {
      timeout: 45000,
      maxBuffer: 25 * 1024 * 1024,
      shell: useShell,
      windowsHide: true,
    });
    const parsed = JSON.parse(stdout);
    return summarizeYtdlpInfo(parsed, url);
  };

  const tryOmniget = async () => {
    if (!tools.omnigetCli) throw new Error('omniget-cli not found');
    const useShell = process.platform === 'win32' && /\.(cmd|bat)$/i.test(tools.omnigetCli);
    const { stdout } = await execFileAsync(tools.omnigetCli, ['--json', 'info', url], {
      timeout: 45000,
      maxBuffer: 10 * 1024 * 1024,
      shell: useShell,
      windowsHide: true,
    });
    const parsed = JSON.parse(stdout.trim().split(/\r?\n/).pop() || '{}');
    return {
      title: parsed.title || 'Untitled Video',
      uploader: parsed.uploader || '',
      platform: (parsed.platform || 'web').toLowerCase(),
      duration: typeof parsed.duration === 'number' && parsed.duration > 0 ? parsed.duration : null,
      thumbnail: parsed.thumbnail_url || null,
      url: parsed.url || url,
      qualities: [2160, 1440, 1080, 720, 480, 360],
      subtitles: [],
      formatCount: parsed.format_count || 1,
      isPlaylist: false,
      engineUsed: 'omniget-cli',
    };
  };

  const shouldPreferOmniget =
    preferredEngine === 'omniget' ||
    (preferredEngine === 'auto' && !cookieFile && prefersOmnigetCli(url));

  if (shouldPreferOmniget && tools.omnigetCli) {
    try {
      return await tryOmniget();
    } catch (err) {
      if (tools.ytdlp) {
        try {
          return await tryYtdlp();
        } catch (ytErr) {
          throw new Error(formatFriendlyError(ytErr.message));
        }
      }
      throw new Error(formatFriendlyError(err.message));
    }
  }

  try {
    return await tryYtdlp();
  } catch (ytErr) {
    if (tools.omnigetCli) {
      try {
        return await tryOmniget();
      } catch {
        throw new Error(formatFriendlyError(ytErr.message));
      }
    }
    throw new Error(formatFriendlyError(ytErr.message));
  }
}

// ---------------------------------------------------------------------------
// Download Execution Queue
// ---------------------------------------------------------------------------
function processQueue() {
  while (activeCount < MAX_CONCURRENT && pendingQueue.length > 0) {
    const jobId = pendingQueue.shift();
    const job = jobs.get(jobId);
    if (!job || job.status === 'cancelled') continue;
    runJob(job);
  }
}

function findResultFile(jobDir) {
  if (!fs.existsSync(jobDir)) return null;
  const entries = fs.readdirSync(jobDir).map((name) => {
    const full = path.join(jobDir, name);
    const st = fs.statSync(full);
    return { name, full, size: st.size, isFile: st.isFile() };
  });
  const mediaExts = ['.mp4', '.mkv', '.webm', '.mov', '.m4a', '.mp3', '.opus', '.flac', '.wav', '.avi'];
  const valid = entries
    .filter((e) => e.isFile && !e.name.endsWith('.part') && !e.name.endsWith('.ytdl') && !e.name.endsWith('.temp'))
    .sort((a, b) => {
      const aMedia = mediaExts.includes(path.extname(a.name).toLowerCase()) ? 1 : 0;
      const bMedia = mediaExts.includes(path.extname(b.name).toLowerCase()) ? 1 : 0;
      if (aMedia !== bMedia) return bMedia - aMedia;
      return b.size - a.size;
    });
  return valid[0] || null;
}

async function runJob(job) {
  activeCount++;
  const tools = resolveTools();
  const jobDir = path.join(DOWNLOADS_DIR, job.id);
  fs.mkdirSync(jobDir, { recursive: true });
  job.jobDir = jobDir;

  job.url = await resolveShareUrl(job.url);

  const cookieFile = getActiveCookiesFile();
  const useOmnigetFirst =
    (job.engine === 'omniget' && tools.omnigetCli) ||
    (!tools.ytdlp && tools.omnigetCli) ||
    (job.engine === 'auto' && !cookieFile && prefersOmnigetCli(job.url) && tools.omnigetCli);

  job.status = 'extracting';
  broadcastJob(job);

  try {
    if (useOmnigetFirst && tools.omnigetCli) {
      try {
        await runWithOmnigetCli(job, tools.omnigetCli, jobDir);
      } catch (omniErr) {
        if (job.status !== 'cancelled' && job.engine === 'auto' && tools.ytdlp) {
          for (const f of fs.readdirSync(jobDir)) {
            fs.rmSync(path.join(jobDir, f), { recursive: true, force: true });
          }
          job.progress = 0;
          job.speed = null;
          job.eta = null;
          await runWithYtdlp(job, tools.ytdlp, tools.ffmpeg, jobDir);
        } else {
          throw omniErr;
        }
      }
    } else if (tools.ytdlp) {
      try {
        await runWithYtdlp(job, tools.ytdlp, tools.ffmpeg, jobDir);
      } catch (err) {
        if (job.status !== 'cancelled' && job.engine === 'auto' && tools.omnigetCli) {
          // Clean partial files and fallback to omniget-cli
          for (const f of fs.readdirSync(jobDir)) {
            fs.rmSync(path.join(jobDir, f), { recursive: true, force: true });
          }
          job.progress = 0;
          job.speed = null;
          job.eta = null;
          await runWithOmnigetCli(job, tools.omnigetCli, jobDir);
        } else {
          throw err;
        }
      }
    } else {
      throw new Error('Neither yt-dlp nor omniget-cli is installed on the server.');
    }

    if (job.status === 'cancelled') return;

    const result = findResultFile(jobDir);
    if (!result) {
      throw new Error('Download finished but output media file was not found.');
    }

    job.filePath = result.full;
    job.fileName = result.name;
    job.fileSize = result.size;
    job.progress = 100;
    job.speed = null;
    job.eta = '00:00';
    job.status = 'completed';
    job.completedAt = Date.now();
    broadcastJob(job);
  } catch (err) {
    if (job.status !== 'cancelled') {
      job.status = 'error';
      job.error = formatFriendlyError(err instanceof Error ? err.message : String(err));
      broadcastJob(job);
    }
  } finally {
    job.process = null;
    activeCount--;
    processQueue();
  }
}

function runWithYtdlp(job, ytdlpBin, ffmpegBin, jobDir) {
  return new Promise((resolve, reject) => {
    const args = [
      '--no-playlist',
      '--newline',
      '--progress',
      '--no-warnings',
      '--restrict-filenames',
      '-o',
      path.join(jobDir, '%(title).120B [%(id)s].%(ext)s'),
    ];

    const cookieFile = getActiveCookiesFile();
    if (cookieFile) {
      args.push('--cookies', cookieFile);
    }

    if (ffmpegBin) {
      args.push('--ffmpeg-location', path.dirname(ffmpegBin));
    }

    if (job.audioOnly) {
      const audioFmt = job.format === 'mp3' ? 'mp3' : 'm4a';
      args.push('-f', 'bestaudio/best', '-x', '--audio-format', audioFmt);
    } else {
      const q = job.quality && job.quality !== 'best' ? Number(job.quality) : null;
      if (q && Number.isFinite(q)) {
        args.push('-f', `bv*[height<=${q}]+ba/b[height<=${q}]/bv*+ba/b`);
      } else {
        args.push('-f', 'bv*+ba/b');
      }
      const container = ['mp4', 'mkv', 'webm'].includes(job.format) ? job.format : 'mp4';
      args.push('--merge-output-format', container);
    }

    if (job.subtitles) {
      args.push('--write-subs', '--write-auto-subs', '--sub-langs', job.subtitleLangs || 'en.*', '--embed-subs');
    }

    args.push(job.url);

    const proc = spawnBin(ytdlpBin, args);
    job.process = proc;
    job.engineUsed = 'yt-dlp';

    let stderrBuf = '';
    let lastBroadcast = 0;

    const handleLine = (line) => {
      const trimmed = line.trim();
      if (!trimmed) return;

      if (trimmed.startsWith('[Merger]') || trimmed.startsWith('[ExtractAudio]') || trimmed.startsWith('[EmbedSubtitle]')) {
        job.status = 'merging';
        job.progress = 99;
        broadcastJob(job);
        return;
      }

      // Example: [download]  42.5% of   54.12MiB at    3.21MiB/s ETA 00:09
      const progMatch = trimmed.match(
        /\[download\]\s+([\d.]+)%\s+of\s+~?\s*([\d.]+\s*\w+)(?:\s+at\s+([\d.]+\s*\w+\/s))?(?:\s+ETA\s+(\S+))?/i
      );
      if (progMatch) {
        job.status = 'downloading';
        const pct = Math.min(99.5, parseFloat(progMatch[1]));
        const total = parseBytesString(progMatch[2]);
        job.progress = pct;
        if (total) {
          job.totalBytes = total;
          job.downloadedBytes = Math.round((pct / 100) * total);
        }
        if (progMatch[3]) job.speed = progMatch[3];
        if (progMatch[4]) job.eta = progMatch[4];

        const now = Date.now();
        if (now - lastBroadcast > 250) {
          lastBroadcast = now;
          broadcastJob(job);
        }
      }
    };

    let outRemainder = '';
    proc.stdout.on('data', (chunk) => {
      outRemainder += chunk.toString('utf8');
      const lines = outRemainder.split(/\r?\n|\r/);
      outRemainder = lines.pop() || '';
      for (const l of lines) handleLine(l);
    });

    proc.stderr.on('data', (chunk) => {
      stderrBuf += chunk.toString('utf8');
    });

    proc.on('error', (err) => reject(err));
    proc.on('close', (code) => {
      if (outRemainder) handleLine(outRemainder);
      if (job.status === 'cancelled') return resolve();
      if (code === 0) return resolve();
      const cleanErr = stderrBuf
        .split(/\r?\n/)
        .filter((l) => l.includes('ERROR:'))
        .join(' ')
        .trim();
      reject(new Error(cleanErr || stderrBuf.trim() || `yt-dlp exited with code ${code}`));
    });
  });
}

function runWithOmnigetCli(job, cliBin, jobDir) {
  return new Promise((resolve, reject) => {
    const args = ['--json', 'download', job.url, '-o', jobDir];
    if (job.audioOnly) {
      args.push('--audio-only');
    } else if (job.quality && job.quality !== 'best') {
      args.push('-q', String(job.quality));
    }
    if (!job.audioOnly && ['mp4', 'mkv', 'webm'].includes(job.format)) {
      args.push('--format', job.format);
    }

    const proc = spawnBin(cliBin, args);
    job.process = proc;
    job.engineUsed = 'omniget-cli';

    let remainder = '';
    let errBuf = '';
    let lastBroadcast = 0;

    const handleJsonLine = (line) => {
      const t = line.trim();
      if (!t.startsWith('{')) return;
      try {
        const msg = JSON.parse(t);
        if (msg.type === 'progress') {
          job.status = 'downloading';
          if (typeof msg.percent === 'number') job.progress = Math.min(99.5, msg.percent);
          if (typeof msg.downloaded_bytes === 'number') job.downloadedBytes = msg.downloaded_bytes;
          if (typeof msg.total_bytes === 'number') job.totalBytes = msg.total_bytes;
          if (typeof msg.speed_bps === 'number' && msg.speed_bps > 0) {
            const mbps = msg.speed_bps / (1024 * 1024);
            job.speed = mbps >= 1 ? `${mbps.toFixed(2)}MiB/s` : `${(msg.speed_bps / 1024).toFixed(1)}KiB/s`;
          }
          if (typeof msg.eta_seconds === 'number') {
            const s = Math.max(0, Math.round(msg.eta_seconds));
            const m = Math.floor(s / 60);
            const sec = s % 60;
            job.eta = `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
          }
          const now = Date.now();
          if (now - lastBroadcast > 250) {
            lastBroadcast = now;
            broadcastJob(job);
          }
        } else if (msg.type === 'complete' && msg.success === false && msg.error) {
          errBuf = msg.error;
        }
      } catch {
        // ignore non-json line
      }
    };

    proc.stdout.on('data', (chunk) => {
      remainder += chunk.toString('utf8');
      const lines = remainder.split(/\r?\n/);
      remainder = lines.pop() || '';
      for (const l of lines) handleJsonLine(l);
    });

    proc.stderr.on('data', (chunk) => {
      errBuf += chunk.toString('utf8');
    });

    proc.on('error', (err) => reject(err));
    proc.on('close', (code) => {
      if (remainder) handleJsonLine(remainder);
      if (job.status === 'cancelled') return resolve();
      if (code === 0) return resolve();
      reject(new Error(errBuf.trim() || `omniget-cli exited with code ${code}`));
    });
  });
}

// ---------------------------------------------------------------------------
// HTTP Helpers & Server
// ---------------------------------------------------------------------------
function setCorsHeaders(req, res) {
  const origin = req.headers.origin || '*';
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Range');
  res.setHeader('Access-Control-Allow-Private-Network', 'true');
  res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition, Content-Length, Content-Range');
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 1024 * 1024) {
        reject(new Error('Request body too large'));
        req.destroy();
        return;
      }
      raw += chunk.toString('utf8');
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function getMimeType(filename) {
  const ext = path.extname(filename).toLowerCase();
  const map = {
    '.mp4': 'video/mp4',
    '.webm': 'video/webm',
    '.mkv': 'video/x-matroska',
    '.mov': 'video/quicktime',
    '.avi': 'video/x-msvideo',
    '.m4a': 'audio/mp4',
    '.mp3': 'audio/mpeg',
    '.opus': 'audio/opus',
    '.ogg': 'audio/ogg',
    '.flac': 'audio/flac',
    '.wav': 'audio/wav',
  };
  return map[ext] || 'application/octet-stream';
}

let activeTunnelUrl = process.env.PUBLIC_TUNNEL_URL || null;

const server = http.createServer(async (req, res) => {
  setCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = parsedUrl.pathname;

  try {
    // Health check
    if (req.method === 'GET' && (pathname === '/' || pathname === '/api/health')) {
      const tools = resolveTools();
      const [ytdlpVer, omnigetVer, ffmpegVer] = await Promise.all([
        getToolVersion(tools.ytdlp),
        getToolVersion(tools.omnigetCli),
        getToolVersion(tools.ffmpeg, ['-version']),
      ]);
      return sendJson(res, 200, {
        ok: true,
        service: 'savevid-companion-engine',
        version: '1.0.0',
        downloadsDir: DOWNLOADS_DIR,
        tunnelUrl: activeTunnelUrl,
        cookiesConfigured: Boolean(getActiveCookiesFile()),
        activeJobs: activeCount,
        totalJobs: jobs.size,
        tools: {
          ytdlp: ytdlpVer ? { available: true, version: ytdlpVer } : { available: false },
          omnigetCli: omnigetVer ? { available: true, version: omnigetVer } : { available: false },
          ffmpeg: ffmpegVer ? { available: true, version: ffmpegVer } : { available: false },
        },
      });
    }

    // Cookies management (Netscape cookies.txt for Instagram/Facebook/X)
    if (pathname === '/api/cookies') {
      if (req.method === 'GET') {
        return sendJson(res, 200, summarizeCookies());
      }
      if (req.method === 'POST') {
        const body = await readJsonBody(req);
        const content = typeof body.content === 'string' ? body.content.trim() : '';
        if (!content) {
          return sendJson(res, 400, { error: 'Cookies content cannot be empty.' });
        }
        const hasValidRow = content
          .split(/\r?\n/)
          .some((l) => l.trim() && !l.trim().startsWith('#') && l.includes('\t'));
        if (!hasValidRow) {
          return sendJson(res, 400, {
            error: 'Invalid format. Please paste Netscape cookies.txt content (tab-separated).',
          });
        }
        fs.mkdirSync(path.dirname(COOKIES_FILE), { recursive: true });
        fs.writeFileSync(COOKIES_FILE, content + '\n', 'utf8');

        const tools = resolveTools();
        if (tools.omnigetCli) {
          try {
            const useShell = process.platform === 'win32' && /\.(cmd|bat)$/i.test(tools.omnigetCli);
            await execFileAsync(tools.omnigetCli, ['import-cookies', COOKIES_FILE], {
              timeout: 10000,
              shell: useShell,
              windowsHide: true,
            });
          } catch {
            // non-fatal if omniget-cli cookie import fails
          }
        }
        return sendJson(res, 200, summarizeCookies());
      }
      if (req.method === 'DELETE') {
        if (fs.existsSync(COOKIES_FILE)) {
          fs.rmSync(COOKIES_FILE, { force: true });
        }
        return sendJson(res, 200, summarizeCookies());
      }
    }

    // Register local tunnel URL (loopback only)
    if (req.method === 'POST' && pathname === '/api/tunnel') {
      const remote = req.socket.remoteAddress || '';
      const isLoopback = remote === '127.0.0.1' || remote === '::1' || remote === '::ffff:127.0.0.1';
      if (!isLoopback) {
        return sendJson(res, 403, { error: 'Only loopback clients may update tunnelUrl' });
      }
      const body = await readJsonBody(req);
      activeTunnelUrl = body.tunnelUrl ? validateHttpUrl(body.tunnelUrl) : null;
      return sendJson(res, 200, { tunnelUrl: activeTunnelUrl });
    }

    // Fetch media info
    if (req.method === 'POST' && pathname === '/api/info') {
      const body = await readJsonBody(req);
      if (!body.url) return sendJson(res, 400, { error: 'Missing url parameter' });
      const info = await fetchMediaInfo(body.url, body.engine || 'auto');
      return sendJson(res, 200, info);
    }

    // Create download job
    if (req.method === 'POST' && pathname === '/api/download') {
      const body = await readJsonBody(req);
      if (!body.url) return sendJson(res, 400, { error: 'Missing url parameter' });
      const validUrl = validateHttpUrl(body.url);

      const id = crypto.randomUUID();
      const job = {
        id,
        url: validUrl,
        title: body.title || validUrl,
        thumbnail: body.thumbnail || null,
        platform: body.platform || 'web',
        uploader: body.uploader || '',
        duration: body.duration || null,
        quality: body.quality || 'best',
        format: body.format || (body.audioOnly ? 'm4a' : 'mp4'),
        audioOnly: Boolean(body.audioOnly),
        subtitles: Boolean(body.subtitles),
        subtitleLangs: body.subtitleLangs || 'en.*',
        engine: body.engine || 'auto',
        status: 'queued',
        progress: 0,
        downloadedBytes: null,
        totalBytes: null,
        speed: null,
        eta: null,
        fileName: null,
        filePath: null,
        fileSize: null,
        jobDir: null,
        process: null,
        error: null,
        createdAt: Date.now(),
        completedAt: null,
      };

      jobs.set(id, job);
      pendingQueue.push(id);
      processQueue();
      return sendJson(res, 201, { job: serializeJob(job) });
    }

    // List all jobs
    if (req.method === 'GET' && pathname === '/api/jobs') {
      const list = Array.from(jobs.values())
        .sort((a, b) => b.createdAt - a.createdAt)
        .map(serializeJob);
      return sendJson(res, 200, { jobs: list });
    }

    // Job specific routes
    const jobMatch = pathname.match(/^\/api\/jobs\/([^/]+)(?:\/(events|cancel|file))?$/);
    if (jobMatch) {
      const jobId = decodeURIComponent(jobMatch[1]);
      const subAction = jobMatch[2];
      const job = jobs.get(jobId);

      if (!job) {
        return sendJson(res, 404, { error: 'Job not found' });
      }

      // SSE events
      if (req.method === 'GET' && subAction === 'events') {
        res.writeHead(200, {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          Connection: 'keep-alive',
        });
        res.write(`data: ${JSON.stringify(serializeJob(job))}\n\n`);

        if (!sseClients.has(jobId)) sseClients.set(jobId, new Set());
        sseClients.get(jobId).add(res);

        req.on('close', () => {
          const set = sseClients.get(jobId);
          if (set) {
            set.delete(res);
            if (set.size === 0) sseClients.delete(jobId);
          }
        });
        return;
      }

      // Cancel job
      if (req.method === 'POST' && subAction === 'cancel') {
        if (job.status === 'completed' || job.status === 'error' || job.status === 'cancelled') {
          return sendJson(res, 200, { job: serializeJob(job) });
        }
        job.status = 'cancelled';
        job.error = 'Cancelled by user';
        if (job.process) {
          try {
            job.process.kill('SIGTERM');
          } catch {
            // ignore
          }
        }
        broadcastJob(job);
        return sendJson(res, 200, { job: serializeJob(job) });
      }

      // Stream / Download file
      if ((req.method === 'GET' || req.method === 'HEAD') && subAction === 'file') {
        if (job.status !== 'completed' || !job.filePath || !fs.existsSync(job.filePath)) {
          return sendJson(res, 404, { error: 'File is not ready or no longer exists' });
        }

        const stat = fs.statSync(job.filePath);
        const total = stat.size;
        const mime = getMimeType(job.fileName);
        const isInline = parsedUrl.searchParams.get('inline') === '1';
        const encodedName = encodeURIComponent(job.fileName).replace(/['()*]/g, (c) => '%' + c.charCodeAt(0).toString(16));
        const disposition = `${isInline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodedName}`;

        const range = req.headers.range;
        if (range) {
          const parts = range.replace(/bytes=/, '').split('-');
          const start = parseInt(parts[0], 10);
          const end = parts[1] ? parseInt(parts[1], 10) : total - 1;
          if (Number.isNaN(start) || Number.isNaN(end) || start >= total || end >= total) {
            res.writeHead(416, { 'Content-Range': `bytes */${total}` });
            res.end();
            return;
          }
          const chunkSize = end - start + 1;
          res.writeHead(206, {
            'Content-Range': `bytes ${start}-${end}/${total}`,
            'Accept-Ranges': 'bytes',
            'Content-Length': chunkSize,
            'Content-Type': mime,
            'Content-Disposition': disposition,
          });
          if (req.method === 'HEAD') {
            res.end();
            return;
          }
          fs.createReadStream(job.filePath, { start, end }).pipe(res);
        } else {
          res.writeHead(200, {
            'Accept-Ranges': 'bytes',
            'Content-Length': total,
            'Content-Type': mime,
            'Content-Disposition': disposition,
          });
          if (req.method === 'HEAD') {
            res.end();
            return;
          }
          fs.createReadStream(job.filePath).pipe(res);
        }
        return;
      }

      // Get single job
      if (req.method === 'GET' && !subAction) {
        return sendJson(res, 200, { job: serializeJob(job) });
      }

      // Delete job & cleanup files
      if (req.method === 'DELETE' && !subAction) {
        if (job.process) {
          try {
            job.process.kill('SIGTERM');
          } catch {
            // ignore
          }
        }
        if (job.jobDir && fs.existsSync(job.jobDir)) {
          fs.rmSync(job.jobDir, { recursive: true, force: true });
        }
        jobs.delete(jobId);
        sseClients.delete(jobId);
        return sendJson(res, 200, { deleted: true });
      }
    }

    sendJson(res, 404, { error: 'Endpoint not found' });
  } catch (err) {
    sendJson(res, 500, { error: err instanceof Error ? err.message : 'Internal server error' });
  }
});

server.listen(PORT, HOST, () => {
  const tools = resolveTools();
  console.log(`\n🚀 OmniGet Web Engine running at http://127.0.0.1:${PORT}`);
  console.log(`📁 Downloads folder: ${DOWNLOADS_DIR}`);
  console.log(`🔧 Tools detected:`);
  console.log(`   - yt-dlp:      ${tools.ytdlp || 'NOT FOUND'}`);
  console.log(`   - omniget-cli: ${tools.omnigetCli || 'NOT FOUND'}`);
  console.log(`   - ffmpeg:      ${tools.ffmpeg || 'NOT FOUND'}\n`);
});
