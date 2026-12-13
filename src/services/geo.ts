import {CabType, GeocodeResult, LatLng} from '../types';

export const DEFAULT_CENTER: LatLng = {
  lat: 24.8607,
  lng: 67.0011,
};

export const DEFAULT_CITY_LABEL = 'Karachi, Pakistan';
export const CURRENCY_SYMBOL = 'Rs.';

export interface CabRateConfig {
  type: CabType;
  tagline: string;
  baseFare: number;
  perKmRate: number;
  seats: number;
  baseEtaMin: number;
}

export const CAB_RATES: Record<CabType, CabRateConfig> = {
  Classic: {
    type: 'Classic',
    tagline: 'Everyday AC hatch & sedan',
    baseFare: 150,
    perKmRate: 55,
    seats: 4,
    baseEtaMin: 4,
  },
  Blu: {
    type: 'Blu',
    tagline: 'Zero-emission electric ride',
    baseFare: 200,
    perKmRate: 75,
    seats: 4,
    baseEtaMin: 5,
  },
  Deluxe: {
    type: 'Deluxe',
    tagline: 'Spacious executive sedan',
    baseFare: 320,
    perKmRate: 110,
    seats: 4,
    baseEtaMin: 6,
  },
};

export const CAB_TYPES_LIST: CabType[] = ['Classic', 'Blu', 'Deluxe'];

const EARTH_RADIUS_KM = 6371;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineKm(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return Math.max(0, EARTH_RADIUS_KM * c);
}

export function calculateFare(cabType: CabType, distanceKm: number): number {
  const rate = CAB_RATES[cabType];
  const safeDist = Math.max(0, distanceKm);
  return Math.round(rate.baseFare + rate.perKmRate * safeDist);
}

export function formatCurrency(amount: number): string {
  return `${CURRENCY_SYMBOL} ${Math.round(amount).toLocaleString('en-US')}`;
}

export function formatDistance(distanceKm: number): string {
  return `${distanceKm.toFixed(2)} km`;
}

export function estimateEtaMinutes(distanceKm: number, fallbackMin = 4): number {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0) {
    return fallbackMin;
  }
  // Average urban speed ~26 km/h -> ~2.3 min/km
  return Math.max(2, Math.min(35, Math.round(distanceKm * 2.3 + 1)));
}

export function interpolateLatLng(a: LatLng, b: LatLng, progress: number): LatLng {
  const t = Math.max(0, Math.min(1, progress));
  return {
    lat: a.lat + (b.lat - a.lat) * t,
    lng: a.lng + (b.lng - a.lng) * t,
  };
}

export function formatCoordsLabel(point: LatLng): string {
  return `${point.lat.toFixed(4)}, ${point.lng.toFixed(4)}`;
}

interface NominatimSearchItem {
  display_name: string;
  lat: string;
  lon: string;
}

export async function geocodeAddress(
  query: string,
  near?: LatLng,
): Promise<{results: GeocodeResult[]; failed: boolean}> {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return {results: [], failed: false};
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 5000);

  try {
    const params = new URLSearchParams({
      format: 'json',
      q: trimmed,
      limit: '5',
      addressdetails: '0',
    });

    if (near) {
      // Bias results toward current region without strictly locking out global addresses
      const delta = 0.45;
      params.set(
        'viewbox',
        `${near.lng - delta},${near.lat + delta},${near.lng + delta},${near.lat - delta}`,
      );
    }

    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?${params.toString()}`,
      {
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
        },
      },
    );

    if (!response.ok) {
      return {results: [], failed: true};
    }

    const data = (await response.json()) as NominatimSearchItem[];
    const results: GeocodeResult[] = data
      .map((item) => {
        const lat = Number.parseFloat(item.lat);
        const lng = Number.parseFloat(item.lon);
        const parts = item.display_name.split(',').map((s) => s.trim());
        const shortName = parts.slice(0, 3).join(', ');
        return {
          displayName: item.display_name,
          shortName: shortName || item.display_name,
          lat,
          lng,
        };
      })
      .filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lng));

    return {results, failed: false};
  } catch {
    return {results: [], failed: true};
  } finally {
    window.clearTimeout(timeoutId);
  }
}

export async function reverseGeocode(point: LatLng): Promise<string> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 4000);

  try {
    const params = new URLSearchParams({
      format: 'json',
      lat: point.lat.toFixed(6),
      lon: point.lng.toFixed(6),
      zoom: '17',
    });

    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?${params.toString()}`,
      {
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
        },
      },
    );

    if (!response.ok) {
      return `Pinned (${formatCoordsLabel(point)})`;
    }

    const data = (await response.json()) as {display_name?: string};
    if (data.display_name) {
      const parts = data.display_name.split(',').map((s) => s.trim());
      return parts.slice(0, 3).join(', ');
    }

    return `Pinned (${formatCoordsLabel(point)})`;
  } catch {
    return `Pinned (${formatCoordsLabel(point)})`;
  } finally {
    window.clearTimeout(timeoutId);
  }
}
