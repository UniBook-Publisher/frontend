import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiClient } from '@/shared/api/client';
import type { components } from '@/shared/api/schema';

export type RevisionItem = components['schemas']['RevisionResponse'];

export type DiffLineItem = components['schemas']['DiffLine'];
export type DiffResponseData = components['schemas']['DiffResponse'];

export const chapterRevisionsKey = (chapterId: string) =>
  ['chapters', 'detail', chapterId, 'revisions'] as const;

export const chapterDiffKey = (chapterId: string, fromRevisionId: string, toRevisionId: string) =>
  ['chapters', 'detail', chapterId, 'diff', fromRevisionId, toRevisionId] as const;

const REVISION_ROLE_LABELS: Record<string, string> = {
  AUTHOR: 'Автор',
  EDITOR: 'Редактор тексту',
  CHIEF_EDITOR: 'Головний редактор',
  DESIGNER: 'Дизайнер обкладинки',
};

export function formatRevisionRole(role?: string): string {
  if (!role) return '—';
  return REVISION_ROLE_LABELS[role] ?? role;
}

const revisionDateFormatter = new Intl.DateTimeFormat('uk-UA', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export function formatRevisionDate(isoDate?: string): string {
  if (!isoDate) return '—';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return '—';
  return revisionDateFormatter.format(parsed);
}

export function useChapterRevisionsQuery(chapterId?: string, enabled = true) {
  return useQuery({
    queryKey: chapterRevisionsKey(chapterId ?? ''),
    enabled: enabled && Boolean(chapterId),
    queryFn: async () => {
      if (!chapterId) {
        throw new Error('ID розділу не вказано');
      }

      const { data } = await apiClient.GET('/api/v1/chapters/{chapterId}/revisions', {
        params: {
          path: { chapterId },
        },
      });

      return data ?? [];
    },
  });
}

export function useUploadRevisionMutation(chapterId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (file: File) => {
      const { data } = await apiClient.POST('/api/v1/chapters/{chapterId}/revisions', {
        params: {
          path: { chapterId },
        },
        body: {
          file: file as unknown as string,
        },
        bodySerializer: () => {
          const formData = new FormData();
          formData.append('file', file);
          return formData;
        },
      });

      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: chapterRevisionsKey(chapterId) });
    },
  });
}

export function useChapterDiffQuery(
  chapterId?: string,
  fromRevisionId?: string,
  toRevisionId?: string,
) {
  return useQuery({
    queryKey: chapterDiffKey(chapterId ?? '', fromRevisionId ?? '', toRevisionId ?? ''),
    enabled: Boolean(chapterId && fromRevisionId && toRevisionId),
    queryFn: async () => {
      if (!chapterId || !fromRevisionId || !toRevisionId) {
        throw new Error('Не вказано параметри для порівняння версій');
      }

      const { data } = await apiClient.GET('/api/v1/{chapterId}/diff', {
        params: {
          path: { chapterId },
          query: {
            fromRevisionId,
            toRevisionId,
          } as unknown as {
            request: components['schemas']['DiffRequest'];
          },
        },
      });

      if (!data) {
        throw new Error('Не вдалося отримати результат порівняння версій');
      }

      return data;
    },
  });
}
