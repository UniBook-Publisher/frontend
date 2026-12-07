import type { components } from '@/shared/api/schema';
import { env } from '@/shared/config/env.ts';

export type UserRole = NonNullable<components['schemas']['CurrentUserResponse']['role']>;

export const ROLE_LABELS: Record<UserRole, string> = {
  AUTHOR: 'Автор',
  EDITOR: 'Редактор',
  DESIGNER: 'Дизайнер',
  CHIEF_EDITOR: 'Головний редактор',
  ACCOUNTANT: 'Бухгалтер',
  ADMIN: 'Адміністратор',
};

export const LOCALE_LABELS: Record<string, string> = {
  'uk-UA': 'Українська (uk-UA)',
  uk: 'Українська (uk)',
};

export function formatUserLocale(locale?: string): string {
  if (!locale) return 'Українська (uk-UA)';
  return LOCALE_LABELS[locale] ?? locale;
}

export function getUserInitials(displayName?: string, email?: string): string {
  const source = displayName?.trim() || email?.trim() || '?';
  const parts = source.split(/\s+/).filter(Boolean);

  if (parts.length >= 2) {
    return parts
      .slice(0, 2)
      .map((part) => part.charAt(0))
      .join('')
      .toUpperCase();
  }

  return source.slice(0, 2).toUpperCase();
}

export function getUserAvatarUrl(
  userId?: string,
  avatarUrl?: string,
  cacheBuster?: number,
): string | null {
  if (!avatarUrl || !userId) return null;

  const rawUrl = /^https?:\/\//i.test(avatarUrl)
    ? avatarUrl
    : `${env.VITE_API_BASE_URL.replace(/\/$/, '')}/api/v1/users/${userId}/avatar`;

  if (!cacheBuster) return rawUrl;
  const separator = rawUrl.includes('?') ? '&' : '?';
  return `${rawUrl}${separator}v=${cacheBuster}`;
}
