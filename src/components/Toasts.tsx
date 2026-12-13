import {AlertTriangle, CheckCircle2, Info, X} from 'lucide-react';
import {useEffect} from 'react';

export interface ToastItem {
  id: string;
  title: string;
  message: string;
  tone: 'info' | 'success' | 'warning';
}

interface ToastsProps {
  items: ToastItem[];
  onDismiss: (id: string) => void;
}

function ToastCard({
  item,
  onDismiss,
}: {
  item: ToastItem;
  onDismiss: (id: string) => void;
}) {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      onDismiss(item.id);
    }, 5500);
    return () => window.clearTimeout(timer);
  }, [item.id, onDismiss]);

  const icon =
    item.tone === 'success' ? (
      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
    ) : item.tone === 'warning' ? (
      <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
    ) : (
      <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
    );

  const ringClass =
    item.tone === 'success'
      ? 'border-emerald-400/40 bg-[#0E1627]/95 shadow-[0_8px_30px_rgba(16,185,129,0.2)]'
      : item.tone === 'warning'
        ? 'border-amber-400/40 bg-[#0E1627]/95 shadow-[0_8px_30px_rgba(245,158,11,0.2)]'
        : 'border-cyan-400/40 bg-[#0E1627]/95 shadow-[0_8px_30px_rgba(34,211,238,0.2)]';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`pointer-events-auto flex items-start gap-3 rounded-2xl border p-3.5 backdrop-blur-md transition-all ${ringClass}`}>
      {icon}
      <div className="min-w-0 flex-1">
        <p className="text-xs font-bold text-white leading-snug">
          {item.title}
        </p>
        <p className="text-xs text-slate-300 mt-0.5 leading-snug">
          {item.message}
        </p>
      </div>
      <button
        type="button"
        onClick={() => onDismiss(item.id)}
        aria-label="Dismiss notification"
        className="p-1 text-slate-400 hover:text-white rounded-lg transition-colors shrink-0">
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

export function Toasts({items, onDismiss}: ToastsProps) {
  if (items.length === 0) return null;

  return (
    <div className="fixed top-4 right-4 z-[9999] flex flex-col gap-2.5 w-[calc(100vw-2rem)] max-w-sm pointer-events-none">
      {items.slice(0, 4).map((item) => (
        <ToastCard key={item.id} item={item} onDismiss={onDismiss} />
      ))}
    </div>
  );
}
