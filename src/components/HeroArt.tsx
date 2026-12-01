export function HeroArt() {
  return (
    <div className="relative hidden h-44 w-72 shrink-0 select-none items-center justify-center md:flex">
      {/* Ambient neon aura */}
      <div className="pointer-events-none absolute inset-0 rounded-full bg-gradient-to-tr from-violet-600/35 via-indigo-500/25 to-cyan-400/30 blur-2xl" />

      {/* Orbital glow rings */}
      <svg
        viewBox="0 0 280 180"
        className="pointer-events-none absolute inset-0 h-full w-full"
        fill="none"
      >
        <defs>
          <linearGradient id="orbitGrad" x1="20" y1="140" x2="260" y2="40" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#A855F7" stopOpacity="0.1" />
            <stop offset="50%" stopColor="#38BDF8" stopOpacity="0.75" />
            <stop offset="100%" stopColor="#C084FC" stopOpacity="0.1" />
          </linearGradient>
        </defs>
        <ellipse
          cx="142"
          cy="94"
          rx="116"
          ry="40"
          transform="rotate(-14 142 94)"
          stroke="url(#orbitGrad)"
          strokeWidth="2"
        />
        <ellipse
          cx="142"
          cy="94"
          rx="96"
          ry="31"
          transform="rotate(-14 142 94)"
          stroke="#818CF8"
          strokeOpacity="0.3"
          strokeWidth="1"
          strokeDasharray="5 5"
        />
      </svg>

      {/* Main glowing glass video card */}
      <div className="relative -translate-x-4 -translate-y-2 rotate-[-8deg] rounded-2xl border border-cyan-300/35 bg-gradient-to-br from-indigo-500/45 via-violet-600/35 to-cyan-500/25 p-5 shadow-2xl shadow-indigo-600/40 backdrop-blur-md">
        <div className="flex h-16 w-24 items-center justify-center rounded-xl border border-white/20 bg-white/10">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/90 shadow-lg">
            <svg viewBox="0 0 24 24" className="ml-0.5 h-5 w-5 text-indigo-700" fill="currentColor">
              <path d="M8 5.5v13l11-6.5-11-6.5z" />
            </svg>
          </div>
        </div>
      </div>

      {/* Overlapping Download Orb */}
      <div className="absolute bottom-4 right-11 flex h-16 w-16 items-center justify-center rounded-full border border-cyan-200/50 bg-gradient-to-br from-cyan-400 via-blue-500 to-indigo-600 shadow-xl shadow-cyan-500/40">
        <svg
          viewBox="0 0 24 24"
          className="h-7 w-7 text-white"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 4v11m0 0-4-4m4 4 4-4" />
          <path d="M6 19h12" />
        </svg>
      </div>

      {/* Floating Platform Badges */}
      <div className="absolute left-3 bottom-6 flex h-8 w-8 items-center justify-center rounded-lg bg-red-600 shadow-lg shadow-red-600/40 ring-1 ring-white/20">
        <svg viewBox="0 0 24 24" className="h-4 w-4 text-white" fill="currentColor">
          <path d="M10 8.5v7l6-3.5-6-3.5z" />
        </svg>
      </div>

      <div className="absolute right-8 top-2 flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-950 shadow-lg shadow-cyan-500/30 ring-1 ring-cyan-400/40">
        <span className="font-display text-xs font-bold text-cyan-300">♪</span>
      </div>

      <div className="absolute right-1 top-14 flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500 shadow-lg shadow-sky-500/40 ring-1 ring-white/25">
        <span className="font-display text-xs font-bold text-white">v</span>
      </div>

      <div className="absolute bottom-5 right-1 flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-tr from-amber-500 via-pink-500 to-purple-600 shadow-lg shadow-pink-500/40 ring-1 ring-white/25">
        <div className="h-3.5 w-3.5 rounded-[4px] border-2 border-white" />
      </div>
    </div>
  );
}
