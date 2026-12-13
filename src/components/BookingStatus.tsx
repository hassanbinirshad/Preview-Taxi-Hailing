import {
  Banknote,
  Car,
  CheckCircle2,
  MapPin,
  Navigation,
  Phone,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  CAB_RATES,
  estimateEtaMinutes,
  formatCurrency,
  formatDistance,
  haversineKm,
} from '../services/geo';
import {Booking, Driver} from '../types';
import {StatusBadge} from './StatusBadge';

interface BookingStatusProps {
  booking: Booking;
  assignedDriver?: Driver;
  onCancel?: (bookingId: string) => void;
  onDone?: () => void;
}

const STEPS: Array<{
  key: 'Requested' | 'Assigned' | 'Started' | 'Completed';
  label: string;
}> = [
  {key: 'Requested', label: 'Requested'},
  {key: 'Assigned', label: 'Assigned'},
  {key: 'Started', label: 'Started'},
  {key: 'Completed', label: 'Completed'},
];

export function BookingStatusView({
  booking,
  assignedDriver,
  onCancel,
  onDone,
}: BookingStatusProps) {
  const activeStepIndex = STEPS.findIndex((s) => s.key === booking.status);

  const etaToPickup =
    assignedDriver && booking.status === 'Assigned'
      ? estimateEtaMinutes(
          haversineKm(assignedDriver.location, booking.pickup),
          3,
        )
      : null;

  const rate = CAB_RATES[booking.cabType];
  const distanceToShow =
    booking.status === 'Completed' && booking.finalDistanceKm !== undefined
      ? booking.finalDistanceKm
      : booking.estimatedDistanceKm;
  const fareToShow =
    booking.status === 'Completed' && booking.finalFare !== undefined
      ? booking.finalFare
      : booking.estimatedFare;

  return (
    <div className="space-y-4">
      {/* Status Header */}
      <div className="rounded-2xl bg-[#11192C] border border-white/10 p-4 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-cyan-300 font-mono-num">
              Booking #{booking.id.slice(-6).toUpperCase()}
            </p>
            <h2 className="text-base font-bold text-white mt-0.5">
              {booking.status === 'Requested' && 'Waiting for Dispatch'}
              {booking.status === 'Assigned' && 'Driver Assigned'}
              {booking.status === 'Started' && 'Trip in Progress'}
              {booking.status === 'Completed' && 'Trip Completed'}
              {booking.status === 'Cancelled' && 'Booking Cancelled'}
            </h2>
          </div>
          <StatusBadge status={booking.status} />
        </div>

        {/* Neon Stepper */}
        {booking.status !== 'Cancelled' && (
          <div className="grid grid-cols-4 gap-1.5 pt-1">
            {STEPS.map((step, idx) => {
              const reached = activeStepIndex >= idx;
              return (
                <div key={step.key} className="space-y-1.5">
                  <div
                    className={`h-1.5 rounded-full transition-colors ${
                      reached
                        ? 'bg-gradient-to-r from-yellow-400 to-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.45)]'
                        : 'bg-slate-800'
                    }`}
                  />
                  <p
                    className={`text-[11px] font-medium truncate ${
                      reached ? 'text-white' : 'text-slate-500'
                    }`}>
                    {step.label}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Assigned / Started Driver Card */}
      {(booking.status === 'Assigned' || booking.status === 'Started') &&
        booking.driverName && (
          <div className="rounded-2xl bg-gradient-to-br from-[#141E36] to-[#0E1525] border border-cyan-400/35 text-white p-4 shadow-[0_0_24px_rgba(34,211,238,0.14)] space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-yellow-400 to-cyan-400 text-slate-950 flex items-center justify-center font-extrabold text-base shrink-0">
                  {booking.driverName.charAt(0)}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-white truncate">
                    {booking.driverName}
                  </p>
                  <p className="text-xs text-cyan-300 font-mono-num">
                    {booking.cabType} · {booking.vehicleNumber}
                  </p>
                </div>
              </div>
              {booking.driverPhone && (
                <a
                  href={`tel:${booking.driverPhone}`}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-yellow-300 transition-colors shrink-0 min-h-[40px]">
                  <Phone className="w-3.5 h-3.5" />
                  <span>Call</span>
                </a>
              )}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-white/10 text-xs">
              <span className="text-slate-300 flex items-center gap-1.5 font-mono-num">
                <ShieldCheck className="w-4 h-4 text-yellow-400" />
                {booking.driverPhone}
              </span>
              {booking.status === 'Assigned' && etaToPickup !== null && (
                <span className="font-mono-num font-semibold text-yellow-300">
                  ETA ~{etaToPickup} min
                </span>
              )}
              {booking.status === 'Started' && (
                <span className="font-semibold text-fuchsia-300 flex items-center gap-1">
                  <Navigation className="w-3.5 h-3.5" /> En route
                </span>
              )}
            </div>
          </div>
        )}

      {/* Completed Cash Payment Summary */}
      {booking.status === 'Completed' && (
        <div className="rounded-2xl bg-emerald-400/10 border border-emerald-400/40 p-4 space-y-3 shadow-[0_0_24px_rgba(16,185,129,0.16)]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
                <Banknote className="w-4 h-4" />
                Amount to Pay (Cash Only)
              </p>
              <p className="text-3xl font-extrabold text-white font-mono-num mt-1">
                {formatCurrency(fareToShow)}
              </p>
            </div>
            <CheckCircle2 className="w-7 h-7 text-emerald-400 shrink-0" />
          </div>

          <div className="pt-2 border-t border-emerald-400/20 grid grid-cols-2 gap-2 text-xs text-slate-200">
            <div>
              <span className="text-slate-400">Tracked distance</span>
              <p className="font-mono-num font-semibold">
                {formatDistance(distanceToShow)}
              </p>
            </div>
            <div>
              <span className="text-slate-400">Rate applied</span>
              <p className="font-mono-num font-semibold">
                {formatCurrency(rate.baseFare)} + {formatCurrency(rate.perKmRate)}/km
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Route & Fare Breakdown Card */}
      <div className="rounded-2xl bg-[#11192C] border border-white/10 p-4 space-y-3">
        <div className="flex items-start gap-2.5">
          <MapPin className="w-4 h-4 text-yellow-400 shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium text-slate-400">Pickup</p>
            <p className="text-xs font-semibold text-white break-words">
              {booking.pickup.address}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-2.5">
          <Navigation className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium text-slate-400">Drop-off</p>
            <p className="text-xs font-semibold text-white break-words">
              {booking.drop.address}
            </p>
          </div>
        </div>

        <div className="pt-2.5 border-t border-white/10 flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5 text-slate-300">
            <Car className="w-4 h-4 text-cyan-400" />
            <span>{booking.cabType}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num">
              {formatDistance(distanceToShow)}
            </span>
          </div>
          <span className="font-mono-num font-bold text-yellow-300">
            {booking.status === 'Completed' ? 'Paid: ' : 'Est: '}
            {formatCurrency(fareToShow)}
          </span>
        </div>
      </div>

      {/* Contextual Action Buttons */}
      {booking.status === 'Requested' && onCancel && (
        <button
          type="button"
          onClick={() => onCancel(booking.id)}
          className="w-full min-h-[46px] rounded-2xl border border-white/15 bg-white/5 hover:bg-white/10 text-slate-200 text-sm font-semibold flex items-center justify-center gap-2 transition-colors">
          <XCircle className="w-4 h-4 text-slate-400" />
          <span>Cancel Ride Request</span>
        </button>
      )}

      {(booking.status === 'Completed' || booking.status === 'Cancelled') &&
        onDone && (
          <button
            type="button"
            onClick={onDone}
            className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-yellow-400 via-amber-300 to-cyan-400 hover:brightness-105 text-slate-950 text-sm font-extrabold flex items-center justify-center transition-all shadow-[0_0_24px_rgba(250,204,21,0.3)]">
            Book Another Cab
          </button>
        )}
    </div>
  );
}
