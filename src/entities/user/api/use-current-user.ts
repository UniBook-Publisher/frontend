import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiClient } from '@/shared/api/client';
import { buildMultipartFormData } from '@/shared/api/multipart';
import type { components } from '@/shared/api/schema';

export const currentUserQueryKey = ['users', 'me'] as const;

type UpdateProfilePayload = {
  data: components['schemas']['UserProfileUpdateRequest'];
  avatar?: File | null;
};

export function useCurrentUserQuery() {
  return useQuery({
    queryKey: currentUserQueryKey,
    queryFn: async () => {
      const { data } = await apiClient.GET('/api/v1/users/me');
      if (!data) throw new Error('Не вдалося завантажити профіль');
      return data;
    },
  });
}

export function useUpdateProfileMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ data: payload, avatar }: UpdateProfilePayload) => {
      const { data } = await apiClient.PUT('/api/v1/users/me', {
        body: { data: payload },
        bodySerializer: () => buildMultipartFormData(payload, { avatar }),
      });
      if (!data) throw new Error('Не вдалося оновити профіль');
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: currentUserQueryKey });
    },
  });
}
