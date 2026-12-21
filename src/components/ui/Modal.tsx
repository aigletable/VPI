import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  icon?: ReactNode;
  maxWidthClass?: string;
  headerActions?: ReactNode;
  footer?: ReactNode;
  closeOnBackdrop?: boolean;
  bodyClassName?: string;
  children: ReactNode;
}

export function Modal({
  isOpen,
  onClose,
  title,
  subtitle,
  icon,
  maxWidthClass = 'max-w-xl',
  headerActions,
  footer,
  closeOnBackdrop = true,
  bodyClassName = 'p-6 overflow-y-auto flex-1 min-h-0',
  children,
}: ModalProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    // Focus initial sur le conteneur de la modale pour la navigation clavier
    const focusTimer = window.setTimeout(() => {
      if (dialogRef.current && !dialogRef.current.contains(document.activeElement)) {
        dialogRef.current.focus();
      }
    }, 0);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onCloseRef.current();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown, true);
      if (previousFocusRef.current && previousFocusRef.current.isConnected) {
        previousFocusRef.current.focus();
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-[#1A2230]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
      onMouseDown={(event) => {
        if (closeOnBackdrop && event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`w-full ${maxWidthClass} rounded-2xl bg-white border border-[#E6E1D8] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col outline-none`}
      >
        <div className="px-5 py-4 border-b border-[#E6E1D8] bg-[#FBF9F5] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {icon && <div className="shrink-0">{icon}</div>}
            <div className="min-w-0">
              <h2
                id={titleId}
                className="text-base sm:text-lg font-semibold text-[#1A2230] leading-snug truncate"
              >
                {title}
              </h2>
              {subtitle && (
                <div className="text-xs text-[#535E70] mt-0.5 leading-snug">{subtitle}</div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {headerActions}
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer"
              title="Fermer (Échap)"
              className="w-9 h-9 rounded-xl text-[#535E70] hover:text-[#1A2230] hover:bg-[#EFECE5] flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className={bodyClassName}>{children}</div>

        {footer && (
          <div className="px-5 py-3.5 border-t border-[#E6E1D8] bg-[#FBF9F5] flex items-center justify-end gap-2.5 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
