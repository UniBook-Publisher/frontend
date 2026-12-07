import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiClient } from '@/shared/api/client';
import type { components } from '@/shared/api/schema';

import { unreadNotificationsQueryKey } from './use-unread-count';

type NotificationResponse = components['schemas']['NotificationResponse'];

export const notificationsQueryKey = ['notifications', 'list'] as const;

export function useNotificationsQuery() {
  return useQuery({
    queryKey: notificationsQueryKey,
    queryFn: async () => {
      const { data } = await apiClient.GET('/api/v1/notifications', {
        params: {
          query: { unreadOnly: false },
        },
      });
      return data ?? [];
    },
  });
}

export function useMarkNotificationReadMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.PATCH('/api/v1/notifications/{id}/read', {
        params: {
          path: { id },
        },
      });
    },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: notificationsQueryKey });
      await queryClient.cancelQueries({ queryKey: unreadNotificationsQueryKey });

      const previousList = queryClient.getQueryData<NotificationResponse[]>(notificationsQueryKey);
      const previousCount = queryClient.getQueryData<number>(unreadNotificationsQueryKey);

      const wasUnread = previousList?.some((item) => item.id === id && !item.is_read) ?? false;

      if (previousList) {
        queryClient.setQueryData<NotificationResponse[]>(
          notificationsQueryKey,
          previousList.map((item) => (item.id === id ? { ...item, is_read: true } : item)),
        );
      }

      if (wasUnread && typeof previousCount === 'number') {
        queryClient.setQueryData<number>(
          unreadNotificationsQueryKey,
          Math.max(0, previousCount - 1),
        );
      }

      return { previousList, previousCount };
    },
    onError: (_error, _id, context) => {
      if (context?.previousList) {
        queryClient.setQueryData(notificationsQueryKey, context.previousList);
      }
      if (typeof context?.previousCount === 'number') {
        queryClient.setQueryData(unreadNotificationsQueryKey, context.previousCount);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: notificationsQueryKey });
      void queryClient.invalidateQueries({ queryKey: unreadNotificationsQueryKey });
    },
  });
}

export function useMarkAllNotificationsReadMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      await apiClient.PATCH('/api/v1/notifications/read-all');
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: notificationsQueryKey });
      await queryClient.cancelQueries({ queryKey: unreadNotificationsQueryKey });

      const previousList = queryClient.getQueryData<NotificationResponse[]>(notificationsQueryKey);
      const previousCount = queryClient.getQueryData<number>(unreadNotificationsQueryKey);

      if (previousList) {
        queryClient.setQueryData<NotificationResponse[]>(
          notificationsQueryKey,
          previousList.map((item) => ({ ...item, is_read: true })),
        );
      }
      queryClient.setQueryData<number>(unreadNotificationsQueryKey, 0);

      return { previousList, previousCount };
    },
    onError: (_error, _vars, context) => {
      if (context?.previousList) {
        queryClient.setQueryData(notificationsQueryKey, context.previousList);
      }
      if (typeof context?.previousCount === 'number') {
        queryClient.setQueryData(unreadNotificationsQueryKey, context.previousCount);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: notificationsQueryKey });
      void queryClient.invalidateQueries({ queryKey: unreadNotificationsQueryKey });
    },
  });
}
