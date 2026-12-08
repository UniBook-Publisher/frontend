import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiClient } from '@/shared/api/client';
import type { components } from '@/shared/api/schema';

import type { UserRole } from '../model/user-helpers';

export type StaffCreatePayload = components['schemas']['StaffRequest'];

export const usersListRootKey = ['users', 'list'] as const;
export const usersQueryKey = (role?: UserRole) => ['users', 'list', role ?? 'ALL'] as const;

export function useUsersQuery(role?: UserRole) {
  return useQuery({
    queryKey: usersQueryKey(role),
    queryFn: async () => {
      const { data } = await apiClient.GET('/api/v1/users', {
        params: role ? { query: { role } } : undefined,
      });
      return data ?? [];
    },
  });
}

export function useCreateStaffMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (body: StaffCreatePayload) => {
      const { data } = await apiClient.POST('/api/v1/admin/staff', {
        body,
      });
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: usersListRootKey });
    },
  });
}

export function useDeleteUserMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.DELETE('/api/v1/admin/users/{id}', {
        params: {
          path: { id },
        },
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: usersListRootKey });
    },
  });
}
