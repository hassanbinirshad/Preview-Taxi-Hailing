import {CheckCircle2, Clock, Navigation, UserCheck, XCircle} from 'lucide-react';
import {BookingStatus} from '../types';

interface StatusBadgeProps {
  status: BookingStatus;
  compact?: boolean;
}

const STATUS_STYLES: Record<
  BookingStatus,
  {bg: string; text: string; border: string; label: string}
> = {
  Requested: {
    bg: 'bg-amber-400/15',
    text: 'text-amber-300',
    border: 'border-amber-400/40',
    label: 'Requested',
  },
  Assigned: {
    bg: 'bg-cyan-400/15',
    text: 'text-cyan-300',
    border: 'border-cyan-400/40',
    label: 'Assigned',
  },
  Started: {
    bg: 'bg-fuchsia-500/20',
    text: 'text-fuchsia-300',
    border: 'border-fuchsia-400/45',
    label: 'Started',
  },
  Completed: {
    bg: 'bg-emerald-400/15',
    text: 'text-emerald-300',
    border: 'border-emerald-400/40',
    label: 'Completed',
  },
  Cancelled: {
    bg: 'bg-slate-700/40',
    text: 'text-slate-300',
    border: 'border-slate-600/50',
    label: 'Cancelled',
  },
};

export function StatusBadge({status, compact = false}: StatusBadgeProps) {
  const style = STATUS_STYLES[status];

  const Icon =
    status === 'Requested'
      ? Clock
      : status === 'Assigned'
        ? UserCheck
        : status === 'Started'
          ? Navigation
          : status === 'Completed'
            ? CheckCircle2
            : XCircle;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg border font-semibold whitespace-nowrap shrink-0 ${style.bg} ${style.text} ${style.border} ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      }`}>
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{style.label}</span>
    </span>
  );
}
