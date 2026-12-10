import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { UserRole } from '@/entities/user/model/user-helpers';
import { apiClient } from '@/shared/api/client';
import { buildMultipartFormData } from '@/shared/api/multipart';
import type { components } from '@/shared/api/schema';

import { type ManuscriptStatus, usesMyManuscriptsEndpoint } from '../model/manuscript-helpers';

export type ManuscriptItem = components['schemas']['ManuscriptResponse'];
export type ManuscriptSubmissionData = components['schemas']['ManuscriptSubmissionRequest'];
export type ManuscriptUpdateData = components['schemas']['ManuscriptUpdateRequest'];
export type ManuscriptApprovalData = components['schemas']['ManuscriptApprovalRequest'];
export type ManuscriptPostponementData = components['schemas']['ManuscriptPostponementRequest'];
export type ManuscriptRejectionData = components['schemas']['ManuscriptRejectionRequest'];
export type WorkerWorkloadItem = components['schemas']['WorkerWorkloadResponse'];
export type TeamWorkloadRole = 'EDITOR' | 'DESIGNER';
export type ManuscriptAuditLogItem = components['schemas']['ManuscriptAuditLogResponse'];

export const manuscriptsRootKey = ['manuscripts'] as const;

export const manuscriptsListKey = (scope: 'my' | 'all', status?: ManuscriptStatus) =>
  ['manuscripts', 'list', scope, status ?? 'ALL'] as const;

export const manuscriptDetailKey = (id: string) => ['manuscripts', 'detail', id] as const;

export const workersWorkloadKey = (role: TeamWorkloadRole) =>
  ['manuscripts', 'team', 'workload', role] as const;

export const manuscriptAuditLogKey = (id: string) =>
  ['manuscripts', 'detail', id, 'audit-log'] as const;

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

type UseManuscriptsQueryOptions = {
  role?: UserRole;
  status?: ManuscriptStatus;
  enabled?: boolean;
};

export function useManuscriptsQuery({ role, status, enabled = true }: UseManuscriptsQueryOptions) {
  const isMyScope = usesMyManuscriptsEndpoint(role);
  const scope = isMyScope ? 'my' : 'all';

  return useQuery({
    queryKey: manuscriptsListKey(scope, status),
    enabled: enabled && Boolean(role),
    queryFn: async () => {
      if (isMyScope) {
        const { data } = await apiClient.GET('/api/v1/manuscripts/my', {
          params: status ? { query: { status } } : undefined,
        });
        return data ?? [];
      }

      const { data } = await apiClient.GET('/api/v1/manuscripts', {
        params: status ? { query: { status } } : undefined,
      });
      return data ?? [];
    },
  });
}

export function useManuscriptQuery(id?: string, enabled = true) {
  return useQuery({
    queryKey: manuscriptDetailKey(id ?? ''),
    enabled: enabled && Boolean(id),
    queryFn: async () => {
      if (!id) {
        throw new Error('ID рукопису не вказано');
      }

      const { data } = await apiClient.GET('/api/v1/manuscripts/{id}', {
        params: {
          path: { id },
        },
      });

      if (!data) {
        throw new Error('Рукопис не знайдено');
      }

      return data;
    },
  });
}

export function useSubmitManuscriptMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ data, draft }: { data: ManuscriptSubmissionData; draft: File }) => {
      const formData = buildMultipartFormData(data, { draft });

      const { data: created } = await apiClient.POST('/api/v1/manuscripts', {
        body: formData as never,
        bodySerializer: () => formData,
      });

      return created;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: manuscriptsRootKey });
    },
  });
}

export function useUpdateManuscriptMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      data,
      draft,
    }: {
      id: string;
      data: ManuscriptUpdateData;
      draft?: File | null;
    }) => {
      const formData = buildMultipartFormData(data, draft ? { draft } : undefined);

      const { data: updated } = await apiClient.PUT('/api/v1/manuscripts/{id}', {
        params: {
          path: { id },
        },
        body: formData as never,
        bodySerializer: () => formData,
      });

      return updated;
    },
    onSuccess: (_updated, variables) => {
      void queryClient.invalidateQueries({ queryKey: manuscriptsRootKey });
      void queryClient.invalidateQueries({ queryKey: manuscriptDetailKey(variables.id) });
    },
  });
}

export function useDeleteManuscriptMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.DELETE('/api/v1/manuscripts/{id}', {
        params: {
          path: { id },
        },
      });
    },
    onSuccess: (_deleted, id) => {
      void queryClient.invalidateQueries({ queryKey: manuscriptsRootKey });
      queryClient.removeQueries({ queryKey: manuscriptDetailKey(id) });
    },
  });
}

export function useWorkersWorkloadQuery(role: TeamWorkloadRole, enabled = true) {
  return useQuery({
    queryKey: workersWorkloadKey(role),
    enabled,
    queryFn: async () => {
      const { data } = await apiClient.GET('/api/v1/manuscripts/team/workload', {
        params: {
          query: { role },
        },
      });
      return data ?? [];
    },
  });
}

export function useApproveManuscriptMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: ManuscriptApprovalData }) => {
      const { data: updated } = await apiClient.POST('/api/v1/manuscripts/{id}/approve', {
        params: {
          path: { id },
        },
        body: data,
      });
      return updated;
    },
    onSuccess: (_updated, variables) => {
      void queryClient.invalidateQueries({ queryKey: manuscriptsRootKey });
      void queryClient.invalidateQueries({ queryKey: manuscriptDetailKey(variables.id) });
    },
  });
}

export function usePostponeManuscriptMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: ManuscriptPostponementData }) => {
      const { data: updated } = await apiClient.POST('/api/v1/manuscripts/{id}/postpone', {
        params: {
          path: { id },
        },
        body: data,
      });
      return updated;
    },
    onSuccess: (_updated, variables) => {
      void queryClient.invalidateQueries({ queryKey: manuscriptsRootKey });
      void queryClient.invalidateQueries({ queryKey: manuscriptDetailKey(variables.id) });
    },
  });
}

export function useRejectManuscriptMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: ManuscriptRejectionData }) => {
      const { data: updated } = await apiClient.POST('/api/v1/manuscripts/{id}/reject', {
        params: {
          path: { id },
        },
        body: data,
      });
      return updated;
    },
    onSuccess: (_updated, variables) => {
      void queryClient.invalidateQueries({ queryKey: manuscriptsRootKey });
      void queryClient.invalidateQueries({ queryKey: manuscriptDetailKey(variables.id) });
    },
  });
}

export function useFinalizeManuscriptTextMutation(manuscriptId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.POST('/api/v1/manuscripts/{id}/finalize-text', {
        params: {
          path: { id: manuscriptId },
        },
      });

      if (!data) {
        throw new Error('Не вдалося завершити редактуру рукопису');
      }

      return data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['manuscripts'] });
    },
  });
}

export function useAssignDesignerMutation(manuscriptId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (designerId: string) => {
      const { data } = await apiClient.POST('/api/v1/manuscripts/{id}/assign-designer', {
        params: {
          path: { id: manuscriptId },
        },
        body: {
          designer_id: designerId,
        },
      });

      if (!data) {
        throw new Error('Не вдалося призначити дизайнера обкладинки');
      }

      return data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['manuscripts'] });
    },
  });
}

export function usePublishManuscriptMutation(manuscriptId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.POST('/api/v1/manuscripts/{id}/publish', {
        params: {
          path: { id: manuscriptId },
        },
      });

      if (!data) {
        throw new Error('Не вдалося опублікувати книгу');
      }

      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: manuscriptsRootKey });
      void queryClient.invalidateQueries({ queryKey: manuscriptDetailKey(manuscriptId) });
    },
  });
}

export function useManuscriptAuditLogQuery(manuscriptId?: string, enabled = true) {
  return useQuery({
    queryKey: manuscriptAuditLogKey(manuscriptId ?? ''),
    enabled: enabled && Boolean(manuscriptId),
    queryFn: async () => {
      if (!manuscriptId) {
        throw new Error('ID рукопису не вказано');
      }

      const { data, error } = await apiClient.GET('/api/v1/manuscripts/{id}/audit-log', {
        params: {
          path: { id: manuscriptId },
        },
      });

      if (error) {
        throw toApiError(error, 'Не вдалося завантажити історію змін статусів');
      }

      return [...(data ?? [])].sort((a, b) => {
        const timeA = a.timestamp ? Date.parse(a.timestamp) : 0;
        const timeB = b.timestamp ? Date.parse(b.timestamp) : 0;
        return timeB - timeA;
      });
    },
  });
}
