import {
  AlertCircle,
  Banknote,
  BellRing,
  Car,
  CheckCircle2,
  History,
  LogOut,
  MapPin,
  Navigation,
  Phone,
  Play,
  Square,
} from 'lucide-react';
import {FormEvent, useEffect, useMemo, useRef, useState} from 'react';
import {
  CAB_RATES,
  calculateFare,
  formatCurrency,
  formatDistance,
  haversineKm,
  interpolateLatLng,
} from '../services/geo';
import {
  dismissNotification,
  endActiveTrip,
  getNotificationsForRole,
  getSavedDriverId,
  loginDriver,
  logoutDriver,
  setDriverAvailability,
  startAssignedTrip,
  updateDriverLocation,
  useStore,
} from '../services/store';
import {LatLng, Trip} from '../types';
import {MapView} from './MapView';
import {Splash, TaxiLogoMark} from './Splash';
import {StatusBadge} from './StatusBadge';
import {ToastItem} from './Toasts';

interface DriverAppProps {
  onNotify: (toast: Omit<ToastItem, 'id'>) => void;
}

export function DriverApp({onNotify}: DriverAppProps) {
  const store = useStore();
  const [showSplash, setShowSplash] = useState(true);
  const [driverId, setDriverId] = useState<string | null>(() =>
    getSavedDriverId(),
  );
  const [activeTab, setActiveTab] = useState<'dispatch' | 'history'>('dispatch');

  // Login form
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);

  // Active trip tracking state
  const [trackedDistanceKm, setTrackedDistanceKm] = useState<number>(0);
  const [gpsTrackingMode, setGpsTrackingMode] = useState<'gps' | 'simulated'>(
    'gps',
  );
  const [lastCompletedTrip, setLastCompletedTrip] = useState<Trip | null>(null);
  const [bannerAlert, setBannerAlert] = useState<string | null>(null);

  const lastTrackedPointRef = useRef<LatLng | null>(null);
  const simProgressRef = useRef<number>(0);
  const simTimerRef = useRef<number | null>(null);
  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const prevAssignedBookingIdRef = useRef<string | null>(null);

  const currentDriver = useMemo(
    () => store.drivers.find((d) => d.id === driverId) ?? null,
    [store.drivers, driverId],
  );

  useEffect(() => {
    if (driverId && !currentDriver) {
      setDriverId(null);
      logoutDriver();
    }
  }, [driverId, currentDriver]);

  const activeBooking = useMemo(() => {
    if (!currentDriver) return null;
    return (
      store.bookings.find(
        (b) =>
          b.driverId === currentDriver.id &&
          (b.status === 'Assigned' || b.status === 'Started'),
      ) ?? null
    );
  }, [store.bookings, currentDriver]);

  const driverTrips = useMemo(() => {
    if (!currentDriver) return [];
    return store.trips.filter((t) => t.driverId === currentDriver.id);
  }, [store.trips, currentDriver]);

  useEffect(() => {
    if (!currentDriver) return;
    const relevant = getNotificationsForRole(
      store.notifications,
      'driver',
      currentDriver.id,
      `driver:${currentDriver.id}`,
    );
    relevant.forEach((n) => {
      if (!seenNotifIdsRef.current.has(n.id)) {
        seenNotifIdsRef.current.add(n.id);
        setBannerAlert(n.message);
        onNotify({
          title: n.title,
          message: n.message,
          tone: n.tone,
        });
        dismissNotification(n.id, `driver:${currentDriver.id}`);
      }
    });
  }, [store.notifications, currentDriver, onNotify]);

  useEffect(() => {
    if (
      activeBooking &&
      activeBooking.status === 'Assigned' &&
      prevAssignedBookingIdRef.current !== activeBooking.id
    ) {
      prevAssignedBookingIdRef.current = activeBooking.id;
      setBannerAlert(
        `New pickup assigned: ${activeBooking.passengerName} at ${activeBooking.pickup.address}`,
      );
      setLastCompletedTrip(null);
    }
    if (!activeBooking) {
      prevAssignedBookingIdRef.current = null;
    }
  }, [activeBooking]);

  useEffect(() => {
    if (!currentDriver || !activeBooking || activeBooking.status !== 'Started') {
      if (simTimerRef.current !== null) {
        window.clearInterval(simTimerRef.current);
        simTimerRef.current = null;
      }
      lastTrackedPointRef.current = null;
      simProgressRef.current = 0;
      return;
    }

    lastTrackedPointRef.current = activeBooking.pickup;
    simProgressRef.current = 0;
    setTrackedDistanceKm(0);

    let watchId: number | null = null;
    let receivedRealMovement = false;

    const startStraightLineSimulation = () => {
      if (simTimerRef.current !== null) return;
      setGpsTrackingMode('simulated');
      simTimerRef.current = window.setInterval(() => {
        if (simProgressRef.current >= 1) {
          return;
        }
        const prevPos = interpolateLatLng(
          activeBooking.pickup,
          activeBooking.drop,
          simProgressRef.current,
        );
        simProgressRef.current = Math.min(1, simProgressRef.current + 0.08);
        const nextPos = interpolateLatLng(
          activeBooking.pickup,
          activeBooking.drop,
          simProgressRef.current,
        );
        const stepKm = haversineKm(prevPos, nextPos);
        setTrackedDistanceKm((d) => Number((d + stepKm).toFixed(2)));
        lastTrackedPointRef.current = nextPos;
        updateDriverLocation(currentDriver.id, nextPos);
      }, 1200);
    };

    if ('geolocation' in navigator) {
      watchId = navigator.geolocation.watchPosition(
        (pos) => {
          const nextPt: LatLng = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          };
          const prevPt = lastTrackedPointRef.current;
          if (prevPt) {
            const deltaKm = haversineKm(prevPt, nextPt);
            if (deltaKm >= 0.01 && deltaKm <= 2) {
              receivedRealMovement = true;
              if (simTimerRef.current !== null) {
                window.clearInterval(simTimerRef.current);
                simTimerRef.current = null;
              }
              setGpsTrackingMode('gps');
              setTrackedDistanceKm((d) => Number((d + deltaKm).toFixed(2)));
              lastTrackedPointRef.current = nextPt;
              updateDriverLocation(currentDriver.id, nextPt);
            }
          }
        },
        () => {
          startStraightLineSimulation();
        },
        {enableHighAccuracy: true, timeout: 5000, maximumAge: 2000},
      );
    } else {
      startStraightLineSimulation();
    }

    const stationaryFallbackTimer = window.setTimeout(() => {
      if (!receivedRealMovement) {
        startStraightLineSimulation();
      }
    }, 2500);

    return () => {
      if (watchId !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchId);
      }
      window.clearTimeout(stationaryFallbackTimer);
      if (simTimerRef.current !== null) {
        window.clearInterval(simTimerRef.current);
        simTimerRef.current = null;
      }
    };
  }, [currentDriver?.id, activeBooking?.id, activeBooking?.status]);

  const handleLoginSubmit = (e: FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    const res = loginDriver(username, password);
    if (!res.ok) {
      setLoginError(res.error);
      return;
    }
    setDriverId(res.driver.id);
    setLastCompletedTrip(null);
    onNotify({
      title: `Signed in as ${res.driver.name}`,
      message: `${res.driver.cabType} · ${res.driver.vehicleNumber}`,
      tone: 'success',
    });
  };

  const handleToggleAvailability = () => {
    if (!currentDriver) return;
    const nextStatus =
      currentDriver.status === 'Available' ? 'Not available' : 'Available';
    const res = setDriverAvailability(currentDriver.id, nextStatus);
    if (!res.ok) {
      onNotify({
        title: 'Status locked',
        message: res.error,
        tone: 'warning',
      });
      return;
    }
    if (res.unassignedBookingId) {
      onNotify({
        title: 'Status: Not available',
        message: 'Assigned ride was returned to dispatch for another driver.',
        tone: 'warning',
      });
    } else {
      onNotify({
        title: `Status: ${nextStatus}`,
        message:
          nextStatus === 'Available'
            ? 'You are now visible on passenger and dispatch maps.'
            : 'You are offline and hidden from dispatch.',
        tone: 'info',
      });
    }
  };

  const handleStartTrip = () => {
    if (!currentDriver || !activeBooking) return;
    const res = startAssignedTrip(activeBooking.id, currentDriver.id);
    if (!res.ok) {
      onNotify({title: 'Error', message: res.error, tone: 'warning'});
      return;
    }
    setBannerAlert(null);
    onNotify({
      title: 'Trip Started',
      message: `Tracking distance to ${activeBooking.drop.address}.`,
      tone: 'info',
    });
  };

  const handleEndTrip = () => {
    if (!currentDriver || !activeBooking) return;
    const distanceForBilling =
      trackedDistanceKm > 0
        ? trackedDistanceKm
        : activeBooking.estimatedDistanceKm;

    const res = endActiveTrip(
      activeBooking.id,
      currentDriver.id,
      distanceForBilling,
      lastTrackedPointRef.current ?? activeBooking.drop,
    );
    if (!res.ok) {
      onNotify({title: 'Error', message: res.error, tone: 'warning'});
      return;
    }

    setLastCompletedTrip(res.trip);
    setBannerAlert(null);
    onNotify({
      title: 'Trip Completed',
      message: `Collect ${formatCurrency(res.trip.fareAmount)} in CASH.`,
      tone: 'success',
    });
  };

  const handleLogout = () => {
    logoutDriver();
    setDriverId(null);
    setLastCompletedTrip(null);
    setBannerAlert(null);
    setActiveTab('dispatch');
  };

  const liveMeterFare = activeBooking
    ? calculateFare(activeBooking.cabType, trackedDistanceKm)
    : 0;

  return (
    <div className="w-full max-w-[420px] mx-auto bg-[#090D16] rounded-[34px] border-2 border-cyan-400/40 shadow-[0_0_50px_rgba(34,211,238,0.16),0_24px_60px_rgba(0,0,0,0.65)] overflow-hidden flex flex-col min-h-[720px] max-h-[860px]">
      {showSplash ? (
        <Splash
          subtitle="Driver Partner App"
          onComplete={() => setShowSplash(false)}
        />
      ) : !currentDriver ? (
        /* ---------- DRIVER LOGIN ONLY ---------- */
        <div className="flex-1 flex flex-col bg-[#090D16] text-white overflow-y-auto">
          <div
            className="px-6 pt-8 pb-7 rounded-b-3xl border-b border-white/10"
            style={{
              backgroundImage:
                'linear-gradient(135deg, rgba(34,211,238,0.18), rgba(168,85,247,0.16))',
            }}>
            <div className="flex items-center gap-3">
              <TaxiLogoMark size={44} />
              <div>
                <h1 className="text-xl font-extrabold tracking-tight text-white">
                  Namaste Taxis
                </h1>
                <p className="text-xs text-yellow-300 font-semibold">
                  Driver Partner Login
                </p>
              </div>
            </div>
          </div>

          <div className="p-6 flex-1 flex flex-col">
            {loginError && (
              <div className="mb-4 rounded-xl bg-rose-500/15 border border-rose-400/40 px-3.5 py-2.5 text-xs text-rose-200 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
                <span>{loginError}</span>
              </div>
            )}

            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Driver Username
                </label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="driver1"
                  className="w-full px-3.5 py-3 text-sm text-white placeholder:text-slate-500 bg-[#11192C] rounded-xl border border-white/15 focus:outline-none focus:ring-2 focus:ring-cyan-400"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-3 text-sm text-white placeholder:text-slate-500 bg-[#11192C] rounded-xl border border-white/15 focus:outline-none focus:ring-2 focus:ring-cyan-400"
                />
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-cyan-400 via-sky-400 to-yellow-300 hover:brightness-105 text-slate-950 font-extrabold text-sm transition-all shadow-[0_0_24px_rgba(34,211,238,0.28)]">
                Sign In to Drive
              </button>
            </form>

            {/* Demo Driver Credentials Helper */}
            <div className="mt-6 rounded-2xl bg-[#11192C] border border-white/10 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-yellow-300">
                  Seeded Driver Accounts
                </p>
                <span className="text-[11px] font-mono-num text-cyan-300">
                  pass: pass123
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {store.drivers.map((drv) => (
                  <button
                    key={drv.id}
                    type="button"
                    onClick={() => {
                      setUsername(drv.username);
                      setPassword(drv.password);
                      setLoginError(null);
                    }}
                    className="text-left px-2.5 py-2 rounded-xl bg-[#0B1120] border border-white/10 hover:border-cyan-400/50 transition-colors">
                    <p className="text-xs font-bold text-white truncate">
                      {drv.name}
                    </p>
                    <p className="text-[11px] text-cyan-300 font-mono-num truncate">
                      {drv.username} · {drv.cabType}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* ---------- DRIVER WORKSPACE ---------- */
        <>
          <header className="bg-[#0B1120] border-b border-white/10 text-white px-4 py-3 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <TaxiLogoMark size={32} />
              <div className="min-w-0">
                <p className="text-sm font-bold leading-tight truncate text-white">
                  {currentDriver.name}
                </p>
                <p className="text-[11px] text-cyan-300 font-mono-num truncate">
                  {currentDriver.cabType} · {currentDriver.vehicleNumber}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[38px] px-2.5 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-slate-200 text-xs font-medium flex items-center gap-1.5 transition-colors shrink-0">
              <LogOut className="w-3.5 h-3.5 text-yellow-300" />
              <span>Logout</span>
            </button>
          </header>

          <main className="flex-1 overflow-y-auto p-4 space-y-4">
            {activeTab === 'history' ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-white">
                    Completed Trips
                  </h2>
                  <span className="text-xs font-mono-num font-bold text-emerald-300">
                    Total:{' '}
                    {formatCurrency(
                      driverTrips.reduce((s, t) => s + t.fareAmount, 0),
                    )}
                  </span>
                </div>

                {driverTrips.length === 0 ? (
                  <div className="rounded-2xl bg-[#11192C] border border-white/10 p-8 text-center">
                    <History className="w-8 h-8 text-slate-500 mx-auto mb-2" />
                    <p className="text-sm font-semibold text-white">
                      No trips completed yet
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      Completed trips and cash earnings will appear here.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {driverTrips.map((trip) => (
                      <div
                        key={trip.id}
                        className="rounded-2xl bg-[#11192C] border border-white/10 p-3.5 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-white">
                            {trip.passengerName}
                          </span>
                          <StatusBadge status={trip.status} compact />
                        </div>
                        <div className="text-xs text-slate-300 space-y-1">
                          <p className="truncate">From: {trip.pickupAddress}</p>
                          <p className="truncate">To: {trip.dropAddress}</p>
                        </div>
                        <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-mono-num">
                            {formatDistance(trip.distanceKm)} · Cash
                          </span>
                          <span className="font-mono-num font-bold text-yellow-300">
                            {formatCurrency(trip.fareAmount)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              /* ---------- DISPATCH TAB ---------- */
              <div className="space-y-4">
                {/* Availability Switch */}
                <div className="rounded-2xl bg-[#11192C] border border-white/10 p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-slate-400">
                      Driver Duty Status
                    </p>
                    <p
                      className={`text-sm font-extrabold mt-0.5 ${
                        currentDriver.status === 'Available'
                          ? 'text-emerald-300'
                          : 'text-slate-400'
                      }`}>
                      {currentDriver.status}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleToggleAvailability}
                    className={`min-h-[44px] px-4 rounded-xl text-xs font-extrabold transition-all ${
                      currentDriver.status === 'Available'
                        ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 shadow-[0_0_16px_rgba(52,211,153,0.35)]'
                        : 'bg-white/10 hover:bg-white/20 text-white border border-white/15'
                    }`}>
                    {currentDriver.status === 'Available'
                      ? 'Go Not Available'
                      : 'Go Available'}
                  </button>
                </div>

                {/* New Assignment Notification Banner */}
                {bannerAlert && (
                  <div className="rounded-2xl bg-gradient-to-r from-yellow-400 to-cyan-300 text-slate-950 p-3.5 flex items-start justify-between gap-2.5 shadow-[0_0_24px_rgba(250,204,21,0.3)]">
                    <BellRing className="w-5 h-5 shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-extrabold">
                        Dispatch Update
                      </p>
                      <p className="text-xs font-semibold mt-0.5">
                        {bannerAlert}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setBannerAlert(null)}
                      className="text-xs font-bold px-2 py-1 rounded-lg bg-slate-950/15 hover:bg-slate-950/25">
                      OK
                    </button>
                  </div>
                )}

                {/* Cash Collection Receipt after End Trip */}
                {!activeBooking && lastCompletedTrip && (
                  <div className="rounded-2xl bg-emerald-400/10 border border-emerald-400/40 p-4 space-y-3 shadow-[0_0_24px_rgba(16,185,129,0.18)]">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                          <Banknote className="w-4 h-4" />
                          <span>Collect Cash (CASH ONLY)</span>
                        </p>
                        <p className="text-3xl font-extrabold text-white font-mono-num mt-1">
                          {formatCurrency(lastCompletedTrip.fareAmount)}
                        </p>
                      </div>
                      <CheckCircle2 className="w-7 h-7 text-emerald-400 shrink-0" />
                    </div>

                    <div className="text-xs text-slate-200 space-y-1 pt-2 border-t border-emerald-400/20">
                      <div className="flex justify-between">
                        <span className="text-slate-400">Passenger</span>
                        <span className="font-semibold text-white">
                          {lastCompletedTrip.passengerName}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Tracked Distance</span>
                        <span className="font-mono-num font-semibold text-cyan-300">
                          {formatDistance(lastCompletedTrip.distanceKm)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">
                          Rate ({lastCompletedTrip.cabType})
                        </span>
                        <span className="font-mono-num">
                          {formatCurrency(
                            CAB_RATES[lastCompletedTrip.cabType].baseFare,
                          )}{' '}
                          +{' '}
                          {formatCurrency(
                            CAB_RATES[lastCompletedTrip.cabType].perKmRate,
                          )}
                          /km
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setLastCompletedTrip(null)}
                      className="w-full min-h-[44px] rounded-xl bg-gradient-to-r from-yellow-400 to-cyan-400 text-slate-950 text-xs font-extrabold hover:brightness-105 transition-all">
                      Ready for Next Ride
                    </button>
                  </div>
                )}

                {/* Active Assigned / Started Trip Screen */}
                {activeBooking ? (
                  <div className="space-y-3.5">
                    <MapView
                      center={currentDriver.location}
                      zoom={14}
                      className="h-52 w-full"
                      pickup={activeBooking.pickup}
                      drop={activeBooking.drop}
                      drivers={[currentDriver]}
                      routeLine={[
                        currentDriver.location,
                        activeBooking.pickup,
                        activeBooking.drop,
                      ]}
                      fitPoints={[
                        currentDriver.location,
                        activeBooking.pickup,
                        activeBooking.drop,
                      ]}
                    />

                    {/* Client Details */}
                    <div className="rounded-2xl bg-[#11192C] border border-white/10 p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-[11px] font-medium text-slate-400">
                            Assigned Passenger
                          </p>
                          <p className="text-base font-bold text-white">
                            {activeBooking.passengerName}
                          </p>
                        </div>
                        <StatusBadge status={activeBooking.status} />
                      </div>

                      <div className="flex items-center justify-between bg-[#0B1120] rounded-xl px-3 py-2.5 border border-white/10">
                        <span className="text-xs font-mono-num font-semibold text-cyan-300">
                          {activeBooking.passengerPhone}
                        </span>
                        <a
                          href={`tel:${activeBooking.passengerPhone}`}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-950 bg-yellow-400 hover:bg-yellow-300 px-3 py-1.5 rounded-lg transition-colors">
                          <Phone className="w-3.5 h-3.5" />
                          <span>Call</span>
                        </a>
                      </div>

                      <div className="space-y-2.5 pt-1">
                        <div className="flex items-start gap-2.5">
                          <MapPin className="w-4 h-4 text-yellow-400 shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <p className="text-[11px] text-slate-400">
                              Pickup Address
                            </p>
                            <p className="text-xs font-semibold text-white break-words">
                              {activeBooking.pickup.address}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-start gap-2.5">
                          <Navigation className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <p className="text-[11px] text-slate-400">
                              Drop-off Address
                            </p>
                            <p className="text-xs font-semibold text-white break-words">
                              {activeBooking.drop.address}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Live Meter when Started */}
                    {activeBooking.status === 'Started' && (
                      <div className="rounded-2xl bg-gradient-to-r from-[#1A1033] via-[#131E3A] to-[#0D2235] border border-fuchsia-400/40 text-white p-4 flex items-center justify-between shadow-[0_0_24px_rgba(168,85,247,0.2)]">
                        <div>
                          <p className="text-[11px] text-fuchsia-300">
                            Live Distance (
                            {gpsTrackingMode === 'gps' ? 'GPS' : 'Route Sim'})
                          </p>
                          <p className="text-2xl font-extrabold font-mono-num text-yellow-300">
                            {formatDistance(trackedDistanceKm)}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-[11px] text-cyan-300">
                            Running Cash Fare
                          </p>
                          <p className="text-xl font-bold font-mono-num text-white">
                            {formatCurrency(liveMeterFare)}
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Start / End Trip Action Button */}
                    {activeBooking.status === 'Assigned' ? (
                      <button
                        type="button"
                        onClick={handleStartTrip}
                        className="w-full min-h-[52px] rounded-2xl bg-gradient-to-r from-yellow-400 via-amber-300 to-cyan-400 hover:brightness-105 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(250,204,21,0.3)] transition-all">
                        <Play className="w-4 h-4 fill-slate-950" />
                        <span>Start Trip</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleEndTrip}
                        className="w-full min-h-[52px] rounded-2xl bg-gradient-to-r from-fuchsia-500 via-purple-500 to-cyan-400 hover:brightness-105 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(168,85,247,0.35)] transition-all">
                        <Square className="w-4 h-4 fill-white" />
                        <span>End Trip &amp; Show Cash Fare</span>
                      </button>
                    )}
                  </div>
                ) : (
                  /* ---------- IDLE STANDBY MAP ---------- */
                  <div className="space-y-3">
                    <MapView
                      center={currentDriver.location}
                      zoom={14}
                      className="h-52 w-full"
                      drivers={[currentDriver]}
                    />

                    <div className="rounded-2xl bg-[#11192C] border border-white/10 p-6 text-center space-y-2">
                      <Car className="w-8 h-8 text-cyan-400 mx-auto" />
                      <p className="text-sm font-bold text-white">
                        {currentDriver.status === 'Available'
                          ? 'Waiting for Dispatch Assignment'
                          : 'You are currently Not available'}
                      </p>
                      <p className="text-xs text-slate-400">
                        {currentDriver.status === 'Available'
                          ? 'Keep this screen open. Admin will assign nearby ride requests here.'
                          : 'Switch to Available above to receive ride assignments.'}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </main>

          {/* Bottom Tab Bar */}
          <nav className="bg-[#0B1120] border-t border-white/10 grid grid-cols-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('dispatch')}
              className={`min-h-[54px] flex flex-col items-center justify-center gap-0.5 text-xs font-semibold transition-colors ${
                activeTab === 'dispatch'
                  ? 'text-yellow-300 bg-yellow-400/10'
                  : 'text-slate-400 hover:text-white'
              }`}>
              <Navigation className="w-4 h-4" />
              <span>Active Duty</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`min-h-[54px] flex flex-col items-center justify-center gap-0.5 text-xs font-semibold transition-colors ${
                activeTab === 'history'
                  ? 'text-cyan-300 bg-cyan-400/10'
                  : 'text-slate-400 hover:text-white'
              }`}>
              <History className="w-4 h-4" />
              <span>Trip History ({driverTrips.length})</span>
            </button>
          </nav>
        </>
      )}
    </div>
  );
}
