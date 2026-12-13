import {useEffect, useState} from 'react';

export const APP_NAME = 'Namaste Taxis';
export const APP_VERSION = 'v1.0.0';
export const DEVELOPER_NAME = 'Hassan Bin Irshad';
export const DEVELOPER_DETAILS = `Developed By ${DEVELOPER_NAME}`;
export const SPLASH_DURATION_MS = 3000;

interface SplashProps {
  subtitle?: string;
  onComplete: () => void;
}

export function TaxiLogoMark({size = 56}: {size?: number}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true">
      <defs>
        <linearGradient id="taxiVolt" x1="10" y1="12" x2="54" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="55%" stopColor="#FACC15" />
          <stop offset="100%" stopColor="#22D3EE" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="#090D16" />
      <rect
        x="1"
        y="1"
        width="62"
        height="62"
        rx="15"
        stroke="url(#taxiVolt)"
        strokeOpacity="0.45"
        strokeWidth="1.5"
      />
      {/* Taxi roof sign */}
      <rect x="23" y="13" width="18" height="7" rx="2.5" fill="#22D3EE" />
      <rect x="27" y="15.5" width="10" height="2" rx="1" fill="#090D16" />
      {/* Car silhouette */}
      <path
        d="M15 31L20 21.5C20.8 20 22.3 19 24 19H40C41.7 19 43.2 20 44 21.5L49 31H15Z"
        fill="url(#taxiVolt)"
      />
      <rect x="11" y="30" width="42" height="14" rx="5" fill="url(#taxiVolt)" />
      {/* Windshield */}
      <path
        d="M21.5 23L18.2 29.5H45.8L42.5 23H21.5Z"
        fill="#090D16"
        opacity="0.9"
      />
      {/* Headlights */}
      <rect x="14.5" y="34" width="6" height="4" rx="1.5" fill="#FFFFFF" />
      <rect x="43.5" y="34" width="6" height="4" rx="1.5" fill="#FFFFFF" />
      {/* Checker grille */}
      <rect x="25" y="34.5" width="4" height="3" fill="#090D16" />
      <rect x="30" y="34.5" width="4" height="3" fill="#090D16" />
      <rect x="35" y="34.5" width="4" height="3" fill="#090D16" />
      {/* Wheels */}
      <rect x="15" y="43" width="8" height="6" rx="2" fill="#090D16" />
      <rect x="41" y="43" width="8" height="6" rx="2" fill="#090D16" />
      <rect x="16.5" y="44" width="5" height="4" rx="1.5" fill="#22D3EE" />
      <rect x="42.5" y="44" width="5" height="4" rx="1.5" fill="#22D3EE" />
    </svg>
  );
}

export function Splash({subtitle, onComplete}: SplashProps) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const pct = Math.min(100, (elapsed / SPLASH_DURATION_MS) * 100);
      setProgress(pct);
      if (elapsed < SPLASH_DURATION_MS) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        onComplete();
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [onComplete]);

  return (
    <div
      className="flex flex-col items-center justify-between min-h-[640px] h-full w-full bg-[#070B14] text-white px-7 py-10 relative overflow-hidden"
      style={{
        backgroundImage:
          'radial-gradient(circle at 20% 20%, rgba(250, 204, 21, 0.2), transparent 45%), radial-gradient(circle at 80% 80%, rgba(34, 211, 238, 0.18), transparent 45%)',
      }}>
      <div className="w-full flex items-center justify-between text-xs text-slate-400 font-mono-num">
        <span>{APP_VERSION}</span>
        <button
          type="button"
          onClick={onComplete}
          className="text-xs font-semibold text-cyan-300 hover:text-yellow-300 transition-colors py-1 px-2.5 rounded-lg bg-white/5 border border-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400">
          Skip
        </button>
      </div>

      {/* Center brand block */}
      <div className="flex flex-col items-center text-center my-auto">
        <div className="p-3 rounded-3xl bg-gradient-to-br from-yellow-400 via-amber-300 to-cyan-400 shadow-[0_0_40px_rgba(250,204,21,0.35)] mb-6">
          <TaxiLogoMark size={64} />
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-white via-yellow-200 to-cyan-300 bg-clip-text text-transparent">
          {APP_NAME}
        </h1>
        {subtitle && (
          <p className="mt-2 text-sm font-bold text-cyan-300">{subtitle}</p>
        )}
        <p className="mt-3 text-sm text-slate-300 max-w-[260px]">
          Next-gen city rides, live neon dispatch, and instant cash fares.
        </p>

        {/* Neon Progress track */}
        <div className="w-52 h-2 bg-slate-800/90 rounded-full overflow-hidden mt-8 border border-white/10">
          <div
            className="h-full bg-gradient-to-r from-yellow-400 via-lime-400 to-cyan-400 rounded-full transition-[width] duration-75"
            style={{width: `${progress}%`}}
          />
        </div>
      </div>

      {/* Bottom developer details */}
      <div className="text-center space-y-1">
        <p className="text-xs font-bold text-yellow-300">{DEVELOPER_DETAILS}</p>
        <p className="text-[11px] text-slate-400 font-mono-num">
          {APP_NAME} · {APP_VERSION}
        </p>
      </div>
    </div>
  );
}
