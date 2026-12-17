import { useEffect } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
} from 'lucide-react';

const VARIANT_STYLES = {
  success: {
    container: 'border-green-200 bg-[#F0FDF4] text-green-900',
    iconColor: 'text-[#15803D]',
    Icon: CheckCircle2,
  },
  error: {
    container: 'border-red-200 bg-[#FEF2F2] text-red-900',
    iconColor: 'text-[#DC2626]',
    Icon: AlertCircle,
  },
  warning: {
    container: 'border-amber-200 bg-[#FFFBEB] text-amber-900',
    iconColor: 'text-[#D97706]',
    Icon: AlertTriangle,
  },
  info: {
    container: 'border-sky-200 bg-[#F0F9FF] text-sky-900',
    iconColor: 'text-[#0284C7]',
    Icon: Info,
  },
};

export default function Toast({ toast, onClose }) {
  useEffect(() => {
    if (!toast) return undefined;

    const duration = toast.duration ?? 4000;
    const timer = setTimeout(() => {
      onClose();
    }, duration);

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [toast, onClose]);

  if (!toast) return null;

  const variant = VARIANT_STYLES[toast.type] || VARIANT_STYLES.info;
  const Icon = variant.Icon;

  return (
    <div
      className="pointer-events-none fixed bottom-4 right-4 z-[60] flex max-w-md justify-end px-4 sm:bottom-6 sm:right-6 sm:px-0"
      role="status"
      aria-live="polite"
    >
      <div
        className={`animate-toast-in pointer-events-auto flex items-start gap-3 rounded-2xl border px-4 py-3.5 shadow-lg ${variant.container}`}
      >
        <Icon
          className={`mt-0.5 h-5 w-5 shrink-0 ${variant.iconColor}`}
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          {toast.title && (
            <p className="text-sm font-bold leading-snug">{toast.title}</p>
          )}
          <p className="text-sm font-medium leading-relaxed">{toast.message}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Bildirimi kapat"
          className="-mr-1.5 -mt-1.5 inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-current opacity-70 transition-opacity hover:opacity-100"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
