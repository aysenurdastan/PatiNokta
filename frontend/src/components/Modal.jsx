import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

const SIZE_CLASSES = {
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
  '2xl': 'max-w-2xl',
};

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

/**
 * Erişilebilir (WCAG 2.1 AA) temel modal çerçevesi.
 * - Esc ile kapatma (disableClose true ise engellenir)
 * - Arka plan tıklaması ile kapatma
 * - Gövde kaydırma kilidi (scroll lock)
 * - Odak yakalama (focus trap) ve kapanışta odak iadesi
 */
export default function Modal({
  isOpen,
  onClose,
  title,
  subtitle = '',
  icon: Icon = null,
  iconClassName = 'bg-[#F0FDF4] text-[#15803D] border-green-200',
  size = 'lg',
  disableClose = false,
  footer = null,
  children,
}) {
  const titleId = useId();
  const subtitleId = useId();
  const dialogRef = useRef(null);
  const previousActiveRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const disableCloseRef = useRef(disableClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    disableCloseRef.current = disableClose;
  }, [disableClose]);

  useEffect(() => {
    if (!isOpen) return undefined;

    previousActiveRef.current = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Açılışta odak modal içine alınır
    const frameId = requestAnimationFrame(() => {
      const dialogEl = dialogRef.current;
      if (!dialogEl) return;
      const autoFocusTarget = dialogEl.querySelector('[data-autofocus="true"]');
      if (autoFocusTarget instanceof HTMLElement) {
        autoFocusTarget.focus();
        return;
      }
      dialogEl.focus();
    });

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        if (!disableCloseRef.current) {
          event.preventDefault();
          onCloseRef.current?.();
        }
        return;
      }

      if (event.key !== 'Tab') return;
      const dialogEl = dialogRef.current;
      if (!dialogEl) return;

      const focusables = Array.from(
        dialogEl.querySelectorAll(FOCUSABLE_SELECTOR),
      ).filter((el) => el instanceof HTMLElement && el.offsetParent !== null);

      if (focusables.length === 0) {
        event.preventDefault();
        dialogEl.focus();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];

      if (event.shiftKey) {
        if (document.activeElement === first || document.activeElement === dialogEl) {
          event.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      cancelAnimationFrame(frameId);
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previousActiveRef.current instanceof HTMLElement) {
        previousActiveRef.current.focus();
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.lg;

  const handleBackdropClick = (event) => {
    if (event.target === event.currentTarget && !disableClose) {
      onClose?.();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onMouseDown={handleBackdropClick}
      role="presentation"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={subtitle ? subtitleId : undefined}
        tabIndex={-1}
        className={`animate-modal-in flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl outline-none sm:max-h-[88vh] sm:rounded-2xl ${sizeClass}`}
      >
        {/* Üst Başlık */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:px-6">
          <div className="flex min-w-0 items-start gap-3">
            {Icon && (
              <span
                className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${iconClassName}`}
                aria-hidden="true"
              >
                <Icon className="h-5 w-5" />
              </span>
            )}
            <div className="min-w-0">
              <h2
                id={titleId}
                className="text-lg font-extrabold leading-snug tracking-tight text-slate-900"
              >
                {title}
              </h2>
              {subtitle && (
                <p
                  id={subtitleId}
                  className="mt-0.5 text-xs font-medium leading-relaxed text-slate-500 sm:text-sm"
                >
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => !disableClose && onClose?.()}
            disabled={disableClose}
            aria-label="Pencereyi kapat"
            className="-mr-1.5 -mt-1 inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Kaydırılabilir İçerik */}
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          {children}
        </div>

        {/* Sabit Alt Aksiyon Çubuğu */}
        {footer && (
          <div className="border-t border-slate-200 bg-slate-50/80 px-5 py-3.5 sm:px-6">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
