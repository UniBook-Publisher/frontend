import type { components } from '@/shared/api/schema';

export type NotificationItem = components['schemas']['NotificationResponse'];
export type NotificationType = NonNullable<NotificationItem['type']>;

export const NOTIFICATION_TYPE_LABELS: Record<NotificationType, string> = {
  REVIEW_FEEDBACK: 'Обговорення',
  MANUSCRIPT_STATUS: 'Статус рукопису',
  ASSIGNMENT: 'Призначення',
  SYSTEM: 'Система',
};

export function formatNotificationType(type?: NotificationType): string {
  if (!type) return 'Сповіщення';
  return NOTIFICATION_TYPE_LABELS[type] ?? type;
}

const notificationDateFormatter = new Intl.DateTimeFormat('uk-UA', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export function formatNotificationDate(isoDate?: string): string {
  if (!isoDate) return '';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return '';
  return notificationDateFormatter.format(parsed);
}

export function getNotificationTargetUrl(notification: NotificationItem): string | null {
  const targetId = notification.target_id?.trim();
  if (!targetId) return null;

  return `/manuscripts/${targetId}`;
}
