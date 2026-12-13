import {useEffect, useState} from 'react';
import {
  AppNotification,
  Booking,
  CabType,
  Driver,
  DriverStatus,
  LatLng,
  LocationPoint,
  NotificationTargetRole,
  StoreState,
  Trip,
  User,
} from '../types';
import {calculateFare, DEFAULT_CENTER, haversineKm} from './geo';

const STORAGE_KEY = 'namaste_taxis_store_v2';
const CHANNEL_NAME = 'namaste_taxis_sync_v2';

const SESSION_KEYS = {
  passenger: 'namaste_taxis_passenger_session_v1',
  driver: 'namaste_taxis_driver_session_v1',
  admin: 'namaste_taxis_admin_session_v1',
} as const;

export const ADMIN_CREDENTIALS = {
  username: 'admin',
  password: 'admin123',
} as const;

const DRIVER_OFFSETS: LatLng[] = [
  {lat: 0.0085, lng: 0.0072},
  {lat: -0.0068, lng: 0.0114},
  {lat: 0.0112, lng: -0.0094},
  {lat: -0.0096, lng: -0.0078},
  {lat: 0.0044, lng: 0.0155},
  {lat: -0.0132, lng: 0.0031},
];

function createSeedDrivers(center: LatLng): Driver[] {
  const specs: Array<Omit<Driver, 'location'>> = [
    {
      id: 'drv-1',
      username: 'driver1',
      password: 'pass123',
      name: 'Bilal Ahmed',
      phone: '+92 300 2418801',
      cabType: 'Classic',
      vehicleNumber: 'KHI-4821',
      status: 'Available',
    },
    {
      id: 'drv-2',
      username: 'driver2',
      password: 'pass123',
      name: 'Muhammad Abdullah',
      phone: '+92 321 9103342',
      cabType: 'Classic',
      vehicleNumber: 'KHI-7390',
      status: 'Available',
    },
    {
      id: 'drv-3',
      username: 'driver3',
      password: 'pass123',
      name: 'Ghulam Abbas',
      phone: '+92 333 5581209',
      cabType: 'Blu',
      vehicleNumber: 'BLU-1042',
      status: 'Available',
    },
    {
      id: 'drv-4',
      username: 'driver4',
      password: 'pass123',
      name: 'Abdul Wasay',
      phone: '+92 301 7749210',
      cabType: 'Blu',
      vehicleNumber: 'BLU-8834',
      status: 'Available',
    },
    {
      id: 'drv-5',
      username: 'driver5',
      password: 'pass123',
      name: 'Bilal Kumar',
      phone: '+92 345 6620194',
      cabType: 'Deluxe',
      vehicleNumber: 'DLX-0097',
      status: 'Available',
    },
    {
      id: 'drv-6',
      username: 'driver6',
      password: 'pass123',
      name: 'Uzair Ahmed',
      phone: '+92 312 4409823',
      cabType: 'Deluxe',
      vehicleNumber: 'DLX-5518',
      status: 'Available',
    },
  ];

  return specs.map((spec, idx) => ({
    ...spec,
    location: {
      lat: center.lat + DRIVER_OFFSETS[idx].lat,
      lng: center.lng + DRIVER_OFFSETS[idx].lng,
    },
  }));
}

function createInitialState(): StoreState {
  const now = Date.now();
  const sampleStarted = new Date(now - 95 * 60 * 1000).toISOString();
  const sampleCompleted = new Date(now - 72 * 60 * 1000).toISOString();

  const seedUser: User = {
    id: 'usr-demo-1',
    name: 'Sana Khan',
    email: 'sana@namaste.pk',
    phone: '+92 300 1122334',
    createdAt: new Date(now - 86400 * 1000).toISOString(),
  };

  const seedTrip: Trip = {
    id: 'trp-seed-1',
    bookingId: 'bkg-seed-1',
    passengerId: seedUser.id,
    passengerName: seedUser.name,
    passengerPhone: seedUser.phone,
    driverId: 'drv-1',
    driverName: 'Bilal Ahmed',
    vehicleNumber: 'KHI-4821',
    cabType: 'Classic',
    pickupAddress: 'Saddar Town, Karachi',
    dropAddress: 'Clifton Block 5, Karachi',
    distanceKm: 5.4,
    fareAmount: calculateFare('Classic', 5.4),
    status: 'Completed',
    startedAt: sampleStarted,
    completedAt: sampleCompleted,
    paymentMethod: 'CASH',
  };

  return {
    users: [seedUser],
    drivers: createSeedDrivers(DEFAULT_CENTER),
    bookings: [],
    trips: [seedTrip],
    notifications: [],
    anchoredCenter: DEFAULT_CENTER,
    lastTickAt: now,
  };
}

let memoryFallbackStore: string | null = null;
const memorySessionFallback: Record<string, string | null> = {};

function safeGetItem(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return key === STORAGE_KEY
      ? memoryFallbackStore
      : (memorySessionFallback[key] ?? null);
  }
}

function safeSetItem(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    if (key === STORAGE_KEY) {
      memoryFallbackStore = value;
    } else {
      memorySessionFallback[key] = value;
    }
  }
}

function safeRemoveItem(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    if (key === STORAGE_KEY) {
      memoryFallbackStore = null;
    } else {
      memorySessionFallback[key] = null;
    }
  }
}

function loadState(): StoreState {
  const raw = safeGetItem(STORAGE_KEY);
  if (!raw) {
    const initial = createInitialState();
    safeSetItem(STORAGE_KEY, JSON.stringify(initial));
    return initial;
  }
  try {
    const parsed = JSON.parse(raw) as Partial<StoreState>;
    if (!parsed || !Array.isArray(parsed.drivers) || !Array.isArray(parsed.users)) {
      const initial = createInitialState();
      safeSetItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    return {
      users: parsed.users ?? [],
      drivers: parsed.drivers ?? createSeedDrivers(DEFAULT_CENTER),
      bookings: parsed.bookings ?? [],
      trips: parsed.trips ?? [],
      notifications: parsed.notifications ?? [],
      anchoredCenter: parsed.anchoredCenter ?? DEFAULT_CENTER,
      lastTickAt: parsed.lastTickAt ?? Date.now(),
    };
  } catch {
    const initial = createInitialState();
    safeSetItem(STORAGE_KEY, JSON.stringify(initial));
    return initial;
  }
}

let currentState: StoreState = loadState();
const listeners = new Set<() => void>();

let broadcastChannel: BroadcastChannel | null = null;
try {
  if (typeof BroadcastChannel !== 'undefined') {
    broadcastChannel = new BroadcastChannel(CHANNEL_NAME);
  }
} catch {
  broadcastChannel = null;
}

function emitLocalListeners() {
  listeners.forEach((listener) => listener());
}

function commitState(next: StoreState, broadcast = true) {
  currentState = next;
  const serialized = JSON.stringify(next);
  safeSetItem(STORAGE_KEY, serialized);
  emitLocalListeners();
  if (broadcast && broadcastChannel) {
    try {
      broadcastChannel.postMessage({type: 'STATE_SYNC', state: next});
    } catch {
      // Ignore postMessage serialization edge cases
    }
  }
}

if (broadcastChannel) {
  broadcastChannel.onmessage = (event) => {
    const payload = event.data as {type?: string; state?: StoreState} | null;
    if (payload?.type === 'STATE_SYNC' && payload.state) {
      currentState = payload.state;
      emitLocalListeners();
    }
  };
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY && event.newValue) {
      try {
        const parsed = JSON.parse(event.newValue) as StoreState;
        currentState = parsed;
        emitLocalListeners();
      } catch {
        // Ignore malformed cross-tab payload
      }
    }
  });
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function addNotificationToList(
  notifications: AppNotification[],
  payload: Omit<AppNotification, 'id' | 'createdAt' | 'dismissedBy'>,
): AppNotification[] {
  const item: AppNotification = {
    ...payload,
    id: makeId('ntf'),
    createdAt: new Date().toISOString(),
    dismissedBy: [],
  };
  return [item, ...notifications].slice(0, 40);
}

// Keep nearby driver movement smooth and conflict-free across multiple open tabs
let movementTimerId: number | null = null;

function ensureDriverMovementLoop() {
  if (typeof window === 'undefined' || movementTimerId !== null) {
    return;
  }
  movementTimerId = window.setInterval(() => {
    const now = Date.now();
    // Re-read fresh state to stay coordinated across tabs
    const latest = loadState();
    if (now - latest.lastTickAt < 2700) {
      return;
    }

    const activeDriverIds = new Set(
      latest.bookings
        .filter((b) => b.status === 'Assigned' || b.status === 'Started')
        .map((b) => b.driverId)
        .filter((id): id is string => Boolean(id)),
    );

    let changed = false;
    const nextDrivers = latest.drivers.map((driver) => {
      if (driver.status !== 'Available' || activeDriverIds.has(driver.id)) {
        return driver;
      }
      changed = true;
      const stepLat = (Math.random() - 0.5) * 0.0014;
      const stepLng = (Math.random() - 0.5) * 0.0014;
      let nextLoc = {
        lat: driver.location.lat + stepLat,
        lng: driver.location.lng + stepLng,
      };

      // Gently pull driver back toward anchoredCenter if beyond 3.5 km
      const distFromAnchor = haversineKm(nextLoc, latest.anchoredCenter);
      if (distFromAnchor > 3.5) {
        nextLoc = {
          lat:
            nextLoc.lat +
            (latest.anchoredCenter.lat - nextLoc.lat) * 0.25,
          lng:
            nextLoc.lng +
            (latest.anchoredCenter.lng - nextLoc.lng) * 0.25,
        };
      }
      return {
        ...driver,
        location: nextLoc,
      };
    });

    if (changed) {
      commitState({
        ...latest,
        drivers: nextDrivers,
        lastTickAt: now,
      });
    }
  }, 3000);
}

// ---------- Store Actions ----------

export function getStoreSnapshot(): StoreState {
  return currentState;
}

export function reanchorIdleDriversNear(center: LatLng): void {
  const latest = loadState();
  const dist = haversineKm(latest.anchoredCenter, center);
  if (dist < 10) {
    return;
  }

  const busyDriverIds = new Set(
    latest.bookings
      .filter((b) => b.status === 'Assigned' || b.status === 'Started')
      .map((b) => b.driverId)
      .filter((id): id is string => Boolean(id)),
  );

  const nextDrivers = latest.drivers.map((driver, idx) => {
    if (busyDriverIds.has(driver.id)) {
      return driver;
    }
    const offset = DRIVER_OFFSETS[idx % DRIVER_OFFSETS.length];
    return {
      ...driver,
      location: {
        lat: center.lat + offset.lat,
        lng: center.lng + offset.lng,
      },
    };
  });

  commitState({
    ...latest,
    drivers: nextDrivers,
    anchoredCenter: center,
    lastTickAt: Date.now(),
  });
}

export function registerPassenger(input: {
  name: string;
  email: string;
  phone: string;
}): {ok: true; user: User} | {ok: false; error: string} {
  const latest = loadState();
  const cleanEmail = input.email.trim().toLowerCase();
  const cleanName = input.name.trim();
  const cleanPhone = input.phone.trim();

  if (!cleanName || cleanName.length < 2) {
    return {ok: false, error: 'Please enter your full name (at least 2 characters).'};
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return {ok: false, error: 'Please enter a valid email address.'};
  }
  const digits = cleanPhone.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) {
    return {ok: false, error: 'Please enter a valid mobile number (7–15 digits).'};
  }

  const existing = latest.users.find(
    (u) => u.email.toLowerCase() === cleanEmail,
  );
  if (existing) {
    return {
      ok: false,
      error: 'An account with this email already exists. Please use Sign In instead.',
    };
  }

  const user: User = {
    id: makeId('usr'),
    name: cleanName,
    email: cleanEmail,
    phone: cleanPhone,
    createdAt: new Date().toISOString(),
  };

  commitState({
    ...latest,
    users: [user, ...latest.users],
  });
  safeSetItem(SESSION_KEYS.passenger, user.id);

  return {ok: true, user};
}

export function loginPassengerByEmail(
  email: string,
): {ok: true; user: User} | {ok: false; error: string} {
  const latest = loadState();
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) {
    return {ok: false, error: 'Please enter your registered email address.'};
  }
  const user = latest.users.find((u) => u.email.toLowerCase() === cleanEmail);
  if (!user) {
    return {
      ok: false,
      error: 'No passenger found with that email. Please register first.',
    };
  }
  safeSetItem(SESSION_KEYS.passenger, user.id);
  return {ok: true, user};
}

export function getSavedPassengerId(): string | null {
  return safeGetItem(SESSION_KEYS.passenger);
}

export function logoutPassenger(): void {
  safeRemoveItem(SESSION_KEYS.passenger);
}

export function loginDriver(
  username: string,
  password: string,
): {ok: true; driver: Driver} | {ok: false; error: string} {
  const latest = loadState();
  const cleanUser = username.trim().toLowerCase();
  const driver = latest.drivers.find(
    (d) =>
      d.username.toLowerCase() === cleanUser && d.password === password,
  );
  if (!driver) {
    return {ok: false, error: 'Invalid driver username or password.'};
  }
  safeSetItem(SESSION_KEYS.driver, driver.id);
  return {ok: true, driver};
}

export function getSavedDriverId(): string | null {
  return safeGetItem(SESSION_KEYS.driver);
}

export function logoutDriver(): void {
  safeRemoveItem(SESSION_KEYS.driver);
}

export function loginAdmin(
  username: string,
  password: string,
): {ok: true} | {ok: false; error: string} {
  if (
    username.trim() === ADMIN_CREDENTIALS.username &&
    password === ADMIN_CREDENTIALS.password
  ) {
    safeSetItem(SESSION_KEYS.admin, 'true');
    return {ok: true};
  }
  return {ok: false, error: 'Invalid admin credentials.'};
}

export function isAdminSessionActive(): boolean {
  return safeGetItem(SESSION_KEYS.admin) === 'true';
}

export function logoutAdmin(): void {
  safeRemoveItem(SESSION_KEYS.admin);
}

export function createBooking(input: {
  passengerId: string;
  cabType: CabType;
  pickup: LocationPoint;
  drop: LocationPoint;
}): {ok: true; booking: Booking} | {ok: false; error: string} {
  const latest = loadState();
  const user = latest.users.find((u) => u.id === input.passengerId);
  if (!user) {
    return {ok: false, error: 'Passenger session not found. Please sign in again.'};
  }

  const activeBooking = latest.bookings.find(
    (b) =>
      b.passengerId === user.id &&
      (b.status === 'Requested' ||
        b.status === 'Assigned' ||
        b.status === 'Started'),
  );
  if (activeBooking) {
    return {
      ok: false,
      error: 'You already have an active booking in progress.',
    };
  }

  const distanceKm = Math.max(
    0.2,
    haversineKm(input.pickup, input.drop),
  );
  const estimatedFare = calculateFare(input.cabType, distanceKm);

  const booking: Booking = {
    id: makeId('bkg'),
    passengerId: user.id,
    passengerName: user.name,
    passengerPhone: user.phone,
    cabType: input.cabType,
    pickup: input.pickup,
    drop: input.drop,
    estimatedDistanceKm: Number(distanceKm.toFixed(2)),
    estimatedFare,
    status: 'Requested',
    requestedAt: new Date().toISOString(),
    paymentMethod: 'CASH',
  };

  const notifications = addNotificationToList(latest.notifications, {
    targetRole: 'admin',
    title: 'New Ride Request',
    message: `${user.name} requested a ${input.cabType} cab (${booking.estimatedDistanceKm} km).`,
    tone: 'info',
  });

  commitState({
    ...latest,
    bookings: [booking, ...latest.bookings],
    notifications,
  });

  return {ok: true, booking};
}

export function cancelPassengerBooking(
  bookingId: string,
  passengerId: string,
): {ok: true} | {ok: false; error: string} {
  const latest = loadState();
  const booking = latest.bookings.find(
    (b) => b.id === bookingId && b.passengerId === passengerId,
  );
  if (!booking) {
    return {ok: false, error: 'Booking not found.'};
  }
  if (booking.status !== 'Requested') {
    return {
      ok: false,
      error: 'Cannot cancel once a driver has already been assigned or started the trip.',
    };
  }

  const nextBookings = latest.bookings.map((b) =>
    b.id === bookingId ? {...b, status: 'Cancelled' as const} : b,
  );

  const notifications = addNotificationToList(latest.notifications, {
    targetRole: 'admin',
    title: 'Request Cancelled',
    message: `${booking.passengerName} cancelled their ${booking.cabType} request.`,
    tone: 'warning',
  });

  commitState({
    ...latest,
    bookings: nextBookings,
    notifications,
  });

  return {ok: true};
}

export function assignDriverToBooking(
  bookingId: string,
  driverId: string,
): {ok: true; booking: Booking} | {ok: false; error: string} {
  const latest = loadState();
  const booking = latest.bookings.find((b) => b.id === bookingId);
  if (!booking) {
    return {ok: false, error: 'Booking request no longer exists.'};
  }
  if (booking.status !== 'Requested') {
    return {
      ok: false,
      error: `Booking is already ${booking.status}. Refreshing dispatch queue.`,
    };
  }

  const driver = latest.drivers.find((d) => d.id === driverId);
  if (!driver) {
    return {ok: false, error: 'Driver not found.'};
  }
  if (driver.status !== 'Available') {
    return {ok: false, error: `${driver.name} is currently Not available.`};
  }

  const driverBusy = latest.bookings.some(
    (b) =>
      b.driverId === driver.id &&
      (b.status === 'Assigned' || b.status === 'Started'),
  );
  if (driverBusy) {
    return {
      ok: false,
      error: `${driver.name} is already assigned to another active ride.`,
    };
  }

  const updatedBooking: Booking = {
    ...booking,
    status: 'Assigned',
    driverId: driver.id,
    driverName: driver.name,
    driverPhone: driver.phone,
    vehicleNumber: driver.vehicleNumber,
    assignedAt: new Date().toISOString(),
  };

  let notifications = addNotificationToList(latest.notifications, {
    targetRole: 'driver',
    targetId: driver.id,
    title: 'New Trip Assigned',
    message: `Pickup ${booking.passengerName} at ${booking.pickup.address}.`,
    tone: 'success',
  });

  notifications = addNotificationToList(notifications, {
    targetRole: 'passenger',
    targetId: booking.passengerId,
    title: 'Driver Assigned',
    message: `${driver.name} (${driver.vehicleNumber} · ${driver.cabType}) is on the way.`,
    tone: 'success',
  });

  commitState({
    ...latest,
    bookings: latest.bookings.map((b) =>
      b.id === bookingId ? updatedBooking : b,
    ),
    notifications,
  });

  return {ok: true, booking: updatedBooking};
}

export function setDriverAvailability(
  driverId: string,
  nextStatus: DriverStatus,
): {ok: true; unassignedBookingId?: string} | {ok: false; error: string} {
  const latest = loadState();
  const driver = latest.drivers.find((d) => d.id === driverId);
  if (!driver) {
    return {ok: false, error: 'Driver account not found.'};
  }

  const activeStarted = latest.bookings.find(
    (b) => b.driverId === driverId && b.status === 'Started',
  );
  if (activeStarted && nextStatus === 'Not available') {
    return {
      ok: false,
      error: 'Complete the active trip before switching to Not available.',
    };
  }

  // Handle edge case: driver goes Not available while Assigned (before trip starts)
  const assignedBooking = latest.bookings.find(
    (b) => b.driverId === driverId && b.status === 'Assigned',
  );

  let nextBookings = latest.bookings;
  let nextNotifications = latest.notifications;
  let unassignedBookingId: string | undefined;

  if (assignedBooking && nextStatus === 'Not available') {
    unassignedBookingId = assignedBooking.id;
    nextBookings = latest.bookings.map((b) =>
      b.id === assignedBooking.id
        ? {
            ...b,
            status: 'Requested' as const,
            driverId: undefined,
            driverName: undefined,
            driverPhone: undefined,
            vehicleNumber: undefined,
            assignedAt: undefined,
          }
        : b,
    );

    nextNotifications = addNotificationToList(nextNotifications, {
      targetRole: 'passenger',
      targetId: assignedBooking.passengerId,
      title: 'Reassigning Your Cab',
      message: `${driver.name} went offline. Dispatch is assigning a new driver.`,
      tone: 'warning',
    });

    nextNotifications = addNotificationToList(nextNotifications, {
      targetRole: 'admin',
      title: 'Driver Went Offline',
      message: `${driver.name} went Not available. Booking for ${assignedBooking.passengerName} returned to Requested.`,
      tone: 'warning',
    });
  }

  const nextDrivers = latest.drivers.map((d) =>
    d.id === driverId ? {...d, status: nextStatus} : d,
  );

  commitState({
    ...latest,
    drivers: nextDrivers,
    bookings: nextBookings,
    notifications: nextNotifications,
  });

  return {ok: true, unassignedBookingId};
}

export function updateDriverLocation(driverId: string, location: LatLng): void {
  const latest = loadState();
  const nextDrivers = latest.drivers.map((d) =>
    d.id === driverId ? {...d, location} : d,
  );
  commitState({
    ...latest,
    drivers: nextDrivers,
  });
}

export function startAssignedTrip(
  bookingId: string,
  driverId: string,
): {ok: true; booking: Booking} | {ok: false; error: string} {
  const latest = loadState();
  const booking = latest.bookings.find(
    (b) => b.id === bookingId && b.driverId === driverId,
  );
  if (!booking) {
    return {ok: false, error: 'Assigned booking not found.'};
  }
  if (booking.status !== 'Assigned') {
    return {ok: false, error: `Cannot start a booking in "${booking.status}" state.`};
  }

  const startedAt = new Date().toISOString();
  const updatedBooking: Booking = {
    ...booking,
    status: 'Started',
    startedAt,
  };

  // Snap driver near pickup when trip begins
  const nextDrivers = latest.drivers.map((d) =>
    d.id === driverId ? {...d, location: booking.pickup} : d,
  );

  const notifications = addNotificationToList(latest.notifications, {
    targetRole: 'passenger',
    targetId: booking.passengerId,
    title: 'Trip Started',
    message: `You are on your way to ${booking.drop.address}.`,
    tone: 'info',
  });

  commitState({
    ...latest,
    drivers: nextDrivers,
    bookings: latest.bookings.map((b) =>
      b.id === bookingId ? updatedBooking : b,
    ),
    notifications,
  });

  return {ok: true, booking: updatedBooking};
}

export function endActiveTrip(
  bookingId: string,
  driverId: string,
  trackedDistanceKm: number,
  finalDriverLocation?: LatLng,
): {ok: true; trip: Trip; booking: Booking} | {ok: false; error: string} {
  const latest = loadState();
  const booking = latest.bookings.find(
    (b) => b.id === bookingId && b.driverId === driverId,
  );
  if (!booking) {
    return {ok: false, error: 'Active booking not found.'};
  }
  if (booking.status !== 'Started') {
    return {ok: false, error: 'Trip has not started yet.'};
  }

  const driver = latest.drivers.find((d) => d.id === driverId);
  const safeDistance = Number(Math.max(0.2, trackedDistanceKm).toFixed(2));
  const finalFare = calculateFare(booking.cabType, safeDistance);
  const completedAt = new Date().toISOString();
  const startedAt = booking.startedAt ?? completedAt;

  const updatedBooking: Booking = {
    ...booking,
    status: 'Completed',
    completedAt,
    finalDistanceKm: safeDistance,
    finalFare,
  };

  const trip: Trip = {
    id: makeId('trp'),
    bookingId: booking.id,
    passengerId: booking.passengerId,
    passengerName: booking.passengerName,
    passengerPhone: booking.passengerPhone,
    driverId: driverId,
    driverName: booking.driverName ?? driver?.name ?? 'Driver',
    vehicleNumber: booking.vehicleNumber ?? driver?.vehicleNumber ?? 'CAB',
    cabType: booking.cabType,
    pickupAddress: booking.pickup.address,
    dropAddress: booking.drop.address,
    distanceKm: safeDistance,
    fareAmount: finalFare,
    status: 'Completed',
    startedAt,
    completedAt,
    paymentMethod: 'CASH',
  };

  // Set driver back to Available and update position to drop
  const nextDrivers = latest.drivers.map((d) =>
    d.id === driverId
      ? {
          ...d,
          status: 'Available' as const,
          location: finalDriverLocation ?? booking.drop,
        }
      : d,
  );

  let notifications = addNotificationToList(latest.notifications, {
    targetRole: 'passenger',
    targetId: booking.passengerId,
    title: 'Trip Completed',
    message: `Total fare Rs. ${finalFare} (Cash Only) for ${safeDistance.toFixed(2)} km.`,
    tone: 'success',
  });

  notifications = addNotificationToList(notifications, {
    targetRole: 'admin',
    title: 'Trip Completed',
    message: `${trip.driverName} completed ride for ${trip.passengerName} · Rs. ${finalFare}.`,
    tone: 'success',
  });

  commitState({
    ...latest,
    drivers: nextDrivers,
    bookings: latest.bookings.map((b) =>
      b.id === bookingId ? updatedBooking : b,
    ),
    trips: [trip, ...latest.trips],
    notifications,
  });

  return {ok: true, trip, booking: updatedBooking};
}

export function dismissNotification(
  notificationId: string,
  viewerKey: string,
): void {
  const latest = loadState();
  const nextNotifications = latest.notifications.map((n) =>
    n.id === notificationId && !n.dismissedBy.includes(viewerKey)
      ? {...n, dismissedBy: [...n.dismissedBy, viewerKey]}
      : n,
  );
  commitState({
    ...latest,
    notifications: nextNotifications,
  });
}

export function resetDemoStore(): void {
  const fresh = createInitialState();
  safeRemoveItem(SESSION_KEYS.passenger);
  safeRemoveItem(SESSION_KEYS.driver);
  safeRemoveItem(SESSION_KEYS.admin);
  commitState(fresh);
}

export function getNotificationsForRole(
  notifications: AppNotification[],
  role: NotificationTargetRole,
  targetId?: string,
  viewerKey?: string,
): AppNotification[] {
  const key = viewerKey ?? `${role}:${targetId ?? 'all'}`;
  return notifications.filter((n) => {
    if (n.targetRole !== role) return false;
    if (n.targetId && targetId && n.targetId !== targetId) return false;
    if (n.targetId && !targetId) return false;
    if (n.dismissedBy.includes(key)) return false;
    return true;
  });
}

export function useStore(): StoreState {
  const [state, setState] = useState<StoreState>(() => getStoreSnapshot());

  useEffect(() => {
    ensureDriverMovementLoop();
    const sync = () => {
      setState(getStoreSnapshot());
    };
    listeners.add(sync);
    // Catch any update that happened right before mount
    setState(getStoreSnapshot());
    return () => {
      listeners.delete(sync);
    };
  }, []);

  return state;
}
