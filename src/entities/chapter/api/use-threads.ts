import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { apiClient } from '@/shared/api/client';
import type { components } from '@/shared/api/schema';

export type ThreadItem = components['schemas']['ThreadResponse'];
export type ThreadMessageItem = components['schemas']['ThreadMessageResponse'];
export type OpenThreadPayload = components['schemas']['OpenThreadRequest'];
export type ThreadStatusFilter = 'ALL' | 'OPEN' | 'RESOLVED';

export const chapterRevisionContentKey = (chapterId: string, versionNumber: number) =>
  ['chapters', 'detail', chapterId, 'content', versionNumber] as const;

export const chapterThreadsKey = (chapterId: string, status?: 'OPEN' | 'RESOLVED') =>
  ['chapters', 'detail', chapterId, 'threads', status ?? 'ALL'] as const;

export function useRevisionContentQuery(
  chapterId?: string,
  versionNumber?: number,
  enabled = true,
) {
  return useQuery({
    queryKey: chapterRevisionContentKey(chapterId ?? '', versionNumber ?? 0),
    enabled: Boolean(enabled && chapterId && typeof versionNumber === 'number'),
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      if (!chapterId || typeof versionNumber !== 'number') {
        throw new Error('Не вказано розділ або номер версії');
      }

      const { data } = await apiClient.GET(
        '/api/v1/chapters/{chapterId}/revisions/{versionNumber}/content',
        {
          params: {
            path: { chapterId, versionNumber },
          },
          parseAs: 'text',
        },
      );

      if (typeof data !== 'string') {
        throw new Error('Не вдалося завантажити текст версії розділу');
      }

      return data;
    },
  });
}

export function useChapterThreadsQuery(
  chapterId?: string,
  status?: 'OPEN' | 'RESOLVED',
  enabled = true,
) {
  return useQuery({
    queryKey: chapterThreadsKey(chapterId ?? '', status),
    enabled: Boolean(enabled && chapterId),
    queryFn: async () => {
      if (!chapterId) return [];

      const { data } = await apiClient.GET('/api/v1/chapters/{chapterId}/threads', {
        params: {
          path: { chapterId },
          query: status ? { status } : undefined,
        },
      });

      return data ?? [];
    },
  });
}

export function useManuscriptThreadsQuery(chapterIds: string[]) {
  const queries = useQueries({
    queries: chapterIds.map((chapterId) => ({
      queryKey: chapterThreadsKey(chapterId),
      enabled: Boolean(chapterId),
      queryFn: async (): Promise<ThreadItem[]> => {
        const { data } = await apiClient.GET('/api/v1/chapters/{chapterId}/threads', {
          params: {
            path: { chapterId },
          },
        });
        return data ?? [];
      },
    })),
  });

  const isLoading = queries.some((query) => query.isLoading);
  const isError = queries.some((query) => query.isError);

  const threads = useMemo(() => {
    const merged: ThreadItem[] = [];
    for (const query of queries) {
      if (query.data) {
        merged.push(...query.data);
      }
    }

    return merged.sort((a, b) => {
      const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
      const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
      return timeB - timeA;
    });
  }, [queries]);

  return {
    threads,
    isLoading,
    isError,
  };
}

function invalidateChapterThreads(
  queryClient: ReturnType<typeof useQueryClient>,
  chapterId: string,
) {
  return queryClient.invalidateQueries({
    queryKey: ['chapters', 'detail', chapterId, 'threads'],
  });
}

export function useOpenThreadMutation(chapterId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: OpenThreadPayload) => {
      const { data } = await apiClient.POST('/api/v1/chapters/{chapterId}/threads', {
        params: {
          path: { chapterId },
        },
        body: payload,
      });

      if (!data) {
        throw new Error('Не вдалося створити обговорення');
      }

      return data;
    },
    onSuccess: async () => {
      await invalidateChapterThreads(queryClient, chapterId);
    },
  });
}

export function useAddThreadMessageMutation(chapterId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ threadId, content }: { threadId: string; content: string }) => {
      const { data } = await apiClient.POST('/api/v1/threads/{id}/messages', {
        params: {
          path: { id: threadId },
        },
        body: { content },
      });

      if (!data) {
        throw new Error('Не вдалося надіслати повідомлення');
      }

      return data;
    },
    onSuccess: async () => {
      await invalidateChapterThreads(queryClient, chapterId);
    },
  });
}

export function useAcceptSuggestionMutation(chapterId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (threadId: string) => {
      const { data } = await apiClient.POST('/api/v1/threads/{id}/accept', {
        params: {
          path: { id: threadId },
        },
      });

      if (!data) {
        throw new Error('Не вдалося прийняти правку');
      }

      return data;
    },
    onSuccess: async () => {
      await Promise.all([
        invalidateChapterThreads(queryClient, chapterId),
        // Прийняття правки автоматично створює нову версію розділу
        queryClient.invalidateQueries({
          queryKey: ['chapters', 'detail', chapterId, 'revisions'],
        }),
      ]);
    },
  });
}

export function useRejectSuggestionMutation(chapterId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (threadId: string) => {
      const { data } = await apiClient.POST('/api/v1/threads/{id}/reject', {
        params: {
          path: { id: threadId },
        },
      });

      if (!data) {
        throw new Error('Не вдалося відхилити правку');
      }

      return data;
    },
    onSuccess: async () => {
      await invalidateChapterThreads(queryClient, chapterId);
    },
  });
}

export function useResolveThreadMutation(chapterId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (threadId: string) => {
      const { data } = await apiClient.PATCH('/api/v1/threads/{id}/resolve', {
        params: {
          path: { id: threadId },
        },
      });

      if (!data) {
        throw new Error('Не вдалося позначити обговорення як вирішене');
      }

      return data;
    },
    onSuccess: async () => {
      await invalidateChapterThreads(queryClient, chapterId);
    },
  });
}

export function useDeleteThreadMutation(chapterId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (threadId: string) => {
      await apiClient.DELETE('/api/v1/threads/{id}', {
        params: {
          path: { id: threadId },
        },
      });
    },
    onSuccess: async () => {
      await invalidateChapterThreads(queryClient, chapterId);
    },
  });
}
