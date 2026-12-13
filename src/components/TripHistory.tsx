import {Search, Wallet} from 'lucide-react';
import {useMemo, useState} from 'react';
import {formatCurrency, formatDistance} from '../services/geo';
import {Driver, Trip, User} from '../types';
import {StatusBadge} from './StatusBadge';

interface TripHistoryProps {
  trips: Trip[];
  users: User[];
  drivers: Driver[];
  compact?: boolean;
}

export function TripHistory({
  trips,
  users,
  drivers,
  compact = false,
}: TripHistoryProps) {
  const [selectedUserId, setSelectedUserId] = useState<string>('all');
  const [selectedDriverId, setSelectedDriverId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const filteredTrips = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return trips.filter((trip) => {
      if (selectedUserId !== 'all' && trip.passengerId !== selectedUserId) {
        return false;
      }
      if (selectedDriverId !== 'all' && trip.driverId !== selectedDriverId) {
        return false;
      }
      if (q) {
        const haystack = [
          trip.passengerName,
          trip.driverName,
          trip.cabType,
          trip.vehicleNumber,
          trip.pickupAddress,
          trip.dropAddress,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [trips, selectedUserId, selectedDriverId, searchQuery]);

  const totalEarnings = useMemo(
    () => filteredTrips.reduce((sum, t) => sum + t.fareAmount, 0),
    [filteredTrips],
  );
  const totalDistance = useMemo(
    () => filteredTrips.reduce((sum, t) => sum + t.distanceKm, 0),
    [filteredTrips],
  );

  return (
    <div className="rounded-2xl bg-[#0F172A]/90 border border-white/10 overflow-hidden shadow-xl">
      {/* Header + Earnings Summary */}
      <div className="p-4 sm:p-5 border-b border-white/10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-white">Trip History</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Completed cash rides synced across Passenger and Driver apps
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 bg-[#162038] border border-emerald-400/25 rounded-xl px-4 py-2.5">
          <div className="flex items-center gap-2">
            <Wallet className="w-4 h-4 text-emerald-400" />
            <div>
              <p className="text-[11px] text-slate-400 leading-none">
                Total Earnings
              </p>
              <p className="text-base font-extrabold text-emerald-300 font-mono-num mt-0.5">
                {formatCurrency(totalEarnings)}
              </p>
            </div>
          </div>
          <div className="h-7 w-px bg-white/10" />
          <div>
            <p className="text-[11px] text-slate-400 leading-none">Trips</p>
            <p className="text-sm font-bold text-white font-mono-num mt-0.5">
              {filteredTrips.length}
            </p>
          </div>
          <div className="h-7 w-px bg-white/10" />
          <div>
            <p className="text-[11px] text-slate-400 leading-none">Distance</p>
            <p className="text-sm font-bold text-cyan-300 font-mono-num mt-0.5">
              {formatDistance(totalDistance)}
            </p>
          </div>
        </div>
      </div>

      {/* Filters Bar */}
      {!compact && (
        <div className="p-4 bg-[#0B1120] border-b border-white/10 grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search passenger, driver, address..."
              aria-label="Search trips"
              className="w-full pl-9 pr-3 py-2 text-sm text-white placeholder:text-slate-500 bg-[#131D35] border border-white/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-400"
            />
          </div>

          <select
            value={selectedUserId}
            onChange={(e) => setSelectedUserId(e.target.value)}
            aria-label="Filter by passenger"
            className="w-full px-3 py-2 text-sm text-white bg-[#131D35] border border-white/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-400">
            <option value="all">All Passengers ({users.length})</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.email})
              </option>
            ))}
          </select>

          <select
            value={selectedDriverId}
            onChange={(e) => setSelectedDriverId(e.target.value)}
            aria-label="Filter by driver"
            className="w-full px-3 py-2 text-sm text-white bg-[#131D35] border border-white/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-400">
            <option value="all">All Drivers ({drivers.length})</option>
            {drivers.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} · {d.cabType}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Table */}
      {filteredTrips.length === 0 ? (
        <div className="p-10 text-center">
          <p className="text-sm font-semibold text-slate-200">
            No completed trips match your filters
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Completed rides from drivers will appear here automatically.
          </p>
          {(selectedUserId !== 'all' ||
            selectedDriverId !== 'all' ||
            searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setSelectedUserId('all');
                setSelectedDriverId('all');
                setSearchQuery('');
              }}
              className="mt-3 px-4 py-2 text-xs font-bold rounded-xl bg-yellow-400 text-slate-950 hover:bg-yellow-300 transition-colors">
              Clear Filters
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/10 bg-[#0B1120] text-[11px] font-semibold text-slate-400">
                <th className="py-3 px-4">Passenger</th>
                <th className="py-3 px-4">Driver</th>
                <th className="py-3 px-4">Cab Type</th>
                <th className="py-3 px-4">Route</th>
                <th className="py-3 px-4 text-right">Distance</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-xs">
              {filteredTrips.map((trip) => (
                <tr
                  key={trip.id}
                  className="hover:bg-white/[0.03] transition-colors">
                  <td className="py-3 px-4">
                    <p className="font-semibold text-white whitespace-nowrap">
                      {trip.passengerName}
                    </p>
                    <p className="text-[11px] text-slate-400 font-mono-num">
                      {trip.passengerPhone}
                    </p>
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-semibold text-white whitespace-nowrap">
                      {trip.driverName}
                    </p>
                    <p className="text-[11px] text-cyan-300 font-mono-num">
                      {trip.vehicleNumber}
                    </p>
                  </td>
                  <td className="py-3 px-4 font-medium text-slate-200 whitespace-nowrap">
                    {trip.cabType}
                  </td>
                  <td className="py-3 px-4 max-w-[240px]">
                    <p
                      className="text-slate-200 truncate"
                      title={trip.pickupAddress}>
                      From: {trip.pickupAddress}
                    </p>
                    <p
                      className="text-slate-400 truncate"
                      title={trip.dropAddress}>
                      To: {trip.dropAddress}
                    </p>
                  </td>
                  <td className="py-3 px-4 text-right font-mono-num text-slate-300 whitespace-nowrap">
                    {formatDistance(trip.distanceKm)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-num font-bold text-yellow-300 whitespace-nowrap">
                    {formatCurrency(trip.fareAmount)}
                  </td>
                  <td className="py-3 px-4 font-mono-num text-slate-400 whitespace-nowrap">
                    {new Date(trip.completedAt).toLocaleString([], {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </td>
                  <td className="py-3 px-4">
                    <StatusBadge status={trip.status} compact />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
