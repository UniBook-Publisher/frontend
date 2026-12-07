import { useMemo, useState } from 'react';
import { toast } from 'sonner';

import {
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  useNotificationsQuery,
} from '@/entities/notification/api/use-notifications';
import { useUnreadNotificationsCountQuery } from '@/entities/notification/api/use-unread-count';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';

import { NotificationCard } from './ui/NotificationCard';

type NotificationTab = 'all' | 'unread' | 'read';

export function NotificationsPage() {
  const [activeTab, setActiveTab] = useState<NotificationTab>('all');

  const { data: notifications = [], isLoading, isError } = useNotificationsQuery();
  const { data: serverUnreadCount } = useUnreadNotificationsCountQuery();

  const markReadMutation = useMarkNotificationReadMutation();
  const markAllReadMutation = useMarkAllNotificationsReadMutation();

  const unreadCount = useMemo(() => {
    if (!isLoading) {
      return notifications.filter((item) => !item.is_read).length;
    }
    return serverUnreadCount ?? 0;
  }, [isLoading, notifications, serverUnreadCount]);

  const filteredNotifications = useMemo(() => {
    if (activeTab === 'unread') {
      return notifications.filter((item) => !item.is_read);
    }
    if (activeTab === 'read') {
      return notifications.filter((item) => Boolean(item.is_read));
    }
    return notifications;
  }, [activeTab, notifications]);

  const handleMarkAllRead = () => {
    markAllReadMutation.mutate(undefined, {
      onSuccess: () => {
        toast.success('Усі сповіщення позначено як прочитані');
      },
    });
  };

  const tabs: { id: NotificationTab; label: string; count?: number }[] = [
    { id: 'all', label: 'Усі' },
    { id: 'unread', label: 'Непрочитані', count: unreadCount },
    { id: 'read', label: 'Прочитані' },
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-8">
      {/* Заголовок і масова дія */}
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <h1 className="text-3xl font-bold tracking-tight text-primary">Сповіщення</h1>

        <Button
          type="button"
          variant="accent"
          size="sm"
          disabled={unreadCount === 0 || markAllReadMutation.isPending}
          onClick={handleMarkAllRead}
          className="h-9 self-start rounded-full px-5 text-xs font-medium sm:self-auto"
        >
          {markAllReadMutation.isPending ? 'Оновлення...' : 'Позначити усі як прочитані'}
        </Button>
      </div>

      {/* Вкладки фільтрації */}
      <div
        role="tablist"
        aria-label="Фільтр сповіщень"
        className="mb-6 flex border-b border-border sticky top-16 z-20 bg-background/95 pt-6 backdrop-blur-xs"
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'relative -mb-px flex min-w-28 items-center justify-center gap-2 border-b-2 px-5 py-2.5 text-sm transition-colors',
                isActive
                  ? 'border-accent font-semibold text-primary'
                  : 'border-transparent font-medium text-foreground/80 hover:text-primary',
              )}
            >
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && tab.count > 0 && (
                <span className="inline-flex size-5 items-center justify-center rounded-full bg-accent text-[11px] leading-none font-bold text-accent-foreground">
                  {tab.count > 99 ? '99+' : tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Список сповіщень */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="animate-pulse rounded-xl border border-border bg-muted/50 p-5"
            >
              <div className="flex items-center justify-between gap-4">
                <div className="h-4 w-48 rounded bg-card" />
                <div className="h-5 w-28 rounded-full bg-card" />
              </div>
              <div className="mt-3 h-4 w-3/4 rounded bg-card" />
            </div>
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-destructive/40 bg-muted p-6 text-sm text-destructive">
          Не вдалося завантажити сповіщення. Спробуйте оновити сторінку.
        </div>
      ) : filteredNotifications.length === 0 ? (
        <div className="rounded-xl border border-border/70 bg-background px-6 py-12 text-center">
          <p className="text-sm font-medium text-primary">
            {activeTab === 'unread'
              ? 'Немає непрочитаних сповіщень'
              : activeTab === 'read'
                ? 'Історія прочитаних сповіщень порожня'
                : 'У вас поки немає жодного сповіщення'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredNotifications.map((notification, index) => (
            <NotificationCard
              key={notification.id ?? `notification-${index}`}
              notification={notification}
              isMarkingRead={
                markReadMutation.isPending && markReadMutation.variables === notification.id
              }
              onMarkAsRead={(id) => markReadMutation.mutate(id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
