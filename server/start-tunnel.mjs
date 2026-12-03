import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 8787);
const LOCAL_BASE = `http://127.0.0.1:${PORT}`;
const PAGES_URL = process.env.SAVEVID_PAGES_URL || 'https://zhsaikot.github.io/SaveVid/';

function findCloudflared() {
  const candidates = [
    process.env.CLOUDFLARED_PATH,
    'cloudflared',
    'C:\\Program Files (x86)\\cloudflared\\cloudflared.exe',
    'C:\\Program Files\\cloudflared\\cloudflared.exe',
  ].filter(Boolean);

  for (const c of candidates) {
    if (c === 'cloudflared') continue;
    if (fs.existsSync(c)) return c;
  }
  return 'cloudflared';
}

async function isEngineRunning() {
  try {
    const res = await fetch(`${LOCAL_BASE}/api/health`);
    return res.ok;
  } catch {
    return false;
  }
}

async function ensureEngine() {
  if (await isEngineRunning()) {
    console.log(`✓ SaveVid Engine already running at ${LOCAL_BASE}`);
    return null;
  }

  console.log(`Starting SaveVid Engine on ${LOCAL_BASE}...`);
  const engineProc = spawn(process.execPath, [path.join(__dirname, 'server.mjs')], {
    stdio: 'inherit',
  });

  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 300));
    if (await isEngineRunning()) {
      return engineProc;
    }
  }
  throw new Error('Timed out waiting for SaveVid Engine to start');
}

async function main() {
  const engineProc = await ensureEngine();
  const cfBin = findCloudflared();

  console.log('Opening Cloudflare Quick Tunnel...');
  const cf = spawn(cfBin, ['tunnel', '--url', LOCAL_BASE, '--no-autoupdate'], {
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });

  let announced = false;
  let errorLines = [];
  const handleChunk = async (chunk) => {
    const text = chunk.toString('utf8');
    for (const line of text.split(/\r?\n/)) {
      if (/\b(ERR|WRN|failed|error|429)\b/i.test(line)) {
        errorLines.push(line.trim());
      }
    }
    const match = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);
    if (match && !announced) {
      announced = true;
      const tunnelUrl = match[0];

      try {
        await fetch(`${LOCAL_BASE}/api/tunnel`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tunnelUrl }),
        });
      } catch {
        // ignore registration error
      }

      const connectUrl = `${PAGES_URL}?engine=${encodeURIComponent(tunnelUrl)}`;
      if (process.platform === 'win32') {
        try {
          const clipProc = execFile('clip', [], { windowsHide: true });
          clipProc.stdin?.write(connectUrl);
          clipProc.stdin?.end();
        } catch {
          // ignore clipboard errors
        }
      }
      console.log('\n==============================================================');
      console.log('🌍 SaveVid Anywhere is LIVE!');
      console.log(`🔌 Tunnel API:    ${tunnelUrl}`);
      console.log(`📱 Open Anywhere: ${connectUrl}`);
      if (process.platform === 'win32') {
        console.log('📋 Link automatically copied to your clipboard (just Ctrl+V)!');
      }
      console.log('==============================================================');
      console.log('Open that link on your phone or any browser — SaveVid will connect automatically!');
      console.log('Press Ctrl+C ONLY when you want to stop the tunnel.\n');
    }
  };

  cf.stdout.on('data', handleChunk);
  cf.stderr.on('data', handleChunk);

  cf.on('close', (code) => {
    if (!announced) {
      console.error('\n❌ Cloudflare Quick Tunnel failed to start (exit code ' + code + ').');
      if (errorLines.length > 0) {
        console.error(errorLines.slice(-4).join('\n'));
      }
      console.error('ℹ️  Local engine is still usable on this PC at ' + LOCAL_BASE);
      if (errorLines.some((l) => l.includes('429'))) {
        console.error('ℹ️  trycloudflare.com temporarily rate-limited (429). Wait a few minutes and retry, or use a free Cloudflare Named Tunnel.');
      }
      if (!engineProc) process.exit(code || 1);
    }
  });

  cf.on('error', (err) => {
    console.error('Failed to launch cloudflared:', err.message);
    console.error('Install via: winget install Cloudflare.cloudflared');
    if (engineProc) engineProc.kill();
    process.exit(1);
  });

  const cleanup = () => {
    try { cf.kill('SIGTERM'); } catch {}
    if (engineProc) {
      try { engineProc.kill('SIGTERM'); } catch {}
    }
    process.exit(0);
  };

  process.on('SIGINT', cleanup);
  process.on('SIGTERM', cleanup);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
