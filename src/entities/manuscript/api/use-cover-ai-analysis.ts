import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiClient } from '@/shared/api/client';
import type { components } from '@/shared/api/schema';

export type CoverAiAnalysisItem = components['schemas']['CoverAiAnalysisResponse'];

export const coverAiAnalysisRootKey = ['cover-ai-analysis'] as const;

export const coverAiAnalysisHistoryKey = (verdict?: string) =>
  ['cover-ai-analysis', 'history', verdict?.trim() || 'ALL'] as const;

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

export function useCoverAiAnalysisHistoryQuery(verdict?: string, enabled = true) {
  const normalizedVerdict = verdict?.trim() || undefined;

  return useQuery({
    queryKey: coverAiAnalysisHistoryKey(normalizedVerdict),
    enabled,
    queryFn: async () => {
      const { data, error } = await apiClient.GET(
        '/api/v1/covers/ai-analysis',
        normalizedVerdict
          ? ({
              params: {
                query: { verdict: normalizedVerdict },
              },
            } as never)
          : undefined,
      );

      if (error) {
        throw toApiError(error, 'Не вдалося завантажити історію AI-перевірок.');
      }

      return [...(data ?? [])].sort((a, b) => {
        const timeA = a.createdAt ? Date.parse(a.createdAt) : 0;
        const timeB = b.createdAt ? Date.parse(b.createdAt) : 0;
        return timeB - timeA;
      });
    },
  });
}

export function useAnalyzeCoverMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ file, manuscriptId }: { file: File; manuscriptId?: string }) => {
      const formData = new FormData();
      formData.append('file', file);

      const trimmedManuscriptId = manuscriptId?.trim();

      const { data, error } = await apiClient.POST('/api/v1/covers/ai-analysis', {
        params: trimmedManuscriptId
          ? {
              query: { manuscriptId: trimmedManuscriptId },
            }
          : undefined,
        body: formData as never,
        bodySerializer: () => formData,
      });

      if (error) {
        throw toApiError(error, 'Не вдалося виконати AI-аналіз обкладинки.');
      }

      if (!data) {
        throw new Error('Не вдалося отримати результат аналізу обкладинки.');
      }

      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: coverAiAnalysisRootKey });
    },
  });
}
