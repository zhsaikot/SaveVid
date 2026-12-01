# SaveVid

A modern web application for downloading videos and audio from **1,800+ platforms** (YouTube, Instagram, TikTok, X/Twitter, Facebook, Vimeo, Reddit, Twitch, Bilibili, and direct media links), built for **GitHub Pages** with a lightweight local/self-hostable companion engine.

## How It Works

GitHub Pages serves static HTML/CSS/JS only and cannot execute `yt-dlp` or `ffmpeg` inside the browser. **SaveVid** solves this cleanly with two parts:

1. **Static Web App (`src/` -> `dist/`)**: Hosted on GitHub Pages (`https://<username>.github.io/<repo>/`). Supports inspecting media formats, choosing resolution (`4K`/`1080p`/`720p`/Audio-only), batch queuing, real-time SSE download progress, inline video/audio preview, and download history.
2. **Companion Engine (`server/server.mjs`)**: Zero-dependency Node.js local API server (`http://127.0.0.1:8787`) with Private Network Access (`Access-Control-Allow-Private-Network: true`) and full CORS support so your GitHub Pages site talks seamlessly to your local `yt-dlp`, `omniget-cli`, and `ffmpeg` — or any self-hosted Docker instance (`server/Dockerfile`).

## Quick Start (Local Testing)

### 1. Start both Frontend & Engine
```bash
npm install
npm run dev:all
```
- Web App: `http://localhost:5173`
- Companion Engine: `http://127.0.0.1:8787`

Or start the engine separately anytime:
```bash
npm run engine
```
On Windows, you can also double-click `server/start-engine.cmd`.

### Use From Anywhere (Phone / Any Device via Cloudflare Tunnel)
Want to use your GitHub Pages site (`https://zhsaikot.github.io/SaveVid/`) from your phone or another computer? Run:
```bash
npm run tunnel
```
Or double-click `server/start-anywhere.cmd` on Windows. It launches the engine + a free Cloudflare Quick Tunnel and prints a one-click link (`https://zhsaikot.github.io/SaveVid/?engine=https://....trycloudflare.com`) that automatically connects any browser!

## Deploy to GitHub Pages

1. Push this repository to GitHub (`main` branch).
2. In your GitHub repo, go to **Settings → Pages**.
3. Set **Build and deployment → Source** to **GitHub Actions**.
4. The included workflow `.github/workflows/deploy.yml` builds `dist/` and deploys automatically.
5. Open your live `https://<username>.github.io/<repo>/` URL! As long as your local engine (`npm run engine`) or a remote engine URL is running, your GitHub Pages site downloads any video cleanly.
