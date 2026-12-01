import type {
  CookiesStatus,
  DownloadJob,
  DownloadOptions,
  EngineHealth,
  MediaInfo,
} from '../types';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (init?.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(url, {
    ...init,
    headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data as T;
}

export async function checkEngineHealth(engineUrl: string): Promise<EngineHealth> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    return await requestJson<EngineHealth>(`${engineUrl}/api/health`, {
      method: 'GET',
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchMediaInfo(
  engineUrl: string,
  url: string,
  engine: DownloadOptions['engine'] = 'auto'
): Promise<MediaInfo> {
  return requestJson<MediaInfo>(`${engineUrl}/api/info`, {
    method: 'POST',
    body: JSON.stringify({ url, engine }),
  });
}

export async function createDownloadJob(
  engineUrl: string,
  payload: {
    url: string;
    title?: string;
    thumbnail?: string | null;
    platform?: string;
    uploader?: string;
    duration?: number | null;
  } & DownloadOptions
): Promise<DownloadJob> {
  const data = await requestJson<{ job: DownloadJob }>(`${engineUrl}/api/download`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.job;
}

export async function listJobs(engineUrl: string): Promise<DownloadJob[]> {
  const data = await requestJson<{ jobs: DownloadJob[] }>(`${engineUrl}/api/jobs`, {
    method: 'GET',
  });
  return data.jobs;
}

export async function cancelJob(engineUrl: string, jobId: string): Promise<DownloadJob> {
  const data = await requestJson<{ job: DownloadJob }>(
    `${engineUrl}/api/jobs/${encodeURIComponent(jobId)}/cancel`,
    { method: 'POST' }
  );
  return data.job;
}

export async function deleteJob(engineUrl: string, jobId: string): Promise<void> {
  await requestJson(`${engineUrl}/api/jobs/${encodeURIComponent(jobId)}`, {
    method: 'DELETE',
  });
}

export async function getCookiesStatus(engineUrl: string): Promise<CookiesStatus> {
  return requestJson<CookiesStatus>(`${engineUrl}/api/cookies`, {
    method: 'GET',
  });
}

export async function saveCookiesContent(
  engineUrl: string,
  content: string
): Promise<CookiesStatus> {
  return requestJson<CookiesStatus>(`${engineUrl}/api/cookies`, {
    method: 'POST',
    body: JSON.stringify({ content }),
  });
}

export async function clearCookies(engineUrl: string): Promise<CookiesStatus> {
  return requestJson<CookiesStatus>(`${engineUrl}/api/cookies`, {
    method: 'DELETE',
  });
}

export function getJobFileUrl(engineUrl: string, jobId: string, inline = false): string {
  const base = `${engineUrl}/api/jobs/${encodeURIComponent(jobId)}/file`;
  return inline ? `${base}?inline=1` : base;
}

export function subscribeToJobEvents(
  engineUrl: string,
  jobId: string,
  onUpdate: (job: DownloadJob) => void,
  onError?: () => void
): () => void {
  const es = new EventSource(`${engineUrl}/api/jobs/${encodeURIComponent(jobId)}/events`);
  es.onmessage = (ev) => {
    try {
      const job = JSON.parse(ev.data) as DownloadJob;
      onUpdate(job);
      if (job.status === 'completed' || job.status === 'error' || job.status === 'cancelled') {
        es.close();
      }
    } catch {
      // ignore malformed messages
    }
  };
  es.onerror = () => {
    es.close();
    onError?.();
  };
  return () => es.close();
}

export function triggerDirectBrowserDownload(url: string, filename?: string): void {
  const a = document.createElement('a');
  a.href = url;
  if (filename) a.download = filename;
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  a.remove();
}
