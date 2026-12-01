import {
  ArrowRight,
  Download,
  History,
  Home,
  Info,
  Menu,
  Server,
  Settings,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import type { EngineHealth } from '../types';

export type NavTab = 'home' | 'downloads' | 'history' | 'settings' | 'about';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  activeDownloadCount: number;
  health: EngineHealth | null;
  engineUrl: string;
  onOpenEngineModal: () => void;
  mobileOpen: boolean;
  onToggleMobile: (open: boolean) => void;
}

const NAV_ITEMS: { id: NavTab; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'downloads', label: 'Downloads', icon: Download },
  { id: 'history', label: 'History', icon: History },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'about', label: 'About', icon: Info },
];

export function Sidebar({
  activeTab,
  onSelectTab,
  activeDownloadCount,
  health,
  engineUrl,
  onOpenEngineModal,
  mobileOpen,
  onToggleMobile,
}: SidebarProps) {
  const isOnline = Boolean(health?.ok);
  const isRemote =
    Boolean(health?.tunnelUrl) ||
    (!engineUrl.includes('127.0.0.1') && !engineUrl.includes('localhost'));

  const handleSelect = (id: NavTab) => {
    onSelectTab(id);
    onToggleMobile(false);
  };

  const sidebarContent = (
    <div className="savevid-sidebar relative flex h-full w-64 flex-col justify-between overflow-hidden border-r border-indigo-400/15 p-5">
      {/* Subtle bottom-left purple glow */}
      <div className="pointer-events-none absolute -bottom-16 -left-16 h-56 w-56 rounded-full bg-violet-600/25 blur-3xl" />

      <div className="relative space-y-7">
        {/* Brand */}
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => handleSelect('home')}
            className="flex items-center gap-3 text-left"
          >
            <div className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-400/20 via-indigo-500/25 to-purple-600/30 ring-1 ring-cyan-400/30 shadow-lg shadow-indigo-500/20">
              <svg viewBox="0 0 36 36" className="h-7 w-7" fill="none">
                <defs>
                  <linearGradient id="brandPlay" x1="6" y1="6" x2="30" y2="30" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#22D3EE" />
                    <stop offset="55%" stopColor="#6366F1" />
                    <stop offset="100%" stopColor="#A855F7" />
                  </linearGradient>
                </defs>
                <path
                  d="M11 7.8C11 6.1 12.9 5.1 14.3 6L28.5 15.2C29.8 16 29.8 18 28.5 18.8L14.3 28C12.9 28.9 11 27.9 11 26.2V7.8Z"
                  fill="url(#brandPlay)"
                />
                <path d="M15.5 13.3L22 17L15.5 20.7V13.3Z" fill="#0B0D1F" />
              </svg>
            </div>
            <div>
              <div className="font-display text-xl font-bold tracking-tight text-white">
                SaveVid
              </div>
              <div className="text-[11px] font-medium text-indigo-300/70">
                Download Engine
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onToggleMobile(false)}
            className="rounded-lg p-1.5 text-indigo-200/70 hover:bg-white/10 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="space-y-1.5">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelect(id)}
                className={`group flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
                  active
                    ? 'bg-gradient-to-r from-indigo-500/85 via-violet-500/80 to-indigo-600/60 text-white shadow-lg shadow-indigo-600/25 ring-1 ring-white/15'
                    : 'text-slate-300/80 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-4 w-4 transition-colors ${
                      active ? 'text-white' : 'text-indigo-300/75 group-hover:text-cyan-300'
                    }`}
                  />
                  {label}
                </span>
                {id === 'downloads' && activeDownloadCount > 0 && (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-indigo-500/40 px-1.5 font-mono-num text-[11px] font-semibold text-cyan-200 ring-1 ring-cyan-400/30">
                    {activeDownloadCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Engine Card (matching reference lower-left card) */}
      <div className="relative mt-6 space-y-3">
        <div className="overflow-hidden rounded-2xl border border-indigo-400/20 bg-gradient-to-b from-[#1a1f4b]/90 to-[#111433]/95 p-4 shadow-xl">
          <div className="mb-1.5 flex items-center gap-2">
            {isOnline ? (
              <Server className="h-4 w-4 text-cyan-400" />
            ) : (
              <WifiOff className="h-4 w-4 text-amber-400" />
            )}
            <span className="font-display text-sm font-semibold text-white">
              {isOnline ? (isRemote ? 'Tunnel Live' : 'Engine Ready') : 'Engine Offline'}
            </span>
          </div>
          <p className="mb-3 text-[11px] leading-relaxed text-indigo-200/70">
            {isOnline
              ? isRemote
                ? 'Connected via Cloudflare Tunnel — ready from any device.'
                : 'yt-dlp, OmniGet & FFmpeg ready locally.'
              : 'Connect local or Cloudflare Tunnel engine for 1,800+ sites.'}
          </p>
          <button
            type="button"
            onClick={onOpenEngineModal}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 via-indigo-500 to-purple-500 px-3 py-2 text-xs font-semibold text-white shadow-md shadow-indigo-500/25 transition hover:brightness-110"
          >
            {isOnline ? 'Engine Settings' : 'Connect Engine'}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex items-center justify-center gap-1.5 text-[11px] text-indigo-300/60">
          <Zap className="h-3 w-3 text-amber-400" />
          <span>Fast · Secure · Unlimited</span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden shrink-0 lg:block">{sidebarContent}</aside>

      {/* Mobile Top Bar Trigger */}
      <button
        type="button"
        onClick={() => onToggleMobile(true)}
        className="inline-flex items-center gap-2 rounded-xl border border-indigo-400/20 bg-indigo-950/60 px-3 py-2 text-xs font-medium text-white lg:hidden"
        aria-label="Open menu"
      >
        <Menu className="h-4 w-4 text-cyan-400" />
        <span>Menu</span>
      </button>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-black/70 backdrop-blur-sm lg:hidden"
          onClick={() => onToggleMobile(false)}
        >
          <div className="h-full" onClick={(e) => e.stopPropagation()}>
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
