import { useQuery } from '@tanstack/react-query';

import { apiClient } from '@/shared/api/client';

export const unreadNotificationsQueryKey = ['notifications', 'unread-count'] as const;

export function useUnreadNotificationsCountQuery() {
  return useQuery({
    queryKey: unreadNotificationsQueryKey,
    queryFn: async () => {
      const { data } = await apiClient.GET('/api/v1/notifications/unread-count');
      return data?.unread_count ?? 0;
    },
    refetchInterval: 60_000,
  });
}
