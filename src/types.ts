export type AppRoute = 'landing' | 'user' | 'driver' | 'admin';

export type CabType = 'Classic' | 'Blu' | 'Deluxe';

export type DriverStatus = 'Available' | 'Not available';

export type BookingStatus =
  | 'Requested'
  | 'Assigned'
  | 'Started'
  | 'Completed'
  | 'Cancelled';

export interface LatLng {
  lat: number;
  lng: number;
}

export interface LocationPoint extends LatLng {
  address: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  createdAt: string;
}

export interface Driver {
  id: string;
  username: string;
  password: string;
  name: string;
  phone: string;
  cabType: CabType;
  vehicleNumber: string;
  status: DriverStatus;
  location: LatLng;
}

export interface Booking {
  id: string;
  passengerId: string;
  passengerName: string;
  passengerPhone: string;
  cabType: CabType;
  pickup: LocationPoint;
  drop: LocationPoint;
  estimatedDistanceKm: number;
  estimatedFare: number;
  status: BookingStatus;
  driverId?: string;
  driverName?: string;
  driverPhone?: string;
  vehicleNumber?: string;
  requestedAt: string;
  assignedAt?: string;
  startedAt?: string;
  completedAt?: string;
  finalDistanceKm?: number;
  finalFare?: number;
  paymentMethod: 'CASH';
}

export interface Trip {
  id: string;
  bookingId: string;
  passengerId: string;
  passengerName: string;
  passengerPhone: string;
  driverId: string;
  driverName: string;
  vehicleNumber: string;
  cabType: CabType;
  pickupAddress: string;
  dropAddress: string;
  distanceKm: number;
  fareAmount: number;
  status: 'Completed';
  startedAt: string;
  completedAt: string;
  paymentMethod: 'CASH';
}

export type NotificationTargetRole = 'passenger' | 'driver' | 'admin';

export interface AppNotification {
  id: string;
  targetRole: NotificationTargetRole;
  targetId?: string;
  title: string;
  message: string;
  tone: 'info' | 'success' | 'warning';
  createdAt: string;
  dismissedBy: string[];
}

export interface StoreState {
  users: User[];
  drivers: Driver[];
  bookings: Booking[];
  trips: Trip[];
  notifications: AppNotification[];
  anchoredCenter: LatLng;
  lastTickAt: number;
}

export interface GeocodeResult {
  displayName: string;
  shortName: string;
  lat: number;
  lng: number;
}
