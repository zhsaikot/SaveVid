FROM node:22-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    python3-pip \
    ffmpeg \
    ca-certificates \
    curl \
 && pip3 install --no-cache-dir --break-system-packages yt-dlp \
 && apt-get clean \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY server.mjs ./server.mjs

ENV PORT=8787
ENV HOST=0.0.0.0
ENV OMNIGET_WEB_DIR=/tmp/omniget-downloads

EXPOSE 8787
CMD ["node", "server.mjs"]
