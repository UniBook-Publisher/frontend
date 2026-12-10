import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiClient } from '@/shared/api/client';
import type { components } from '@/shared/api/schema';

export type ContractItem = components['schemas']['ContractResponse'];
export type RoyaltyUpdateData = components['schemas']['RoyaltyUpdateRequest'];
export type PayoutSimulationData = components['schemas']['PayoutSimulationRequest'];
export type PayoutSimulationResult = components['schemas']['PayoutSimulationResponse'];

export const contractsRootKey = ['contracts'] as const;

export const contractsListKey = () => ['contracts', 'list'] as const;

export const contractByManuscriptKey = (manuscriptId: string) =>
  ['contracts', 'by-manuscript', manuscriptId] as const;

export const contractDetailKey = (id: string) => ['contracts', 'detail', id] as const;

export const payoutSimulationKey = (
  contractId: string,
  salesAmount: number,
  royaltyStrategyType: PayoutSimulationData['royaltyStrategyType'],
) => ['contracts', 'simulate-payout', contractId, salesAmount, royaltyStrategyType] as const;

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

export function useAllContractsQuery(enabled = true) {
  return useQuery({
    queryKey: contractsListKey(),
    enabled,
    queryFn: async () => {
      const { data, error } = await apiClient.GET('/api/v1/contracts', {} as never);

      if (error) {
        throw toApiError(error, 'Не вдалося завантажити список договорів');
      }

      const list = Array.isArray(data) ? data : data ? [data as unknown as ContractItem] : [];

      return [...list].sort((a, b) => {
        const timeA = a.created_at ? Date.parse(a.created_at) : 0;
        const timeB = b.created_at ? Date.parse(b.created_at) : 0;
        return timeB - timeA;
      });
    },
  });
}

export function useContractByManuscriptQuery(manuscriptId?: string, enabled = true) {
  return useQuery({
    queryKey: contractByManuscriptKey(manuscriptId ?? ''),
    enabled: enabled && Boolean(manuscriptId),
    queryFn: async (): Promise<ContractItem | null> => {
      if (!manuscriptId) {
        throw new Error('ID рукопису не вказано');
      }

      const { data, error, response } = await apiClient.GET('/api/v1/contracts', {
        params: {
          query: { manuscriptId },
        },
      });

      if (response.status === 404) {
        return null;
      }

      if (error) {
        throw toApiError(error, 'Не вдалося завантажити дані договору');
      }

      if (Array.isArray(data)) {
        return data[0] ?? null;
      }

      return data ?? null;
    },
  });
}

export function usePayoutSimulationQuery(
  contractId: string | undefined,
  salesAmount: number,
  royaltyStrategyType: PayoutSimulationData['royaltyStrategyType'],
  enabled = true,
) {
  return useQuery({
    queryKey: payoutSimulationKey(contractId ?? '', salesAmount, royaltyStrategyType),
    enabled: enabled && Boolean(contractId) && salesAmount > 0,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      if (!contractId) {
        throw new Error('ID договору не вказано');
      }

      const { data, error } = await apiClient.POST('/api/v1/contracts/{id}/simulate-payout', {
        params: {
          path: { id: contractId },
        },
        body: {
          salesAmount,
          royaltyStrategyType,
        },
      });

      if (error) {
        throw toApiError(error, 'Не вдалося розрахувати виплату роялті');
      }

      if (!data) {
        throw new Error('Порожня відповідь від симулятора виплат');
      }

      return data;
    },
  });
}

export function useUpdateContractRoyaltyMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ contractId, data }: { contractId: string; data: RoyaltyUpdateData }) => {
      const { data: updated, error } = await apiClient.PATCH('/api/v1/contracts/{id}/royalty', {
        params: {
          path: { id: contractId },
        },
        body: data,
      });

      if (error) {
        throw toApiError(error, 'Не вдалося оновити умови договору');
      }

      if (!updated) {
        throw new Error('Не вдалося отримати оновлений договір');
      }

      return updated;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: contractsRootKey });
    },
  });
}

export function useConfirmContractMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (contractId: string) => {
      const { data: confirmed, error } = await apiClient.POST('/api/v1/contracts/{id}/confirm', {
        params: {
          path: { id: contractId },
        },
      });

      if (error) {
        throw toApiError(error, 'Не вдалося підтвердити договір');
      }

      if (!confirmed) {
        throw new Error('Не вдалося отримати оновлений статус договору');
      }

      return confirmed;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: contractsRootKey });
    },
  });
}

export function useDeleteContractMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (contractId: string) => {
      const { error } = await apiClient.DELETE('/api/v1/contracts/{id}', {
        params: {
          path: { id: contractId },
        },
      });

      if (error) {
        throw toApiError(error, 'Не вдалося видалити договір');
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: contractsRootKey });
    },
  });
}
