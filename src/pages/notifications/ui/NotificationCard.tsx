import {
  formatNotificationDate,
  formatNotificationType,
  type NotificationItem,
} from '@/entities/notification/model/notification-helpers';
import { cn } from '@/shared/lib/utils';

type NotificationCardProps = {
  notification: NotificationItem;
  onMarkAsRead: (id: string) => void;
  isMarkingRead?: boolean;
};

export function NotificationCard({
  notification,
  onMarkAsRead,
  isMarkingRead = false,
}: NotificationCardProps) {
  const isRead = Boolean(notification.is_read);
  const formattedDate = formatNotificationDate(notification.created_at);
  const typeLabel = formatNotificationType(notification.type);

  return (
    <article
      className={cn(
        'rounded-xl border px-5 py-4 transition-colors sm:px-6',
        isRead ? 'border-border/60 bg-background' : 'border-border bg-muted',
      )}
    >
      {/* Верхній рядок: заголовок, бейдж типу та дата */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <h2
          className={cn(
            'text-sm font-bold sm:text-[15px]',
            isRead ? 'font-semibold text-muted-foreground' : 'text-primary',
          )}
        >
          {notification.title || 'Сповіщення'}
        </h2>

        <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end sm:gap-6">
          <span
            className={cn(
              'inline-flex min-w-32 items-center justify-center rounded-full border px-4 py-0.5 text-xs font-medium',
              isRead ? 'border-border/70 text-muted-foreground' : 'border-accent/60 text-accent',
            )}
          >
            {typeLabel}
          </span>

          {formattedDate && (
            <time
              dateTime={notification.created_at}
              className={cn(
                'shrink-0 text-xs tabular-nums',
                isRead ? 'text-muted-foreground' : 'text-foreground',
              )}
            >
              {formattedDate}
            </time>
          )}
        </div>
      </div>

      {/* Нижній рядок: текст повідомлення та кнопка прочитання */}
      <div className="mt-3 flex flex-col justify-between gap-2 sm:flex-row sm:items-end sm:gap-6">
        <p
          className={cn(
            'text-sm leading-relaxed',
            isRead ? 'text-muted-foreground' : 'text-foreground',
          )}
        >
          {notification.message}
        </p>

        {!isRead && notification.id && (
          <button
            type="button"
            disabled={isMarkingRead}
            onClick={() => onMarkAsRead(notification.id!)}
            className="shrink-0 self-start text-xs font-medium text-accent transition-opacity hover:underline disabled:opacity-50 sm:self-end"
          >
            Позначити як прочитане
          </button>
        )}
      </div>
    </article>
  );
}
