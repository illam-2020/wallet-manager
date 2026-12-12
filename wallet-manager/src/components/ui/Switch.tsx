import { forwardRef, InputHTMLAttributes } from 'react';
import { cn } from '../../lib/utils';

interface SwitchProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  description?: string;
}

export const Switch = forwardRef<HTMLInputElement, SwitchProps>(
  ({ className, label, description, id, ...props }, ref) => {
    const switchId = id || label?.toLowerCase().replace(/\s+/g, '-');
    
    return (
      <div className="flex items-start gap-3">
        <div className="relative mt-1">
          <input
            ref={ref}
            type="checkbox"
            id={switchId}
            className={cn(
              'peer h-6 w-6 appearance-none rounded-full border-2 border-surface-300',
              'bg-white checked:bg-primary-600 checked:border-primary-600',
              'transition-colors duration-200',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2',
              'disabled:opacity-50 disabled:cursor-not-allowed',
              className
            )}
            {...props}
          />
          <span className="absolute inset-0 flex items-center pointer-events-none">
            <span className="ml-1 block h-4 w-4 transform rounded-full bg-white shadow-lg transition-transform duration-200 peer-checked:translate-x-5 peer-checked:border-transparent" />
          </span>
        </div>
        <div className="flex-1">
          {label && (
            <label htmlFor={switchId} className="font-medium text-surface-900 cursor-pointer">
              {label}
            </label>
          )}
          {description && (
            <p className="text-sm text-surface-500 mt-0.5">{description}</p>
          )}
        </div>
      </div>
    );
  }
);

Switch.displayName = 'Switch';