import { Download, X } from 'lucide-react';
import type { DownloadJob } from '../types';
import { getJobFileUrl } from '../lib/api';

interface PreviewModalProps {
  job: DownloadJob | null;
  engineUrl: string;
  onClose: () => void;
}

export function PreviewModal({ job, engineUrl, onClose }: PreviewModalProps) {
  if (!job) return null;

  const mediaUrl = getJobFileUrl(engineUrl, job.id, true);
  const downloadUrl = getJobFileUrl(engineUrl, job.id, false);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        className="savevid-glass max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-indigo-400/25 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-indigo-400/15 px-4 py-3">
          <h3 className="truncate font-display text-sm font-semibold text-white">
            {job.fileName || job.title}
          </h3>
          <div className="flex items-center gap-2">
            <a
              href={downloadUrl}
              download={job.fileName || 'video'}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-400 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:brightness-110"
            >
              <Download className="h-3.5 w-3.5" />
              Save
            </a>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-indigo-300/70 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="bg-black p-2 sm:p-4">
          {job.audioOnly ? (
            <div className="flex flex-col items-center justify-center gap-4 py-10">
              {job.thumbnail && (
                <img
                  src={job.thumbnail}
                  alt={job.title}
                  className="h-40 w-40 rounded-xl object-cover shadow-lg"
                  referrerPolicy="no-referrer"
                />
              )}
              <audio controls autoPlay src={mediaUrl} className="w-full max-w-md" />
            </div>
          ) : (
            <video
              controls
              autoPlay
              src={mediaUrl}
              className="max-h-[70vh] w-full rounded-lg bg-black"
            />
          )}
        </div>
      </div>
    </div>
  );
}
