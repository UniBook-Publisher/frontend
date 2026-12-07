import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiClient } from '@/shared/api/client';
import type { components } from '@/shared/api/schema';

export type GenreItem = components['schemas']['GenreResponse'];

export const genresQueryKey = ['genres', 'list'] as const;

export function useGenresQuery() {
  return useQuery({
    queryKey: genresQueryKey,
    queryFn: async () => {
      const { data } = await apiClient.GET('/api/v1/genres');
      return data ?? [];
    },
  });
}

export function useCreateGenreMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (genreName: string) => {
      const { data } = await apiClient.POST('/api/v1/genres', {
        body: { genreName },
      });
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: genresQueryKey });
    },
  });
}

export function useUpdateGenreMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, genreName }: { id: string; genreName: string }) => {
      const { data } = await apiClient.PUT('/api/v1/genres/{id}', {
        params: {
          path: { id },
        },
        body: { genreName },
      });
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: genresQueryKey });
    },
  });
}

export function useDeleteGenreMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.DELETE('/api/v1/genres/{id}', {
        params: {
          path: { id },
        },
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: genresQueryKey });
    },
  });
}
