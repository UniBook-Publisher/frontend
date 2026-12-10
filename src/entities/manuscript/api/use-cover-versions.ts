import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiClient } from '@/shared/api/client';
import type { components } from '@/shared/api/schema';

import { manuscriptDetailKey, manuscriptsRootKey } from './use-manuscripts';

export type CoverVersionItem = components['schemas']['CoverVersionResponse'];

export const coverVersionsRootKey = ['cover-versions'] as const;

export const coverVersionsListKey = (manuscriptId: string) =>
  ['cover-versions', 'list', manuscriptId] as const;

function toApiError(error: unknown, fallbackMessage: string): Error {
  if (error instanceof Error) {
    return error;
  }

  const detail =
    error && typeof error === 'object' && 'detail' in error && typeof error.detail === 'string'
      ? error.detail
      : undefined;

  const apiError = new Error(detail || fallbackMessage);
  if (error && typeof error === 'object') {
    Object.assign(apiError, error);
  }
  return apiError;
}

export function useCoverVersionsQuery(manuscriptId: string, enabled = true) {
  return useQuery({
    queryKey: coverVersionsListKey(manuscriptId),
    enabled: Boolean(manuscriptId) && enabled,
    queryFn: async () => {
      const { data, error } = await apiClient.GET('/api/v1/manuscripts/{id}/cover-versions', {
        params: {
          path: { id: manuscriptId },
        },
      });

      if (error) {
        throw toApiError(error, 'Не вдалося завантажити версії обкладинки');
      }

      return [...(data ?? [])].sort(
        (a, b) =>
          (a.version_number ?? Number.MAX_SAFE_INTEGER) -
          (b.version_number ?? Number.MAX_SAFE_INTEGER),
      );
    },
  });
}

export function useUploadCoverVersionMutation(manuscriptId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);

      const { data, error } = await apiClient.POST('/api/v1/manuscripts/{id}/cover-versions', {
        params: {
          path: { id: manuscriptId },
        },
        body: formData as never,
        bodySerializer: () => formData,
      });

      if (error) {
        throw toApiError(error, 'Не вдалося завантажити версію обкладинки');
      }

      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: coverVersionsListKey(manuscriptId) });
      void queryClient.invalidateQueries({ queryKey: manuscriptDetailKey(manuscriptId) });
      void queryClient.invalidateQueries({ queryKey: manuscriptsRootKey });
    },
  });
}

export function useApproveCoverVersionMutation(manuscriptId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (versionNumber: number) => {
      const { data, error } = await apiClient.PATCH(
        '/api/v1/manuscripts/{manuscriptId}/cover-versions/{versionNumber}/approve',
        {
          params: {
            path: {
              manuscriptId,
              versionNumber,
            },
          },
        },
      );

      if (error) {
        throw toApiError(error, 'Не вдалося затвердити версію обкладинки');
      }

      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: coverVersionsListKey(manuscriptId) });
      void queryClient.invalidateQueries({ queryKey: manuscriptDetailKey(manuscriptId) });
      void queryClient.invalidateQueries({ queryKey: manuscriptsRootKey });
    },
  });
}
