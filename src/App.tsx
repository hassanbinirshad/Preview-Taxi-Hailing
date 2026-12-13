import {
  ArrowRight,
  Car,
  ExternalLink,
  LayoutDashboard,
  RotateCcw,
  Smartphone,
} from 'lucide-react';
import {useCallback, useEffect, useState} from 'react';
import {AdminPanel} from './components/AdminPanel';
import {AnimatedBackground} from './components/AnimatedBackground';
import {DriverApp} from './components/DriverApp';
import {PassengerApp} from './components/PassengerApp';
import {DEVELOPER_DETAILS, TaxiLogoMark} from './components/Splash';
import {ToastItem, Toasts} from './components/Toasts';
import {resetDemoStore} from './services/store';
import {AppRoute} from './types';

function parseHashRoute(hash: string): AppRoute {
  const clean = hash.replace(/^#\/?/, '').toLowerCase();
  if (clean === 'user' || clean === 'passenger') return 'user';
  if (clean === 'driver') return 'driver';
  if (clean === 'admin') return 'admin';
  return 'landing';
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    parseHashRoute(window.location.hash),
  );
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHashRoute(window.location.hash));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigateTo = useCallback((next: AppRoute) => {
    const nextHash = next === 'landing' ? '#/' : `#/${next}`;
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    } else {
      setRoute(next);
    }
  }, []);

  const pushToast = useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [{...toast, id}, ...prev].slice(0, 4));
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const handleResetDemo = () => {
    resetDemoStore();
    pushToast({
      title: 'Demo Data Reset',
      message: 'All seeded drivers, sample trip, and sessions were restored.',
      tone: 'info',
    });
  };

  return (
    <div className="min-h-screen relative isolate text-slate-100 flex flex-col">
      <AnimatedBackground />
      <Toasts items={toasts} onDismiss={dismissToast} />

      {/* Top Switcher Bar */}
      <header className="bg-[#0B1120]/80 backdrop-blur-md border-b border-white/10 px-4 sm:px-6 py-3 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigateTo('landing')}
            className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400 rounded-xl">
            <TaxiLogoMark size={32} />
            <span className="text-base font-extrabold tracking-tight bg-gradient-to-r from-white via-yellow-200 to-cyan-300 bg-clip-text text-transparent whitespace-nowrap">
              Namaste Taxis
            </span>
          </button>

          <nav className="flex items-center gap-1.5 p-1 bg-[#11192C] border border-white/10 rounded-xl">
            <button
              type="button"
              onClick={() => navigateTo('landing')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                route === 'landing'
                  ? 'bg-white/15 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}>
              Choose App
            </button>
            <button
              type="button"
              onClick={() => navigateTo('user')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                route === 'user'
                  ? 'bg-yellow-400 text-slate-950 shadow-[0_0_14px_rgba(250,204,21,0.35)]'
                  : 'text-slate-400 hover:text-white'
              }`}>
              Passenger
            </button>
            <button
              type="button"
              onClick={() => navigateTo('driver')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                route === 'driver'
                  ? 'bg-cyan-400 text-slate-950 shadow-[0_0_14px_rgba(34,211,238,0.35)]'
                  : 'text-slate-400 hover:text-white'
              }`}>
              Driver
            </button>
            <button
              type="button"
              onClick={() => navigateTo('admin')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                route === 'admin'
                  ? 'bg-fuchsia-400 text-slate-950 shadow-[0_0_14px_rgba(232,121,249,0.35)]'
                  : 'text-slate-400 hover:text-white'
              }`}>
              Admin
            </button>
          </nav>

          <button
            type="button"
            onClick={handleResetDemo}
            className="px-3 py-1.5 rounded-xl border border-white/15 hover:border-cyan-400/50 bg-[#11192C] text-xs font-semibold text-slate-200 flex items-center gap-1.5 transition-colors whitespace-nowrap">
            <RotateCcw className="w-3.5 h-3.5 text-cyan-300" />
            <span>Reset Demo</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div className="relative z-10 flex-1 px-4 sm:px-6 py-6 sm:py-8 flex flex-col justify-center">
        {route === 'landing' && (
          <div className="w-full max-w-5xl mx-auto space-y-8">
            <div className="max-w-2xl space-y-2.5">
              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight bg-gradient-to-r from-white via-yellow-300 to-cyan-300 bg-clip-text text-transparent">
                Choose app to launch
              </h1>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                Three synchronized apps powered by BroadcastChannel, localStorage, and OpenStreetMap. Launch any view below or open them side-by-side in separate tabs to watch live dispatch in action.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* Passenger App Card */}
              <div className="rounded-3xl bg-[#0F172A]/90 border border-yellow-400/35 p-6 flex flex-col justify-between space-y-6 shadow-[0_0_32px_rgba(250,204,21,0.12)]">
                <div className="space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-yellow-400 to-amber-300 text-slate-950 flex items-center justify-center shadow-[0_0_20px_rgba(250,204,21,0.4)]">
                    <Smartphone className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-lg font-extrabold text-white">
                      Passenger App
                    </h2>
                    <p className="text-xs text-yellow-300 font-semibold mt-0.5">
                      Mobile Frame
                    </p>
                  </div>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Register or sign in, pick Classic, Blu, or Deluxe cabs on the live map, set pickup and destination, and track your ride to cash settlement.
                  </p>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => navigateTo('user')}
                    className="w-full min-h-[44px] rounded-xl bg-gradient-to-r from-yellow-400 to-amber-300 hover:brightness-105 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-2 transition-all">
                    <span>Open Passenger App</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <a
                    href="#/user"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[40px] rounded-xl border border-white/15 hover:bg-white/10 text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors">
                    <ExternalLink className="w-3.5 h-3.5 text-yellow-300" />
                    <span>Open in New Tab</span>
                  </a>
                </div>
              </div>

              {/* Driver App Card */}
              <div className="rounded-3xl bg-[#0F172A]/90 border border-cyan-400/35 p-6 flex flex-col justify-between space-y-6 shadow-[0_0_32px_rgba(34,211,238,0.12)]">
                <div className="space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-400 to-sky-400 text-slate-950 flex items-center justify-center shadow-[0_0_20px_rgba(34,211,238,0.4)]">
                    <Car className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-lg font-extrabold text-white">
                      Driver App
                    </h2>
                    <p className="text-xs text-cyan-300 font-semibold mt-0.5">
                      Mobile Frame
                    </p>
                  </div>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Sign in as a seeded driver, toggle availability, receive dispatch assignments, start and end trips with live distance tracking, and collect cash.
                  </p>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => navigateTo('driver')}
                    className="w-full min-h-[44px] rounded-xl bg-gradient-to-r from-cyan-400 to-sky-400 hover:brightness-105 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-2 transition-all">
                    <span>Open Driver App</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <a
                    href="#/driver"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[40px] rounded-xl border border-white/15 hover:bg-white/10 text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors">
                    <ExternalLink className="w-3.5 h-3.5 text-cyan-300" />
                    <span>Open in New Tab</span>
                  </a>
                </div>
              </div>

              {/* Admin Panel Card */}
              <div className="rounded-3xl bg-[#0F172A]/90 border border-fuchsia-400/35 p-6 flex flex-col justify-between space-y-6 shadow-[0_0_32px_rgba(217,70,239,0.12)]">
                <div className="space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-fuchsia-400 to-purple-500 text-white flex items-center justify-center shadow-[0_0_20px_rgba(217,70,239,0.4)]">
                    <LayoutDashboard className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-lg font-extrabold text-white">
                      Admin Panel
                    </h2>
                    <p className="text-xs text-fuchsia-300 font-semibold mt-0.5">
                      Desktop Dashboard
                    </p>
                  </div>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Monitor pending ride requests, inspect nearby drivers on list or map views, dispatch drivers, and audit trip history and earnings.
                  </p>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => navigateTo('admin')}
                    className="w-full min-h-[44px] rounded-xl bg-gradient-to-r from-fuchsia-400 to-purple-500 hover:brightness-105 text-white text-xs font-extrabold flex items-center justify-center gap-2 transition-all">
                    <span>Open Admin Panel</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <a
                    href="#/admin"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[40px] rounded-xl border border-white/15 hover:bg-white/10 text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors">
                    <ExternalLink className="w-3.5 h-3.5 text-fuchsia-300" />
                    <span>Open in New Tab</span>
                  </a>
                </div>
              </div>
            </div>

            {/* Quick Credentials Reference + Developer Attribution */}
            <div className="rounded-2xl bg-[#0F172A]/85 border border-white/10 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 flex-1">
                <div>
                  <p className="font-bold text-yellow-300">Passenger Demo</p>
                  <p className="text-slate-300 mt-1">
                    Sign in as{' '}
                    <span className="font-mono-num font-semibold text-white">
                      sana@namaste.pk
                    </span>
                  </p>
                </div>
                <div>
                  <p className="font-bold text-cyan-300">Driver Accounts</p>
                  <p className="text-slate-300 mt-1 font-mono-num">
                    driver1 .. driver6 / pass123
                  </p>
                </div>
                <div>
                  <p className="font-bold text-fuchsia-300">Admin Dispatch</p>
                  <p className="text-slate-300 mt-1 font-mono-num">
                    admin / admin123
                  </p>
                </div>
              </div>
              <div className="sm:text-right border-t sm:border-t-0 sm:border-l border-white/10 pt-3 sm:pt-0 sm:pl-5">
                <p className="font-bold text-white">{DEVELOPER_DETAILS}</p>
                <p className="text-slate-400 font-mono-num mt-0.5">
                  Namaste Taxis · v1.0.0
                </p>
              </div>
            </div>
          </div>
        )}

        {route === 'user' && <PassengerApp onNotify={pushToast} />}
        {route === 'driver' && <DriverApp onNotify={pushToast} />}
        {route === 'admin' && <AdminPanel onNotify={pushToast} />}
      </div>
    </div>
  );
}
