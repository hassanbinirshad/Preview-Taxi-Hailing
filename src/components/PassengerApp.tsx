import {
  AlertCircle,
  Crosshair,
  History,
  LogOut,
  MapPin,
  Navigation,
  Search,
  User as UserIcon,
} from 'lucide-react';
import {FormEvent, useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  CAB_RATES,
  calculateFare,
  DEFAULT_CENTER,
  DEFAULT_CITY_LABEL,
  formatCoordsLabel,
  formatCurrency,
  formatDistance,
  geocodeAddress,
  haversineKm,
  reverseGeocode,
} from '../services/geo';
import {
  cancelPassengerBooking,
  createBooking,
  dismissNotification,
  getNotificationsForRole,
  getSavedPassengerId,
  loginPassengerByEmail,
  logoutPassenger,
  reanchorIdleDriversNear,
  registerPassenger,
  useStore,
} from '../services/store';
import {CabType, GeocodeResult, LatLng, LocationPoint} from '../types';
import {BookingStatusView} from './BookingStatus';
import {CabTypeSelector} from './CabTypeSelector';
import {MapView} from './MapView';
import {Splash, TaxiLogoMark} from './Splash';
import {StatusBadge} from './StatusBadge';
import {ToastItem} from './Toasts';

interface PassengerAppProps {
  onNotify: (toast: Omit<ToastItem, 'id'>) => void;
}

export function PassengerApp({onNotify}: PassengerAppProps) {
  const store = useStore();
  const [showSplash, setShowSplash] = useState(true);
  const [passengerId, setPassengerId] = useState<string | null>(() =>
    getSavedPassengerId(),
  );
  const [authTab, setAuthTab] = useState<'register' | 'login'>('register');
  const [activeTab, setActiveTab] = useState<'ride' | 'history'>('ride');

  // Auth form states
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [loginEmail, setLoginEmail] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);

  // GPS & Map states
  const [gpsLocation, setGpsLocation] = useState<LatLng>(DEFAULT_CENTER);
  const [gpsNotice, setGpsNotice] = useState<string | null>(null);
  const [recenterSignal, setRecenterSignal] = useState(0);

  // Booking form states
  const [selectedCabType, setSelectedCabType] = useState<CabType>('Classic');
  const [pickup, setPickup] = useState<LocationPoint>({
    ...DEFAULT_CENTER,
    address: `Current Location (${DEFAULT_CITY_LABEL})`,
  });
  const [pickupText, setPickupText] = useState(
    `Current Location (${DEFAULT_CITY_LABEL})`,
  );
  const [drop, setDrop] = useState<LocationPoint | null>(null);
  const [dropText, setDropText] = useState('');

  // Map tap mode & geocoding states
  const [mapPickMode, setMapPickMode] = useState<'pickup' | 'drop' | null>('drop');
  const [pickupResults, setPickupResults] = useState<GeocodeResult[]>([]);
  const [dropResults, setDropResults] = useState<GeocodeResult[]>([]);
  const [geocodingField, setGeocodingField] = useState<'pickup' | 'drop' | null>(null);
  const [geocodeError, setGeocodeError] = useState<string | null>(null);
  const [completedBookingId, setCompletedBookingId] = useState<string | null>(null);

  const pickupEditingRef = useRef(false);
  const dropEditingRef = useRef(false);
  const seenNotifIdsRef = useRef<Set<string>>(new Set());

  const currentUser = useMemo(
    () => store.users.find((u) => u.id === passengerId) ?? null,
    [store.users, passengerId],
  );

  useEffect(() => {
    if (passengerId && !currentUser) {
      setPassengerId(null);
      logoutPassenger();
    }
  }, [passengerId, currentUser]);

  useEffect(() => {
    if (!currentUser) return;
    const relevant = getNotificationsForRole(
      store.notifications,
      'passenger',
      currentUser.id,
      `passenger:${currentUser.id}`,
    );
    relevant.forEach((n) => {
      if (!seenNotifIdsRef.current.has(n.id)) {
        seenNotifIdsRef.current.add(n.id);
        onNotify({
          title: n.title,
          message: n.message,
          tone: n.tone,
        });
        dismissNotification(n.id, `passenger:${currentUser.id}`);
      }
    });
  }, [store.notifications, currentUser, onNotify]);

  const detectGps = useCallback((updatePickupToo: boolean) => {
    if (!('geolocation' in navigator)) {
      setGpsLocation(DEFAULT_CENTER);
      setGpsNotice(`GPS unavailable — showing ${DEFAULT_CITY_LABEL}`);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const coords: LatLng = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setGpsLocation(coords);
        setGpsNotice(null);
        setRecenterSignal((s) => s + 1);
        reanchorIdleDriversNear(coords);

        if (updatePickupToo) {
          const resolved = await reverseGeocode(coords);
          const addr = resolved || `Current Location (${formatCoordsLabel(coords)})`;
          setPickup({...coords, address: addr});
          setPickupText(addr);
          pickupEditingRef.current = false;
        }
      },
      () => {
        setGpsLocation(DEFAULT_CENTER);
        setGpsNotice(`GPS denied or unavailable — showing ${DEFAULT_CITY_LABEL}`);
        setRecenterSignal((s) => s + 1);
        if (updatePickupToo) {
          const addr = `Current Location (${DEFAULT_CITY_LABEL})`;
          setPickup({...DEFAULT_CENTER, address: addr});
          setPickupText(addr);
        }
      },
      {enableHighAccuracy: true, timeout: 6000, maximumAge: 30000},
    );
  }, []);

  useEffect(() => {
    if (currentUser && !showSplash) {
      detectGps(true);
    }
  }, [currentUser, showSplash, detectGps]);

  useEffect(() => {
    if (!pickupEditingRef.current) return;
    const q = pickupText.trim();
    if (q.length < 3) {
      setPickupResults([]);
      return;
    }

    const timer = window.setTimeout(async () => {
      setGeocodingField('pickup');
      const {results, failed} = await geocodeAddress(q, gpsLocation);
      setGeocodingField(null);
      if (failed) {
        setGeocodeError('Address lookup unavailable — tap the map to set Pickup.');
        setPickupResults([]);
      } else {
        setGeocodeError(null);
        setPickupResults(results);
      }
    }, 500);

    return () => window.clearTimeout(timer);
  }, [pickupText, gpsLocation]);

  useEffect(() => {
    if (!dropEditingRef.current) return;
    const q = dropText.trim();
    if (q.length < 3) {
      setDropResults([]);
      return;
    }

    const timer = window.setTimeout(async () => {
      setGeocodingField('drop');
      const {results, failed} = await geocodeAddress(q, gpsLocation);
      setGeocodingField(null);
      if (failed) {
        setGeocodeError('Address lookup unavailable — tap the map to set Drop-off.');
        setDropResults([]);
      } else {
        setGeocodeError(null);
        setDropResults(results);
      }
    }, 500);

    return () => window.clearTimeout(timer);
  }, [dropText, gpsLocation]);

  const activeBooking = useMemo(() => {
    if (!currentUser) return null;
    const live = store.bookings.find(
      (b) =>
        b.passengerId === currentUser.id &&
        (b.status === 'Requested' ||
          b.status === 'Assigned' ||
          b.status === 'Started'),
    );
    if (live) return live;
    if (completedBookingId) {
      return (
        store.bookings.find(
          (b) => b.id === completedBookingId && b.passengerId === currentUser.id,
        ) ?? null
      );
    }
    return null;
  }, [store.bookings, currentUser, completedBookingId]);

  useEffect(() => {
    if (
      activeBooking &&
      (activeBooking.status === 'Requested' ||
        activeBooking.status === 'Assigned' ||
        activeBooking.status === 'Started')
    ) {
      setCompletedBookingId(activeBooking.id);
    }
  }, [activeBooking]);

  const passengerTrips = useMemo(() => {
    if (!currentUser) return [];
    return store.trips.filter((t) => t.passengerId === currentUser.id);
  }, [store.trips, currentUser]);

  const availableDrivers = useMemo(
    () => store.drivers.filter((d) => d.status === 'Available'),
    [store.drivers],
  );

  const filteredNearbyDrivers = useMemo(
    () => availableDrivers.filter((d) => d.cabType === selectedCabType),
    [availableDrivers, selectedCabType],
  );

  const estimatedDistanceKm = useMemo(() => {
    if (!drop) return null;
    return Math.max(0.2, haversineKm(pickup, drop));
  }, [pickup, drop]);

  const estimatedFare = useMemo(() => {
    if (estimatedDistanceKm === null) return null;
    return calculateFare(selectedCabType, estimatedDistanceKm);
  }, [estimatedDistanceKm, selectedCabType]);

  const handleRegisterSubmit = (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const res = registerPassenger({
      name: regName,
      email: regEmail,
      phone: regPhone,
    });
    if (!res.ok) {
      setAuthError(res.error);
      return;
    }
    setPassengerId(res.user.id);
    onNotify({
      title: `Welcome, ${res.user.name}`,
      message: 'Your passenger account is ready.',
      tone: 'success',
    });
  };

  const handleLoginSubmit = (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const res = loginPassengerByEmail(loginEmail);
    if (!res.ok) {
      setAuthError(res.error);
      return;
    }
    setPassengerId(res.user.id);
    onNotify({
      title: `Welcome back, ${res.user.name}`,
      message: 'Signed in successfully.',
      tone: 'success',
    });
  };

  const handleMapClick = async (coords: LatLng) => {
    if (activeBooking && activeBooking.status !== 'Completed' && activeBooking.status !== 'Cancelled') {
      return;
    }
    const targetMode = mapPickMode ?? 'drop';
    const fallbackLabel = `Pinned (${formatCoordsLabel(coords)})`;

    if (targetMode === 'pickup') {
      pickupEditingRef.current = false;
      setPickup({...coords, address: fallbackLabel});
      setPickupText(fallbackLabel);
      setPickupResults([]);
      const resolved = await reverseGeocode(coords);
      setPickup({...coords, address: resolved});
      setPickupText(resolved);
      if (!drop) {
        setMapPickMode('drop');
      }
    } else {
      dropEditingRef.current = false;
      setDrop({...coords, address: fallbackLabel});
      setDropText(fallbackLabel);
      setDropResults([]);
      const resolved = await reverseGeocode(coords);
      setDrop({...coords, address: resolved});
      setDropText(resolved);
    }
  };

  const handleBookCab = () => {
    if (!currentUser) return;
    if (!drop) {
      onNotify({
        title: 'Destination required',
        message: 'Enter a drop-off address or tap the map to set "To".',
        tone: 'warning',
      });
      setMapPickMode('drop');
      return;
    }

    const res = createBooking({
      passengerId: currentUser.id,
      cabType: selectedCabType,
      pickup,
      drop,
    });

    if (!res.ok) {
      onNotify({
        title: 'Booking notice',
        message: res.error,
        tone: 'warning',
      });
      return;
    }

    setCompletedBookingId(res.booking.id);
    onNotify({
      title: 'Cab Requested',
      message: `${selectedCabType} ride request sent to dispatch.`,
      tone: 'info',
    });
  };

  const handleCancelBooking = (id: string) => {
    if (!currentUser) return;
    const res = cancelPassengerBooking(id, currentUser.id);
    if (!res.ok) {
      onNotify({title: 'Cannot cancel', message: res.error, tone: 'warning'});
      return;
    }
    setCompletedBookingId(null);
    onNotify({
      title: 'Request Cancelled',
      message: 'Your ride request was cancelled.',
      tone: 'info',
    });
  };

  const handleDoneCompleted = () => {
    setCompletedBookingId(null);
    setDrop(null);
    setDropText('');
    setMapPickMode('drop');
  };

  const handleLogout = () => {
    logoutPassenger();
    setPassengerId(null);
    setCompletedBookingId(null);
    setActiveTab('ride');
  };

  const assignedDriver = useMemo(() => {
    if (!activeBooking?.driverId) return undefined;
    return store.drivers.find((d) => d.id === activeBooking.driverId);
  }, [activeBooking, store.drivers]);

  const mapDrivers = useMemo(() => {
    if (activeBooking) {
      return assignedDriver ? [assignedDriver] : [];
    }
    return filteredNearbyDrivers;
  }, [activeBooking, assignedDriver, filteredNearbyDrivers]);

  const mapPickup = activeBooking ? activeBooking.pickup : pickup;
  const mapDrop = activeBooking ? activeBooking.drop : drop;

  const mapRouteLine = useMemo(() => {
    if (activeBooking) {
      if (activeBooking.status === 'Assigned' && assignedDriver) {
        return [assignedDriver.location, activeBooking.pickup, activeBooking.drop];
      }
      return [activeBooking.pickup, activeBooking.drop];
    }
    if (drop) {
      return [pickup, drop];
    }
    return undefined;
  }, [activeBooking, assignedDriver, pickup, drop]);

  const mapFitPoints = useMemo(() => {
    if (activeBooking) {
      const pts: LatLng[] = [activeBooking.pickup, activeBooking.drop];
      if (assignedDriver) pts.push(assignedDriver.location);
      return pts;
    }
    if (drop) {
      return [pickup, drop];
    }
    return undefined;
  }, [activeBooking, assignedDriver, pickup, drop]);

  return (
    <div className="w-full max-w-[420px] mx-auto bg-[#090D16] rounded-[34px] border-2 border-yellow-400/40 shadow-[0_0_50px_rgba(250,204,21,0.16),0_24px_60px_rgba(0,0,0,0.65)] overflow-hidden flex flex-col min-h-[720px] max-h-[860px]">
      {showSplash ? (
        <Splash
          subtitle="Passenger App"
          onComplete={() => setShowSplash(false)}
        />
      ) : !currentUser ? (
        /* ---------- AUTH SCREEN ---------- */
        <div className="flex-1 flex flex-col bg-[#090D16] text-white overflow-y-auto">
          <div
            className="px-6 pt-8 pb-7 rounded-b-3xl border-b border-white/10"
            style={{
              backgroundImage:
                'linear-gradient(135deg, rgba(250,204,21,0.16), rgba(34,211,238,0.12))',
            }}>
            <div className="flex items-center gap-3">
              <TaxiLogoMark size={44} />
              <div>
                <h1 className="text-xl font-extrabold tracking-tight text-white">
                  Namaste Taxis
                </h1>
                <p className="text-xs text-cyan-300 font-semibold">
                  Passenger Sign In &amp; Registration
                </p>
              </div>
            </div>
          </div>

          <div className="p-6 flex-1 flex flex-col">
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#11192C] border border-white/10 rounded-xl mb-5">
              <button
                type="button"
                onClick={() => {
                  setAuthTab('register');
                  setAuthError(null);
                }}
                className={`py-2.5 text-xs font-bold rounded-lg transition-colors min-h-[40px] ${
                  authTab === 'register'
                    ? 'bg-yellow-400 text-slate-950 shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}>
                New Passenger
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthTab('login');
                  setAuthError(null);
                }}
                className={`py-2.5 text-xs font-bold rounded-lg transition-colors min-h-[40px] ${
                  authTab === 'login'
                    ? 'bg-cyan-400 text-slate-950 shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}>
                Returning User
              </button>
            </div>

            {authError && (
              <div className="mb-4 rounded-xl bg-rose-500/15 border border-rose-400/40 px-3.5 py-2.5 text-xs text-rose-200 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
                <span>{authError}</span>
              </div>
            )}

            {authTab === 'register' ? (
              <form onSubmit={handleRegisterSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="e.g. Ali Hassan"
                    className="w-full px-3.5 py-3 text-sm text-white placeholder:text-slate-500 bg-[#11192C] rounded-xl border border-white/15 focus:outline-none focus:ring-2 focus:ring-yellow-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="ali@example.com"
                    className="w-full px-3.5 py-3 text-sm text-white placeholder:text-slate-500 bg-[#11192C] rounded-xl border border-white/15 focus:outline-none focus:ring-2 focus:ring-yellow-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Mobile Number
                  </label>
                  <input
                    type="tel"
                    required
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    placeholder="+92 300 1234567"
                    className="w-full px-3.5 py-3 text-sm text-white placeholder:text-slate-500 bg-[#11192C] rounded-xl border border-white/15 focus:outline-none focus:ring-2 focus:ring-yellow-400"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-yellow-400 via-amber-300 to-cyan-400 hover:brightness-105 text-slate-950 font-extrabold text-sm transition-all shadow-[0_0_24px_rgba(250,204,21,0.3)]">
                  Create Account &amp; Continue
                </button>
              </form>
            ) : (
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Registered Email
                  </label>
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="sana@namaste.pk"
                    className="w-full px-3.5 py-3 text-sm text-white placeholder:text-slate-500 bg-[#11192C] rounded-xl border border-white/15 focus:outline-none focus:ring-2 focus:ring-cyan-400"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-cyan-400 to-indigo-400 hover:brightness-105 text-slate-950 font-extrabold text-sm transition-all shadow-[0_0_24px_rgba(34,211,238,0.28)]">
                  Sign In
                </button>
              </form>
            )}

            <div className="mt-auto pt-6">
              <div className="rounded-2xl bg-[#11192C] border border-white/10 p-3.5 text-xs text-slate-300 space-y-2">
                <p className="font-semibold text-yellow-300">
                  Demo Returning Passenger
                </p>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-num text-cyan-300">
                    sana@namaste.pk
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab('login');
                      setLoginEmail('sana@namaste.pk');
                      setAuthError(null);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 hover:bg-white/20 text-xs font-semibold text-white">
                    Use Demo
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* ---------- MAIN PASSENGER APP ---------- */
        <>
          <header className="bg-[#0B1120] border-b border-white/10 text-white px-4 py-3 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <TaxiLogoMark size={32} />
              <div className="min-w-0">
                <p className="text-sm font-bold leading-tight truncate text-white">
                  Namaste Taxis
                </p>
                <p className="text-[11px] text-cyan-300 truncate">
                  {currentUser.name}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              title="Sign out"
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
                    Your Ride History
                  </h2>
                  <span className="text-xs text-cyan-300 font-mono-num">
                    {passengerTrips.length} trips
                  </span>
                </div>

                {passengerTrips.length === 0 ? (
                  <div className="rounded-2xl bg-[#11192C] border border-white/10 p-8 text-center">
                    <History className="w-8 h-8 text-slate-500 mx-auto mb-2" />
                    <p className="text-sm font-semibold text-white">
                      No completed rides yet
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      Book your first cab from the Ride tab.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {passengerTrips.map((trip) => (
                      <div
                        key={trip.id}
                        className="rounded-2xl bg-[#11192C] border border-white/10 p-3.5 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-white">
                            {trip.cabType} ·{' '}
                            <span className="text-cyan-300 font-mono-num">
                              {trip.vehicleNumber}
                            </span>
                          </span>
                          <StatusBadge status={trip.status} compact />
                        </div>
                        <div className="text-xs text-slate-300 space-y-1">
                          <p className="truncate">From: {trip.pickupAddress}</p>
                          <p className="truncate">To: {trip.dropAddress}</p>
                        </div>
                        <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-mono-num">
                            {formatDistance(trip.distanceKm)} ·{' '}
                            {new Date(trip.completedAt).toLocaleDateString()}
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
              /* ---------- RIDE TAB ---------- */
              <div className="space-y-3.5">
                {gpsNotice && (
                  <div className="rounded-xl bg-amber-400/15 border border-amber-400/40 px-3 py-2 text-xs text-amber-200 flex items-center justify-between gap-2">
                    <span>{gpsNotice}</span>
                    <button
                      type="button"
                      onClick={() => detectGps(true)}
                      className="font-bold text-yellow-300 underline shrink-0">
                      Retry GPS
                    </button>
                  </div>
                )}

                {/* Map */}
                <div className="relative">
                  <MapView
                    center={gpsLocation}
                    zoom={14}
                    className="h-56 w-full"
                    userLocation={gpsLocation}
                    pickup={mapPickup}
                    drop={mapDrop}
                    drivers={mapDrivers}
                    routeLine={mapRouteLine}
                    fitPoints={mapFitPoints}
                    recenterSignal={recenterSignal}
                    onMapClick={activeBooking ? undefined : handleMapClick}
                    interactiveHint={
                      activeBooking
                        ? null
                        : mapPickMode === 'pickup'
                          ? 'Tap map to set Pickup (P)'
                          : mapPickMode === 'drop'
                            ? 'Tap map to set Drop-off (D)'
                            : null
                    }
                  />
                  <button
                    type="button"
                    onClick={() => detectGps(!activeBooking)}
                    title="Center on GPS"
                    className="absolute top-3 right-3 z-[500] w-10 h-10 rounded-xl bg-[#090D16]/90 border border-cyan-400/40 shadow-lg flex items-center justify-center text-cyan-300 hover:text-yellow-300">
                    <Crosshair className="w-4 h-4" />
                  </button>
                </div>

                {activeBooking ? (
                  <BookingStatusView
                    booking={activeBooking}
                    assignedDriver={assignedDriver}
                    onCancel={handleCancelBooking}
                    onDone={handleDoneCompleted}
                  />
                ) : (
                  /* ---------- LOCATION INPUTS & BOOKING FORM ---------- */
                  <div className="space-y-3.5">
                    {geocodeError && (
                      <div className="rounded-xl bg-amber-400/15 border border-amber-400/40 px-3 py-2 text-xs text-amber-200">
                        {geocodeError}
                      </div>
                    )}

                    <div className="rounded-2xl bg-[#11192C] border border-white/10 p-3.5 space-y-3">
                      {/* FROM input */}
                      <div className="relative">
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-[11px] font-semibold text-slate-300 flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-yellow-400" />
                            <span>From (Pickup)</span>
                          </label>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => detectGps(true)}
                              className="text-[11px] font-semibold text-cyan-300 hover:text-cyan-200">
                              Use GPS
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setMapPickMode((m) =>
                                  m === 'pickup' ? null : 'pickup',
                                )
                              }
                              className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                                mapPickMode === 'pickup'
                                  ? 'bg-yellow-400 text-slate-950'
                                  : 'text-slate-300 hover:bg-white/10'
                              }`}>
                              {mapPickMode === 'pickup'
                                ? 'Picking on map'
                                : 'Tap map'}
                            </button>
                          </div>
                        </div>

                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            value={pickupText}
                            onChange={(e) => {
                              pickupEditingRef.current = true;
                              setPickupText(e.target.value);
                            }}
                            placeholder="Search pickup or tap map..."
                            className="w-full pl-8 pr-3 py-2.5 text-xs font-medium text-white placeholder:text-slate-500 bg-[#0B1120] border border-white/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-yellow-400"
                          />
                        </div>

                        {geocodingField === 'pickup' && (
                          <p className="text-[11px] text-cyan-300 mt-1">
                            Searching places...
                          </p>
                        )}

                        {pickupResults.length > 0 && (
                          <div className="mt-1 rounded-xl border border-white/15 bg-[#0B1120] shadow-xl divide-y divide-white/10 max-h-36 overflow-y-auto">
                            {pickupResults.map((res, idx) => (
                              <button
                                key={`${res.lat}-${idx}`}
                                type="button"
                                onClick={() => {
                                  pickupEditingRef.current = false;
                                  setPickup({
                                    lat: res.lat,
                                    lng: res.lng,
                                    address: res.shortName,
                                  });
                                  setPickupText(res.shortName);
                                  setPickupResults([]);
                                  setRecenterSignal((s) => s + 1);
                                }}
                                className="w-full text-left px-3 py-2 text-xs text-slate-200 hover:bg-white/10 truncate">
                                {res.displayName}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* TO input */}
                      <div className="relative">
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-[11px] font-semibold text-slate-300 flex items-center gap-1">
                            <Navigation className="w-3.5 h-3.5 text-purple-400" />
                            <span>To (Destination)</span>
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              setMapPickMode((m) =>
                                m === 'drop' ? null : 'drop',
                              )
                            }
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                              mapPickMode === 'drop'
                                ? 'bg-purple-500 text-white'
                                : 'text-slate-300 hover:bg-white/10'
                            }`}>
                            {mapPickMode === 'drop'
                              ? 'Tap map to set'
                              : 'Tap map'}
                          </button>
                        </div>

                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            value={dropText}
                            onChange={(e) => {
                              dropEditingRef.current = true;
                              setDropText(e.target.value);
                            }}
                            placeholder="Type destination or tap map..."
                            className="w-full pl-8 pr-3 py-2.5 text-xs font-medium text-white placeholder:text-slate-500 bg-[#0B1120] border border-white/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-400"
                          />
                        </div>

                        {geocodingField === 'drop' && (
                          <p className="text-[11px] text-cyan-300 mt-1">
                            Searching destinations...
                          </p>
                        )}

                        {dropResults.length > 0 && (
                          <div className="mt-1 rounded-xl border border-white/15 bg-[#0B1120] shadow-xl divide-y divide-white/10 max-h-36 overflow-y-auto">
                            {dropResults.map((res, idx) => (
                              <button
                                key={`${res.lat}-${idx}`}
                                type="button"
                                onClick={() => {
                                  dropEditingRef.current = false;
                                  setDrop({
                                    lat: res.lat,
                                    lng: res.lng,
                                    address: res.shortName,
                                  });
                                  setDropText(res.shortName);
                                  setDropResults([]);
                                  setRecenterSignal((s) => s + 1);
                                }}
                                className="w-full text-left px-3 py-2 text-xs text-slate-200 hover:bg-white/10 truncate">
                                {res.displayName}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Cab Type Selector */}
                    <CabTypeSelector
                      selected={selectedCabType}
                      onSelect={setSelectedCabType}
                      availableDrivers={availableDrivers}
                      pickupPoint={pickup}
                    />

                    {/* Fare Estimate Bar */}
                    {estimatedDistanceKm !== null && estimatedFare !== null ? (
                      <div className="rounded-2xl bg-[#11192C] border border-cyan-400/30 px-4 py-3 flex items-center justify-between">
                        <div>
                          <p className="text-[11px] text-slate-400">
                            Estimated Distance
                          </p>
                          <p className="text-sm font-bold text-cyan-300 font-mono-num">
                            {formatDistance(estimatedDistanceKm)}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-[11px] text-slate-400">
                            Est. Fare ({selectedCabType})
                          </p>
                          <p className="text-base font-extrabold text-yellow-300 font-mono-num">
                            {formatCurrency(estimatedFare)}
                          </p>
                          <p className="text-[10px] text-slate-400 font-mono-num">
                            Base {formatCurrency(CAB_RATES[selectedCabType].baseFare)} +{' '}
                            {formatCurrency(CAB_RATES[selectedCabType].perKmRate)}/km
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-2xl bg-[#11192C] border border-white/10 px-4 py-2.5 text-xs text-slate-300 text-center">
                        Select a destination above or tap anywhere on the map to see fare.
                      </div>
                    )}

                    {/* Book CTA */}
                    <button
                      type="button"
                      onClick={handleBookCab}
                      disabled={!drop}
                      className="w-full min-h-[50px] rounded-2xl bg-gradient-to-r from-yellow-400 via-amber-300 to-cyan-400 hover:brightness-105 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500 text-slate-950 font-extrabold text-sm transition-all shadow-[0_0_24px_rgba(250,204,21,0.28)] disabled:shadow-none flex items-center justify-center">
                      {drop
                        ? `Book ${selectedCabType} Cab · ${formatCurrency(estimatedFare ?? 0)}`
                        : 'Set Destination to Book'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </main>

          {/* Bottom Tab Bar */}
          <nav className="bg-[#0B1120] border-t border-white/10 grid grid-cols-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('ride')}
              className={`min-h-[54px] flex flex-col items-center justify-center gap-0.5 text-xs font-semibold transition-colors ${
                activeTab === 'ride'
                  ? 'text-yellow-300 bg-yellow-400/10'
                  : 'text-slate-400 hover:text-white'
              }`}>
              <UserIcon className="w-4 h-4" />
              <span>Book Ride</span>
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
              <span>My Rides ({passengerTrips.length})</span>
            </button>
          </nav>
        </>
      )}
    </div>
  );
}
