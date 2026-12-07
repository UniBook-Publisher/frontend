import { useState } from 'react';

import { cn } from '@/shared/lib/utils';

import { getUserAvatarUrl, getUserInitials } from '../model/user-helpers';

type UserAvatarProps = {
  userId?: string;
  displayName?: string;
  email?: string;
  avatarUrl?: string;
  cacheBuster?: number;
  size?: 'sm' | 'lg';
  className?: string;
};

const sizeClasses = {
  sm: 'size-9 text-xs',
  lg: 'size-28 text-3xl',
};

export function UserAvatar({
  userId,
  displayName,
  email,
  avatarUrl,
  cacheBuster,
  size = 'sm',
  className,
}: UserAvatarProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const resolvedUrl = getUserAvatarUrl(userId, avatarUrl, cacheBuster);
  const initials = getUserInitials(displayName, email);
  const hasError = Boolean(resolvedUrl && failedUrl === resolvedUrl);

  return (
    <div
      className={cn(
        'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary font-bold text-primary-foreground select-none',
        sizeClasses[size],
        className,
      )}
    >
      {resolvedUrl && !hasError ? (
        <img
          src={resolvedUrl}
          alt={displayName || 'Аватар користувача'}
          onError={() => setFailedUrl(resolvedUrl)}
          className="size-full object-cover"
        />
      ) : (
        <span>{initials}</span>
      )}
    </div>
  );
}
