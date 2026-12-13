import {
  AlertCircle,
  Car,
  CheckCircle2,
  Clock,
  List,
  LogOut,
  Map as MapIcon,
  MapPin,
  Navigation,
  UserCheck,
} from 'lucide-react';
import {FormEvent, useEffect, useMemo, useRef, useState} from 'react';
import {
  estimateEtaMinutes,
  formatCurrency,
  formatDistance,
  haversineKm,
} from '../services/geo';
import {
  ADMIN_CREDENTIALS,
  assignDriverToBooking,
  dismissNotification,
  getNotificationsForRole,
  isAdminSessionActive,
  loginAdmin,
  logoutAdmin,
  useStore,
} from '../services/store';
import {MapView} from './MapView';
import {TaxiLogoMark} from './Splash';
import {StatusBadge} from './StatusBadge';
import {ToastItem} from './Toasts';
import {TripHistory} from './TripHistory';

interface AdminPanelProps {
  onNotify: (toast: Omit<ToastItem, 'id'>) => void;
}

export function AdminPanel({onNotify}: AdminPanelProps) {
  const store = useStore();
  const [isLoggedIn, setIsLoggedIn] = useState(() => isAdminSessionActive());

  // Login form
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);

  // Dispatch workspace state
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(
    null,
  );
  const [driverViewMode, setDriverViewMode] = useState<'list' | 'map'>('list');
  const [showAllCabTypes, setShowAllCabTypes] = useState(false);
  const [highlightedDriverId, setHighlightedDriverId] = useState<string | null>(
    null,
  );

  const seenNotifIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!isLoggedIn) return;
    const relevant = getNotificationsForRole(
      store.notifications,
      'admin',
      undefined,
      'admin:all',
    );
    relevant.forEach((n) => {
      if (!seenNotifIdsRef.current.has(n.id)) {
        seenNotifIdsRef.current.add(n.id);
        onNotify({
          title: n.title,
          message: n.message,
          tone: n.tone,
        });
        dismissNotification(n.id, 'admin:all');
      }
    });
  }, [store.notifications, isLoggedIn, onNotify]);

  const liveBookings = useMemo(() => {
    return store.bookings.filter(
      (b) =>
        b.status === 'Requested' ||
        b.status === 'Assigned' ||
        b.status === 'Started',
    );
  }, [store.bookings]);

  const pendingRequests = useMemo(
    () => store.bookings.filter((b) => b.status === 'Requested'),
    [store.bookings],
  );

  const activeTrips = useMemo(
    () =>
      store.bookings.filter(
        (b) => b.status === 'Assigned' || b.status === 'Started',
      ),
    [store.bookings],
  );

  const busyDriverIds = useMemo(() => {
    return new Set(
      activeTrips
        .map((b) => b.driverId)
        .filter((id): id is string => Boolean(id)),
    );
  }, [activeTrips]);

  const availableDrivers = useMemo(
    () =>
      store.drivers.filter(
        (d) => d.status === 'Available' && !busyDriverIds.has(d.id),
      ),
    [store.drivers, busyDriverIds],
  );

  useEffect(() => {
    if (
      selectedBookingId &&
      liveBookings.some((b) => b.id === selectedBookingId)
    ) {
      return;
    }
    if (pendingRequests.length > 0) {
      setSelectedBookingId(pendingRequests[0].id);
    } else if (liveBookings.length > 0) {
      setSelectedBookingId(liveBookings[0].id);
    } else {
      setSelectedBookingId(null);
    }
  }, [liveBookings, pendingRequests, selectedBookingId]);

  const selectedBooking = useMemo(
    () => liveBookings.find((b) => b.id === selectedBookingId) ?? null,
    [liveBookings, selectedBookingId],
  );

  const candidateDrivers = useMemo(() => {
    if (!selectedBooking) return [];
    return availableDrivers
      .filter((d) =>
        showAllCabTypes ? true : d.cabType === selectedBooking.cabType,
      )
      .map((driver) => {
        const distanceKm = haversineKm(driver.location, selectedBooking.pickup);
        return {
          driver,
          distanceKm,
          etaMin: estimateEtaMinutes(distanceKm, 3),
        };
      })
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [availableDrivers, selectedBooking, showAllCabTypes]);

  const handleLoginSubmit = (e: FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    const res = loginAdmin(username, password);
    if (!res.ok) {
      setLoginError(res.error);
      return;
    }
    setIsLoggedIn(true);
    onNotify({
      title: 'Admin Dispatch Online',
      message: 'Signed in to Namaste Taxis Control Center.',
      tone: 'success',
    });
  };

  const handleLogout = () => {
    logoutAdmin();
    setIsLoggedIn(false);
  };

  const handleAssignDriver = (bookingId: string, driverId: string) => {
    const res = assignDriverToBooking(bookingId, driverId);
    if (!res.ok) {
      onNotify({
        title: 'Assignment failed',
        message: res.error,
        tone: 'warning',
      });
      return;
    }
    setHighlightedDriverId(null);
    onNotify({
      title: 'Driver Dispatched',
      message: `${res.booking.driverName} assigned to ${res.booking.passengerName}.`,
      tone: 'success',
    });
  };

  if (!isLoggedIn) {
    return (
      <div className="w-full max-w-md mx-auto my-8 bg-[#0F172A]/95 rounded-3xl border border-purple-400/35 shadow-[0_0_50px_rgba(168,85,247,0.2)] overflow-hidden">
        <div
          className="text-white px-7 py-7 flex items-center gap-3.5 border-b border-white/10"
          style={{
            backgroundImage:
              'linear-gradient(135deg, rgba(168,85,247,0.22), rgba(34,211,238,0.16))',
          }}>
          <TaxiLogoMark size={46} />
          <div>
            <h1 className="text-xl font-extrabold tracking-tight">
              Namaste Taxis Admin
            </h1>
            <p className="text-xs text-yellow-300 font-semibold">
              Dispatch &amp; Fleet Operations
            </p>
          </div>
        </div>

        <div className="p-7 space-y-5">
          {loginError && (
            <div className="rounded-xl bg-rose-500/15 border border-rose-400/40 px-3.5 py-2.5 text-xs text-rose-200 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
              <span>{loginError}</span>
            </div>
          )}

          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Admin Username
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin"
                className="w-full px-3.5 py-3 text-sm text-white placeholder:text-slate-500 bg-[#090D16] rounded-xl border border-white/15 focus:outline-none focus:ring-2 focus:ring-purple-400"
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
                className="w-full px-3.5 py-3 text-sm text-white placeholder:text-slate-500 bg-[#090D16] rounded-xl border border-white/15 focus:outline-none focus:ring-2 focus:ring-purple-400"
              />
            </div>

            <button
              type="submit"
              className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-yellow-400 via-amber-300 to-fuchsia-400 hover:brightness-105 text-slate-950 font-extrabold text-sm transition-all shadow-[0_0_24px_rgba(250,204,21,0.28)]">
              Sign In to Admin Panel
            </button>
          </form>

          <div className="rounded-2xl bg-[#090D16] border border-white/10 p-3.5 flex items-center justify-between text-xs">
            <div>
              <p className="font-semibold text-yellow-300">Demo Credentials</p>
              <p className="font-mono-num text-cyan-300 mt-0.5">
                {ADMIN_CREDENTIALS.username} / {ADMIN_CREDENTIALS.password}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setUsername(ADMIN_CREDENTIALS.username);
                setPassword(ADMIN_CREDENTIALS.password);
                setLoginError(null);
              }}
              className="px-3 py-1.5 rounded-lg bg-white/10 border border-white/15 hover:bg-white/20 font-semibold text-white">
              Fill Demo
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-7xl mx-auto space-y-6">
      {/* Top Admin Header */}
      <header
        className="rounded-2xl border border-white/10 text-white px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-xl"
        style={{
          backgroundImage:
            'linear-gradient(120deg, #0F172A 0%, #151B36 55%, #1A1230 100%)',
        }}>
        <div className="flex items-center gap-3">
          <TaxiLogoMark size={40} />
          <div>
            <h1 className="text-lg font-extrabold tracking-tight bg-gradient-to-r from-white via-yellow-200 to-cyan-300 bg-clip-text text-transparent">
              Namaste Taxis Dispatch Center
            </h1>
            <p className="text-xs text-slate-300">
              Live booking queue, fleet assignment, and cash trip ledger
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="self-start sm:self-auto min-h-[40px] px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white flex items-center gap-2 transition-colors">
          <LogOut className="w-4 h-4 text-yellow-300" />
          <span>Sign Out</span>
        </button>
      </header>

      {/* Dashboard Header Stats */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-[#0F172A]/90 border border-amber-400/30 p-4 flex items-center justify-between shadow-[0_0_24px_rgba(250,204,21,0.08)]">
          <div>
            <p className="text-xs font-medium text-slate-400">
              Pending Requests
            </p>
            <p className="text-2xl font-extrabold text-amber-300 font-mono-num mt-1">
              {pendingRequests.length}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-400/15 border border-amber-400/30 text-amber-300 flex items-center justify-center">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="rounded-2xl bg-[#0F172A]/90 border border-fuchsia-400/30 p-4 flex items-center justify-between shadow-[0_0_24px_rgba(217,70,239,0.08)]">
          <div>
            <p className="text-xs font-medium text-slate-400">Active Trips</p>
            <p className="text-2xl font-extrabold text-fuchsia-300 font-mono-num mt-1">
              {activeTrips.length}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-fuchsia-400/15 border border-fuchsia-400/30 text-fuchsia-300 flex items-center justify-center">
            <Navigation className="w-5 h-5" />
          </div>
        </div>

        <div className="rounded-2xl bg-[#0F172A]/90 border border-cyan-400/30 p-4 flex items-center justify-between shadow-[0_0_24px_rgba(34,211,238,0.08)]">
          <div>
            <p className="text-xs font-medium text-slate-400">
              Available Drivers
            </p>
            <p className="text-2xl font-extrabold text-cyan-300 font-mono-num mt-1">
              {availableDrivers.length}
              <span className="text-xs font-medium text-slate-500">
                {' '}
                / {store.drivers.length}
              </span>
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-cyan-400/15 border border-cyan-400/30 text-cyan-300 flex items-center justify-center">
            <Car className="w-5 h-5" />
          </div>
        </div>

        <div className="rounded-2xl bg-[#0F172A]/90 border border-emerald-400/30 p-4 flex items-center justify-between shadow-[0_0_24px_rgba(16,185,129,0.08)]">
          <div>
            <p className="text-xs font-medium text-slate-400">
              Completed Trips
            </p>
            <p className="text-2xl font-extrabold text-emerald-300 font-mono-num mt-1">
              {store.trips.length}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-400/15 border border-emerald-400/30 text-emerald-300 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>
      </section>

      {/* Main Dispatch Split: Booking Requests + Assign Driver */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Live Booking Requests */}
        <div className="lg:col-span-5 rounded-2xl bg-[#0F172A]/90 border border-white/10 overflow-hidden shadow-xl">
          <div className="p-4 border-b border-white/10 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-white">
                Booking Requests
              </h2>
              <p className="text-xs text-slate-400">
                Click any request to inspect or assign a driver
              </p>
            </div>
            <span className="text-xs font-mono-num font-bold text-yellow-300">
              {liveBookings.length} live
            </span>
          </div>

          {liveBookings.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <Clock className="w-8 h-8 text-slate-600 mx-auto" />
              <p className="text-sm font-semibold text-slate-200">
                No active booking requests
              </p>
              <p className="text-xs text-slate-400 max-w-xs mx-auto">
                Open the Passenger App in another tab or switch modes to request a cab.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/10 max-h-[540px] overflow-y-auto">
              {liveBookings.map((booking) => {
                const isSelected = booking.id === selectedBooking?.id;
                return (
                  <button
                    key={booking.id}
                    type="button"
                    onClick={() => {
                      setSelectedBookingId(booking.id);
                      setHighlightedDriverId(null);
                    }}
                    className={`w-full text-left p-4 transition-colors space-y-2.5 ${
                      isSelected
                        ? 'bg-yellow-400/10'
                        : 'bg-transparent hover:bg-white/[0.04]'
                    }`}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-white">
                          {booking.passengerName}
                        </p>
                        <p className="text-xs text-cyan-300 font-mono-num">
                          {booking.cabType} ·{' '}
                          {formatDistance(booking.estimatedDistanceKm)} ·{' '}
                          <span className="text-yellow-300">
                            {formatCurrency(booking.estimatedFare)}
                          </span>
                        </p>
                      </div>
                      <StatusBadge status={booking.status} compact />
                    </div>

                    <div className="space-y-1 text-xs text-slate-300">
                      <p className="truncate">
                        <span className="font-semibold text-slate-400">
                          From:
                        </span>{' '}
                        {booking.pickup.address}
                      </p>
                      <p className="truncate">
                        <span className="font-semibold text-slate-400">
                          To:
                        </span>{' '}
                        {booking.drop.address}
                      </p>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono-num">
                      <span>
                        {new Date(booking.requestedAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      {booking.driverName && (
                        <span className="text-yellow-300 font-semibold">
                          Driver: {booking.driverName} ({booking.vehicleNumber})
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Assign Driver Panel (List + Map toggle) */}
        <div className="lg:col-span-7 rounded-2xl bg-[#0F172A]/90 border border-white/10 overflow-hidden shadow-xl">
          {!selectedBooking ? (
            <div className="p-12 text-center space-y-2">
              <UserCheck className="w-9 h-9 text-slate-600 mx-auto" />
              <p className="text-sm font-semibold text-slate-200">
                Select a booking to assign a driver
              </p>
              <p className="text-xs text-slate-400">
                Available drivers will be sorted by distance to the pickup point.
              </p>
            </div>
          ) : (
            <div>
              {/* Panel Header */}
              <div className="p-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold text-white">
                      {selectedBooking.status === 'Requested'
                        ? `Assign Driver for ${selectedBooking.passengerName}`
                        : `Dispatch Details · ${selectedBooking.passengerName}`}
                    </h2>
                    <StatusBadge status={selectedBooking.status} compact />
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Requested cab:{' '}
                    <span className="font-semibold text-cyan-300">
                      {selectedBooking.cabType}
                    </span>{' '}
                    · Est.{' '}
                    <span className="text-yellow-300 font-mono-num font-semibold">
                      {formatCurrency(selectedBooking.estimatedFare)}
                    </span>
                  </p>
                </div>

                {/* View Mode Toggle (List vs Map) */}
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1 p-1 bg-[#090D16] border border-white/10 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setDriverViewMode('list')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                        driverViewMode === 'list'
                          ? 'bg-yellow-400 text-slate-950 shadow-sm'
                          : 'text-slate-300 hover:text-white'
                      }`}>
                      <List className="w-3.5 h-3.5" />
                      <span>List</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDriverViewMode('map')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                        driverViewMode === 'map'
                          ? 'bg-cyan-400 text-slate-950 shadow-sm'
                          : 'text-slate-300 hover:text-white'
                      }`}>
                      <MapIcon className="w-3.5 h-3.5" />
                      <span>Map</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Route Summary + Cab Filter */}
              <div className="px-4 py-3 bg-[#0B1120] border-b border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-4 min-w-0">
                  <span className="flex items-center gap-1.5 text-slate-200 truncate max-w-[280px]">
                    <MapPin className="w-3.5 h-3.5 text-yellow-400 shrink-0" />
                    <span className="truncate">
                      {selectedBooking.pickup.address}
                    </span>
                  </span>
                </div>

                {selectedBooking.status === 'Requested' && (
                  <label className="inline-flex items-center gap-2 cursor-pointer select-none font-medium text-slate-300">
                    <input
                      type="checkbox"
                      checked={showAllCabTypes}
                      onChange={(e) => setShowAllCabTypes(e.target.checked)}
                      className="rounded border-white/20 bg-[#090D16] text-yellow-400 focus:ring-yellow-400"
                    />
                    <span>Show all cab types</span>
                  </label>
                )}
              </div>

              {/* If already Assigned or Started, show live tracking map + driver card */}
              {selectedBooking.status !== 'Requested' ? (
                <div className="p-4 space-y-4">
                  <MapView
                    center={selectedBooking.pickup}
                    zoom={14}
                    className="h-72 w-full"
                    pickup={selectedBooking.pickup}
                    drop={selectedBooking.drop}
                    drivers={store.drivers.filter(
                      (d) => d.id === selectedBooking.driverId,
                    )}
                    routeLine={[selectedBooking.pickup, selectedBooking.drop]}
                    fitPoints={[selectedBooking.pickup, selectedBooking.drop]}
                    recenterSignal={selectedBooking.id}
                  />
                  <div className="rounded-xl bg-[#0B1120] border border-cyan-400/25 p-3.5 flex items-center justify-between text-xs">
                    <div>
                      <p className="text-slate-400">Assigned Driver</p>
                      <p className="text-sm font-bold text-white">
                        {selectedBooking.driverName} ·{' '}
                        <span className="font-mono-num text-yellow-300">
                          {selectedBooking.vehicleNumber}
                        </span>
                      </p>
                    </div>
                    <p className="font-mono-num text-cyan-300">
                      {selectedBooking.driverPhone}
                    </p>
                  </div>
                </div>
              ) : driverViewMode === 'map' ? (
                <div className="p-4 space-y-3">
                  <MapView
                    center={selectedBooking.pickup}
                    zoom={14}
                    className="h-80 w-full"
                    pickup={selectedBooking.pickup}
                    drop={selectedBooking.drop}
                    drivers={candidateDrivers.map((c) => c.driver)}
                    selectedDriverId={highlightedDriverId}
                    routeLine={[selectedBooking.pickup, selectedBooking.drop]}
                    fitPoints={[
                      selectedBooking.pickup,
                      ...candidateDrivers.map((c) => c.driver.location),
                    ]}
                    recenterSignal={selectedBooking.id}
                    onDriverClick={(drv) => setHighlightedDriverId(drv.id)}
                  />

                  {highlightedDriverId ? (
                    (() => {
                      const match = candidateDrivers.find(
                        (c) => c.driver.id === highlightedDriverId,
                      );
                      if (!match) return null;
                      return (
                        <div className="rounded-xl bg-[#0B1120] border border-yellow-400/40 text-white p-3.5 flex items-center justify-between gap-3">
                          <div>
                            <p className="text-sm font-bold">
                              {match.driver.name} ({match.driver.cabType})
                            </p>
                            <p className="text-xs text-cyan-300 font-mono-num">
                              {match.driver.vehicleNumber} ·{' '}
                              {formatDistance(match.distanceKm)} away (~
                              {match.etaMin} min)
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              handleAssignDriver(
                                selectedBooking.id,
                                match.driver.id,
                              )
                            }
                            className="px-4 py-2 rounded-xl bg-gradient-to-r from-yellow-400 to-cyan-400 text-slate-950 text-xs font-extrabold transition-all shrink-0">
                            Assign Driver
                          </button>
                        </div>
                      );
                    })()
                  ) : (
                    <p className="text-xs text-slate-400 text-center">
                      Tap any cab marker on the map to select and assign it.
                    </p>
                  )}
                </div>
              ) : (
                /* LIST VIEW */
                <div className="divide-y divide-white/10 max-h-[440px] overflow-y-auto">
                  {candidateDrivers.length === 0 ? (
                    <div className="p-10 text-center space-y-2.5">
                      <p className="text-sm font-semibold text-white">
                        No available {selectedBooking.cabType} drivers nearby
                      </p>
                      <p className="text-xs text-slate-400">
                        {!showAllCabTypes
                          ? 'Try toggling "Show all cab types" above to view other available cabs.'
                          : 'All drivers are currently busy or Not available.'}
                      </p>
                      {!showAllCabTypes && (
                        <button
                          type="button"
                          onClick={() => setShowAllCabTypes(true)}
                          className="px-4 py-2 rounded-xl bg-yellow-400 text-slate-950 text-xs font-extrabold">
                          Show All Cab Types
                        </button>
                      )}
                    </div>
                  ) : (
                    candidateDrivers.map(({driver, distanceKm, etaMin}) => (
                      <div
                        key={driver.id}
                        className="p-4 flex items-center justify-between gap-3 hover:bg-white/[0.03] transition-colors">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-bold text-white truncate">
                              {driver.name}
                            </p>
                            <span className="text-xs font-semibold text-cyan-300 font-mono-num">
                              {driver.cabType}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 font-mono-num mt-0.5">
                            {driver.vehicleNumber} · {driver.phone}
                          </p>
                          <p className="text-xs text-yellow-300 font-mono-num mt-1">
                            {formatDistance(distanceKm)} from pickup · ETA ~
                            {etaMin} min
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            handleAssignDriver(selectedBooking.id, driver.id)
                          }
                          className="min-h-[40px] px-4 rounded-xl bg-gradient-to-r from-yellow-400 to-cyan-400 hover:brightness-105 text-slate-950 text-xs font-extrabold transition-all shrink-0 shadow-[0_0_16px_rgba(250,204,21,0.25)]">
                          Assign
                        </button>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Fleet Overview Strip */}
      <section className="rounded-2xl bg-[#0F172A]/90 border border-white/10 p-4 shadow-xl">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold text-white">
            Live Fleet Status ({store.drivers.length} Drivers)
          </h2>
          <span className="text-xs text-cyan-300">
            Synced automatically with Driver App toggles
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {store.drivers.map((drv) => {
            const onTrip = busyDriverIds.has(drv.id);
            return (
              <div
                key={drv.id}
                className="rounded-xl border border-white/10 px-3.5 py-2.5 flex items-center justify-between gap-2 bg-[#0B1120]">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white truncate">
                    {drv.name}
                  </p>
                  <p className="text-[11px] text-slate-400 font-mono-num">
                    {drv.cabType} · {drv.vehicleNumber}
                  </p>
                </div>
                <span
                  className={`text-[11px] font-bold px-2 py-0.5 rounded-md whitespace-nowrap ${
                    onTrip
                      ? 'bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-400/40'
                      : drv.status === 'Available'
                        ? 'bg-emerald-400/15 text-emerald-300 border border-emerald-400/40'
                        : 'bg-slate-800 text-slate-400 border border-white/10'
                  }`}>
                  {onTrip ? 'On Trip' : drv.status}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Trip History Table */}
      <TripHistory
        trips={store.trips}
        users={store.users}
        drivers={store.drivers}
      />
    </div>
  );
}
