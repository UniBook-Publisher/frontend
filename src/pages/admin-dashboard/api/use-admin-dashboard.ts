import { useQuery } from '@tanstack/react-query';

import { apiClient } from '@/shared/api/client';

export function useAdminDashboard() {
  return useQuery({
    queryKey: ['admin', 'dashboard'],
    queryFn: async () => {
      const { data } = await apiClient.GET('/api/v1/admin/dashboard');
      if (!data) throw new Error('Не вдалося завантажити статистику дашборду');
      return data;
    },
  });
}
