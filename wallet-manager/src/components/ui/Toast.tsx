import { Fragment } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../../lib/utils';
import { X, CheckCircle, AlertCircle, Info } from 'lucide-react';
import type { Toast } from '../../types';

interface ToastProps {
  toast: Toast;
  onClose: (id: string) => void;
}

export function ToastItem({ toast, onClose }: ToastProps) {
  const icons = {
    success: <CheckCircle className="w-5 h-5 text-green-400" />,
    error: <AlertCircle className="w-5 h-5 text-red-400" />,
    info: <Info className="w-5 h-5 text-blue-400" />
  };

  const styles = {
    success: 'toast-success',
    error: 'toast-error',
    info: 'toast-info'
  };

  return (
    <div className={cn('toast', styles[toast.type], 'flex items-start gap-3')}>
      <div className="flex-shrink-0 mt-0.5">{icons[toast.type]}</div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium">{toast.message}</p>
      </div>
      <button
        onClick={() => onClose(toast.id)}
        className="flex-shrink-0 p-1 text-white/70 hover:text-white transition-colors"
        aria-label="Dismiss"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

export function ToastContainer({ toasts, onClose }: { toasts: Toast[]; onClose: (id: string) => void }) {
  if (toasts.length === 0) return null;

  return createPortal(
    <Fragment>
      <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-2 w-full max-w-sm sm:max-w-md pointer-events-none">
        {toasts.map(toast => (
          <div key={toast.id} className="pointer-events-auto animate-slide-up">
            <ToastItem toast={toast} onClose={onClose} />
          </div>
        ))}
      </div>
    </Fragment>,
    document.body
  );
}