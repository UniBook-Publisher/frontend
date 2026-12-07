import { useQuery } from '@tanstack/react-query';

import { apiClient } from '@/shared/api/client';

export const userProfileQueryKey = (userId: string) => ['users', userId, 'profile'] as const;

export function useUserProfileQuery(userId?: string) {
  return useQuery({
    queryKey: userProfileQueryKey(userId ?? ''),
    enabled: Boolean(userId),
    queryFn: async () => {
      if (!userId) throw new Error('Не вказано ідентифікатор користувача');

      const { data } = await apiClient.GET('/api/v1/users/{id}/profile', {
        params: {
          path: { id: userId },
        },
      });

      if (!data) throw new Error('Не вдалося завантажити профіль користувача');
      return data;
    },
  });
}
