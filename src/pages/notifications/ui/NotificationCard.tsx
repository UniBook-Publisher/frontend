import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router';

import {
  formatNotificationDate,
  formatNotificationType,
  getNotificationTargetUrl,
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
  const targetUrl = getNotificationTargetUrl(notification);

  const handleNavigate = () => {
    if (!isRead && notification.id) {
      onMarkAsRead(notification.id);
    }
  };

  return (
    <article
      className={cn(
        'group relative rounded-xl border px-5 py-4 transition-colors sm:px-6',
        isRead ? 'border-border/60 bg-background' : 'border-border bg-muted',
        targetUrl &&
          (isRead
            ? 'hover:border-primary/50 hover:bg-muted/40'
            : 'hover:border-primary/50 hover:bg-card/80'),
      )}
    >
      {targetUrl && (
        <Link
          to={targetUrl}
          onClick={handleNavigate}
          aria-label={`Перейти до рукопису: ${notification.title || 'Сповіщення'}`}
          className="absolute inset-0 rounded-xl focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:outline-none"
        />
      )}

      {/* Верхній рядок: заголовок, бейдж типу та дата */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <h2
          className={cn(
            'inline-flex items-center gap-1.5 text-sm font-bold transition-colors sm:text-[15px]',
            isRead
              ? 'font-semibold text-muted-foreground group-hover:text-primary'
              : 'text-primary group-hover:text-accent',
          )}
        >
          <span>{notification.title || 'Сповіщення'}</span>
          {targetUrl && (
            <ArrowUpRight className="size-3.5 shrink-0 opacity-70 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" />
          )}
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
            className="relative z-10 shrink-0 self-start text-xs font-medium text-accent transition-opacity hover:underline disabled:opacity-50 sm:self-end"
          >
            Позначити як прочитане
          </button>
        )}
      </div>
    </article>
  );
}
