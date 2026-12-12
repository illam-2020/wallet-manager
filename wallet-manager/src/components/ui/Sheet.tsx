import { Fragment, ReactNode, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../../lib/utils';
import { X } from 'lucide-react';

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: ReactNode;
  className?: string;
  maxHeight?: string;
}

export function Sheet({ open, onClose, title, description, children, className, maxHeight = '85vh' }: SheetProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    if (open) {
      document.addEventListener('keydown', handleEscape);
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  const content = (
    <Fragment>
      <div
        ref={overlayRef}
        className="sheet-overlay"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={contentRef}
        className={cn('sheet-content', className)}
        style={{ maxHeight }}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? 'sheet-title' : undefined}
        aria-describedby={description ? 'sheet-description' : undefined}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-surface-200 sticky top-0 bg-white/95 backdrop-blur z-10 rounded-t-3xl">
          <div>
            {title && (
              <h2 id="sheet-title" className="text-lg font-semibold text-surface-900">
                {title}
              </h2>
            )}
            {description && (
              <p id="sheet-description" className="mt-0.5 text-sm text-surface-500">
                {description}
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            className="btn-ghost p-2 rounded-xl text-surface-500 hover:text-surface-700"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 pb-12">
          {children}
        </div>
      </div>
    </Fragment>
  );

  return createPortal(content, document.body);
}

interface SheetTriggerProps {
  children: ReactNode;
}

export function SheetTrigger({ children }: SheetTriggerProps) {
  return <>{children}</>;
}