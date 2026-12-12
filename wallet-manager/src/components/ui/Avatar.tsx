import { HTMLAttributes, forwardRef } from 'react';
import { cn } from '../../lib/utils';
import { getInitials, getRandomColor } from '../../lib/utils';

interface AvatarProps extends HTMLAttributes<HTMLDivElement> {
  name?: string;
  src?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  shape?: 'circle' | 'square';
}

export const Avatar = forwardRef<HTMLDivElement, AvatarProps>(
  ({ className, name, src, size = 'md', shape = 'circle', ...props }, ref) => {
    const sizes = {
      xs: 'w-6 h-6 text-xs',
      sm: 'w-8 h-8 text-sm',
      md: 'w-10 h-10 text-base',
      lg: 'w-12 h-12 text-lg',
      xl: 'w-16 h-16 text-xl'
    };

    const shapes = {
      circle: 'rounded-full',
      square: 'rounded-xl'
    };

    const bgColor = name ? getRandomColor(name) : 'bg-surface-300';

    return (
      <div
        ref={ref}
        className={cn('inline-flex items-center justify-center font-medium text-white', sizes[size], shapes[shape], bgColor, className)}
        {...props}
      >
        {src ? (
          <img
            src={src}
            alt={name || 'Avatar'}
            className={cn('w-full h-full object-cover', shapes[shape])}
          />
        ) : name ? (
          getInitials(name)
        ) : (
          <svg className="w-1/2 h-1/2 text-surface-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
          </svg>
        )}
      </div>
    );
  }
);

Avatar.displayName = 'Avatar';

interface AvatarGroupProps extends HTMLAttributes<HTMLDivElement> {
  max?: number;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  avatars: Array<{ name?: string; src?: string }>;
}

export const AvatarGroup = forwardRef<HTMLDivElement, AvatarGroupProps>(
  ({ className, max = 5, size = 'md', avatars, ...props }, ref) => {
    const visibleAvatars = avatars.slice(0, max);
    const remaining = avatars.length - max;

    return (
      <div ref={ref} className={cn('flex -space-x-2', className)} {...props}>
        {visibleAvatars.map((avatar, index) => (
          <Avatar
            key={index}
            name={avatar.name}
            src={avatar.src}
            size={size}
            className="ring-2 ring-white"
          />
        ))}
        {remaining > 0 && (
          <Avatar
            name={`+${remaining}`}
            size={size}
            className="ring-2 ring-white bg-surface-200 text-surface-600"
          />
        )}
      </div>
    );
  }
);

AvatarGroup.displayName = 'AvatarGroup';