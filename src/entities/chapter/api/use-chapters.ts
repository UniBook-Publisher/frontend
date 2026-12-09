import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiClient } from '@/shared/api/client';
import type { components } from '@/shared/api/schema';

export type ChapterItem = components['schemas']['ChapterResponse'];
export type ChapterCreationData = components['schemas']['ChapterCreationRequest'];
export type ChapterUpdateData = components['schemas']['ChapterUpdateRequest'];

export const manuscriptChaptersKey = (manuscriptId: string) =>
  ['manuscripts', 'detail', manuscriptId, 'chapters'] as const;

export function useChaptersQuery(manuscriptId?: string, enabled = true) {
  return useQuery({
    queryKey: manuscriptChaptersKey(manuscriptId ?? ''),
    enabled: enabled && Boolean(manuscriptId),
    queryFn: async () => {
      if (!manuscriptId) {
        throw new Error('ID рукопису не вказано');
      }

      const { data } = await apiClient.GET('/api/v1/manuscripts/{manuscriptId}/chapters', {
        params: {
          path: { manuscriptId },
        },
      });

      return data ?? [];
    },
  });
}

export function useCreateChapterMutation(manuscriptId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: ChapterCreationData) => {
      const { data: created } = await apiClient.POST(
        '/api/v1/manuscripts/{manuscriptId}/chapters',
        {
          params: {
            path: { manuscriptId },
          },
          body: data,
        },
      );

      return created;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: manuscriptChaptersKey(manuscriptId) });
    },
  });
}

export function useUpdateChapterMutation(manuscriptId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ chapterId, data }: { chapterId: string; data: ChapterUpdateData }) => {
      const { data: updated } = await apiClient.PUT('/api/v1/chapters/{chapterId}', {
        params: {
          path: { chapterId },
        },
        body: data,
      });

      return updated;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: manuscriptChaptersKey(manuscriptId) });
    },
  });
}

export function useDeleteChapterMutation(manuscriptId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (chapterId: string) => {
      await apiClient.DELETE('/api/v1/chapters/{chapterId}', {
        params: {
          path: { chapterId },
        },
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: manuscriptChaptersKey(manuscriptId) });
    },
  });
}
