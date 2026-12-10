import { Navigate } from 'react-router';

import { useCurrentUserQuery } from '@/entities/user/api/use-current-user';
import { AdminDashboardPage } from '@/pages/admin-dashboard/AdminDashboardPage';

export function HomePage() {
  const { data: user, isLoading } = useCurrentUserQuery();

  if (isLoading) {
    return null;
  }

  if (user?.role === 'ADMIN') {
    return <AdminDashboardPage />;
  }

  return <Navigate to="/profile" replace />;
}
