import type { UserRole } from '@/entities/user/model/user-helpers';
import type { components } from '@/shared/api/schema';

export type ManuscriptStatus = NonNullable<components['schemas']['ManuscriptResponse']['status']>;

export const MY_MANUSCRIPTS_ROLES: readonly UserRole[] = ['AUTHOR', 'EDITOR', 'DESIGNER'];

export function usesMyManuscriptsEndpoint(role?: UserRole): boolean {
  return Boolean(role && MY_MANUSCRIPTS_ROLES.includes(role));
}

export const MANUSCRIPT_STATUSES: ManuscriptStatus[] = [
  'SUBMITTED',
  'POSTPONED',
  'IN_PROGRESS',
  'TEXT_APPROVED',
  'IN_DESIGN',
  'PUBLISHED',
  'REJECTED',
];

export const MANUSCRIPT_STATUS_LABELS: Record<ManuscriptStatus, string> = {
  SUBMITTED: 'Подано',
  POSTPONED: 'Відкладено',
  IN_PROGRESS: 'На редагуванні',
  TEXT_APPROVED: 'Схвалено',
  IN_DESIGN: 'На оформленні',
  PUBLISHED: 'Опубліковано',
  REJECTED: 'Відхилено',
};

export const MANUSCRIPT_STATUS_STYLES: Record<ManuscriptStatus, string> = {
  POSTPONED: 'border-muted-foreground/60 text-muted-foreground bg-background',
  SUBMITTED: 'border-sky-600/70 text-sky-700 bg-background',
  PUBLISHED: 'border-primary/70 text-primary bg-background',
  TEXT_APPROVED: 'border-emerald-600/70 text-emerald-700 bg-background',
  REJECTED: 'border-destructive/70 text-destructive bg-background',
  IN_DESIGN: 'border-purple-600/70 text-purple-700 bg-background',
  IN_PROGRESS: 'border-amber-600/70 text-amber-700 bg-background',
};

export function formatManuscriptDate(isoDate?: string): string {
  if (!isoDate) return '';

  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return '';

  return new Intl.DateTimeFormat('uk-UA', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(parsed);
}

export function formatManuscriptDateTime(isoDate?: string): string {
  if (!isoDate) return '';

  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return '';

  return new Intl.DateTimeFormat('uk-UA', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed);
}
