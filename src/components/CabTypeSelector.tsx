import {
  CAB_RATES,
  CAB_TYPES_LIST,
  estimateEtaMinutes,
  formatCurrency,
  haversineKm,
} from '../services/geo';
import {CabType, Driver, LatLng} from '../types';

function CabOptionSvg({type}: {type: CabType}) {
  const bodyFill =
    type === 'Classic'
      ? '#FACC15'
      : type === 'Blu'
        ? '#22D3EE'
        : '#C084FC';
  const roofFill =
    type === 'Deluxe' ? '#FDE047' : type === 'Blu' ? '#0F172A' : '#0F172A';
  const windowFill = '#090D16';

  return (
    <svg
      width="44"
      height="32"
      viewBox="0 0 44 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true">
      <rect x="16" y="4" width="12" height="4" rx="1.5" fill={roofFill} />
      <path
        d="M10 14L13.5 8.5C14.1 7.6 15.1 7 16.2 7H27.8C28.9 7 29.9 7.6 30.5 8.5L34 14H10Z"
        fill={bodyFill}
      />
      <path
        d="M14.5 9.5L12.5 13H31.5L29.5 9.5H14.5Z"
        fill={windowFill}
        opacity="0.88"
      />
      <rect x="5" y="13" width="34" height="10" rx="4" fill={bodyFill} />
      <circle cx="12" cy="24" r="3.5" fill="#090D16" />
      <circle cx="32" cy="24" r="3.5" fill="#090D16" />
      <circle cx="12" cy="24" r="1.4" fill={bodyFill} />
      <circle cx="32" cy="24" r="1.4" fill={bodyFill} />
    </svg>
  );
}

interface CabTypeSelectorProps {
  selected: CabType;
  onSelect: (cabType: CabType) => void;
  availableDrivers: Driver[];
  pickupPoint: LatLng;
}

export function CabTypeSelector({
  selected,
  onSelect,
  availableDrivers,
  pickupPoint,
}: CabTypeSelectorProps) {
  const activeStyleByCab: Record<CabType, string> = {
    Classic:
      'bg-gradient-to-br from-yellow-400/20 to-amber-500/10 border-yellow-400 shadow-[0_0_20px_rgba(250,204,21,0.22)]',
    Blu: 'bg-gradient-to-br from-cyan-400/20 to-sky-500/10 border-cyan-400 shadow-[0_0_20px_rgba(34,211,238,0.22)]',
    Deluxe:
      'bg-gradient-to-br from-purple-500/25 to-fuchsia-500/10 border-purple-400 shadow-[0_0_20px_rgba(192,132,252,0.25)]',
  };

  const etaAccentByCab: Record<CabType, string> = {
    Classic: 'text-yellow-300',
    Blu: 'text-cyan-300',
    Deluxe: 'text-purple-300',
  };

  return (
    <div className="space-y-2" role="radiogroup" aria-label="Select cab type">
      <div className="flex items-center justify-between px-1">
        <span className="text-xs font-semibold text-slate-200">
          Choose Ride Category
        </span>
        <span className="text-xs text-cyan-300 font-medium">
          Cash only on arrival
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {CAB_TYPES_LIST.map((type) => {
          const rate = CAB_RATES[type];
          const matching = availableDrivers.filter((d) => d.cabType === type);
          const nearestKm =
            matching.length > 0
              ? Math.min(
                  ...matching.map((d) => haversineKm(d.location, pickupPoint)),
                )
              : null;
          const eta =
            nearestKm !== null
              ? estimateEtaMinutes(nearestKm, rate.baseEtaMin)
              : rate.baseEtaMin;

          const isSelected = selected === type;

          return (
            <button
              key={type}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => onSelect(type)}
              className={`flex flex-col items-start text-left rounded-2xl p-2.5 border transition-all min-h-[106px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400 ${
                isSelected
                  ? `${activeStyleByCab[type]} text-white`
                  : 'bg-[#11192C] text-slate-200 border-white/10 hover:border-white/25'
              }`}>
              <div className="flex items-center justify-between w-full mb-1">
                <CabOptionSvg type={type} />
              </div>

              <span className="text-xs font-bold leading-tight text-white">
                {type}
              </span>

              <span
                className={`text-[11px] font-mono-num mt-0.5 ${
                  isSelected ? etaAccentByCab[type] : 'text-slate-400'
                }`}>
                {matching.length > 0 ? `${eta} min` : 'No cabs'}
              </span>

              <span
                className={`text-[11px] font-mono-num mt-auto pt-1 ${
                  isSelected ? 'text-slate-100' : 'text-slate-300'
                }`}>
                {formatCurrency(rate.perKmRate)}/km
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
