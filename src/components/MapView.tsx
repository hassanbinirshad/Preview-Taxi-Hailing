import L from 'leaflet';
import {useEffect, useMemo, useRef} from 'react';
import {
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import {CabType, Driver, LatLng, LocationPoint} from '../types';

function createUserLocationIcon(): L.DivIcon {
  return L.divIcon({
    className: 'namaste-cab-marker',
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    html: `
      <div style="width:26px;height:26px;border-radius:9999px;background:rgba(34,211,238,0.28);display:flex;align-items:center;justify-content:center;box-shadow:0 0 12px rgba(34,211,238,0.6);">
        <div style="width:12px;height:12px;border-radius:9999px;background:#06B6D4;border:2.5px solid #FFFFFF;"></div>
      </div>
    `,
  });
}

function createPinIcon(label: 'P' | 'D', tone: 'pickup' | 'drop'): L.DivIcon {
  const bg = tone === 'pickup' ? '#FDE047' : '#A855F7';
  const fg = tone === 'pickup' ? '#090D16' : '#FFFFFF';
  const border = tone === 'pickup' ? '#090D16' : '#FDE047';
  const glow =
    tone === 'pickup'
      ? '0 0 14px rgba(250,204,21,0.7)'
      : '0 0 14px rgba(168,85,247,0.7)';

  return L.divIcon({
    className: 'namaste-cab-marker',
    iconSize: [32, 38],
    iconAnchor: [16, 36],
    popupAnchor: [0, -34],
    html: `
      <div style="display:flex;flex-direction:column;align-items:center;">
        <div style="width:28px;height:28px;border-radius:10px;background:${bg};color:${fg};border:2px solid ${border};font-weight:800;font-size:12px;display:flex;align-items:center;justify-content:center;box-shadow:${glow};font-family:'Plus Jakarta Sans',sans-serif;">
          ${label}
        </div>
        <div style="width:3px;height:8px;background:${border};border-radius:2px;"></div>
      </div>
    `,
  });
}

function createCabIcon(
  cabType: CabType,
  isAvailable: boolean,
  isSelected = false,
): L.DivIcon {
  const bg =
    cabType === 'Classic'
      ? '#FACC15'
      : cabType === 'Blu'
        ? '#22D3EE'
        : '#A855F7';
  const roof = cabType === 'Deluxe' ? '#FDE047' : '#090D16';
  const textColor = cabType === 'Deluxe' ? '#FFFFFF' : '#090D16';
  const opacity = isAvailable ? '1' : '0.45';
  const glow =
    cabType === 'Classic'
      ? 'rgba(250,204,21,0.55)'
      : cabType === 'Blu'
        ? 'rgba(34,211,238,0.55)'
        : 'rgba(168,85,247,0.6)';
  const ring = isSelected
    ? `box-shadow:0 0 0 3px #FFFFFF, 0 0 18px ${glow};`
    : `box-shadow:0 4px 12px rgba(9,13,22,0.35), 0 0 10px ${glow};`;

  return L.divIcon({
    className: 'namaste-cab-marker',
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    popupAnchor: [0, -16],
    html: `
      <div style="opacity:${opacity};width:36px;height:36px;border-radius:12px;background:${bg};border:2px solid #FFFFFF;display:flex;align-items:center;justify-content:center;${ring}">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
          <rect x="8" y="3" width="8" height="3" rx="1" fill="${roof}"/>
          <path d="M5 10L7 6.5C7.4 5.8 8.1 5.5 8.8 5.5H15.2C15.9 5.5 16.6 5.8 17 6.5L19 10H5Z" fill="${textColor}" opacity="0.9"/>
          <rect x="3.5" y="10" width="17" height="6.5" rx="2.5" fill="${textColor}"/>
          <circle cx="7" cy="17.5" r="2" fill="${roof}"/>
          <circle cx="17" cy="17.5" r="2" fill="${roof}"/>
        </svg>
      </div>
    `,
  });
}

function MapInteractionHandler({
  onMapClick,
}: {
  onMapClick?: (latlng: LatLng) => void;
}) {
  useMapEvents({
    click(e) {
      if (onMapClick) {
        onMapClick({lat: e.latlng.lat, lng: e.latlng.lng});
      }
    },
  });
  return null;
}

function MapViewportSync({
  center,
  fitPoints,
  recenterSignal,
}: {
  center: LatLng;
  fitPoints?: LatLng[];
  recenterSignal?: number | string;
}) {
  const map = useMap();
  const lastSignalRef = useRef<number | string | undefined>(recenterSignal);
  const hasFitBoundsRef = useRef(false);

  useEffect(() => {
    const container = map.getContainer();
    const ro = new ResizeObserver(() => {
      map.invalidateSize();
    });
    ro.observe(container);
    const t = window.setTimeout(() => map.invalidateSize(), 150);
    return () => {
      ro.disconnect();
      window.clearTimeout(t);
    };
  }, [map]);

  useEffect(() => {
    if (fitPoints && fitPoints.length >= 2) {
      const bounds = L.latLngBounds(
        fitPoints.map((p) => [p.lat, p.lng] as [number, number]),
      );
      if (
        bounds.isValid() &&
        (!hasFitBoundsRef.current || recenterSignal !== lastSignalRef.current)
      ) {
        map.fitBounds(bounds, {padding: [42, 42], maxZoom: 15});
        hasFitBoundsRef.current = true;
        lastSignalRef.current = recenterSignal;
      }
    } else {
      hasFitBoundsRef.current = false;
      if (recenterSignal !== lastSignalRef.current) {
        map.setView([center.lat, center.lng], Math.max(map.getZoom(), 14), {
          animate: true,
        });
        lastSignalRef.current = recenterSignal;
      }
    }
  }, [center.lat, center.lng, fitPoints, map, recenterSignal]);

  return null;
}

export interface MapViewProps {
  center: LatLng;
  zoom?: number;
  className?: string;
  userLocation?: LatLng | null;
  pickup?: LocationPoint | null;
  drop?: LocationPoint | null;
  drivers?: Driver[];
  selectedDriverId?: string | null;
  routeLine?: LatLng[];
  fitPoints?: LatLng[];
  recenterSignal?: number | string;
  onMapClick?: (latlng: LatLng) => void;
  onDriverClick?: (driver: Driver) => void;
  interactiveHint?: string | null;
}

export function MapView({
  center,
  zoom = 14,
  className = 'h-64 w-full',
  userLocation,
  pickup,
  drop,
  drivers = [],
  selectedDriverId,
  routeLine,
  fitPoints,
  recenterSignal,
  onMapClick,
  onDriverClick,
  interactiveHint,
}: MapViewProps) {
  const userIcon = useMemo(() => createUserLocationIcon(), []);
  const pickupIcon = useMemo(() => createPinIcon('P', 'pickup'), []);
  const dropIcon = useMemo(() => createPinIcon('D', 'drop'), []);

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-cyan-400/30 shadow-[0_0_24px_rgba(34,211,238,0.12)] bg-slate-900 ${className}`}>
      <MapContainer
        center={[center.lat, center.lng]}
        zoom={zoom}
        scrollWheelZoom={true}
        className="h-full w-full"
        attributionControl={false}>
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution="&copy; OpenStreetMap"
        />

        <MapViewportSync
          center={center}
          fitPoints={fitPoints}
          recenterSignal={recenterSignal}
        />

        {onMapClick && <MapInteractionHandler onMapClick={onMapClick} />}

        {userLocation && (
          <Marker
            position={[userLocation.lat, userLocation.lng]}
            icon={userIcon}>
            <Popup>Your location</Popup>
          </Marker>
        )}

        {pickup && (
          <Marker position={[pickup.lat, pickup.lng]} icon={pickupIcon}>
            <Popup>
              <div className="text-xs">
                <p className="font-bold text-slate-900">Pickup</p>
                <p className="text-slate-600">{pickup.address}</p>
              </div>
            </Popup>
          </Marker>
        )}

        {drop && (
          <Marker position={[drop.lat, drop.lng]} icon={dropIcon}>
            <Popup>
              <div className="text-xs">
                <p className="font-bold text-slate-900">Drop-off</p>
                <p className="text-slate-600">{drop.address}</p>
              </div>
            </Popup>
          </Marker>
        )}

        {routeLine && routeLine.length >= 2 && (
          <Polyline
            positions={routeLine.map((p) => [p.lat, p.lng] as [number, number])}
            pathOptions={{
              color: '#7C3AED',
              weight: 4,
              opacity: 0.9,
              dashArray: '8 8',
            }}
          />
        )}

        {drivers.map((driver) => (
          <Marker
            key={driver.id}
            position={[driver.location.lat, driver.location.lng]}
            icon={createCabIcon(
              driver.cabType,
              driver.status === 'Available',
              driver.id === selectedDriverId,
            )}
            eventHandlers={
              onDriverClick
                ? {
                    click: () => onDriverClick(driver),
                  }
                : undefined
            }>
            <Popup>
              <div className="text-xs space-y-0.5 min-w-[140px]">
                <p className="font-bold text-slate-900">{driver.name}</p>
                <p className="text-slate-600">
                  {driver.cabType} · {driver.vehicleNumber}
                </p>
                <p
                  className={`font-semibold ${
                    driver.status === 'Available'
                      ? 'text-emerald-700'
                      : 'text-slate-500'
                  }`}>
                  {driver.status}
                </p>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>

      {interactiveHint && (
        <div className="pointer-events-none absolute bottom-3 left-3 right-3 z-[500] flex justify-center">
          <div className="rounded-xl bg-[#090D16]/90 border border-yellow-400/50 text-yellow-300 px-3 py-1.5 text-xs font-semibold shadow-lg backdrop-blur-md">
            {interactiveHint}
          </div>
        </div>
      )}
    </div>
  );
}
