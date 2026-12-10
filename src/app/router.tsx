import { createBrowserRouter } from 'react-router';

import { GuestRoute, ProtectedRoute, RoleGuard } from '@/features/auth';
import { HomePage } from '@/pages/admin-dashboard/HomePage';
import { ChapterPreviewPage } from '@/pages/chapter-preview/ChapterPreviewPage.tsx';
import { ChapterDiffPage } from '@/pages/chapter-revisions/ChapterDiffPage.tsx';
import { ChapterRevisionsPage } from '@/pages/chapter-revisions/ChapterRevisionsPage.tsx';
import { ContractsPage } from '@/pages/contracts/ContractsPage.tsx';
import { CoverAiAnalysisPage } from '@/pages/cover-ai-analysis/CoverAiAnalysisPage.tsx';
import { ForbiddenPage } from '@/pages/errors/ForbiddenPage';
import { NotFoundPage } from '@/pages/errors/NotFoundPage';
import { RouteErrorPage } from '@/pages/errors/RouteErrorPage';
import { GenresPage } from '@/pages/genres/GenresPage.tsx';
import { LoginPage } from '@/pages/login/LoginPage';
import { ManuscriptDetailsPage } from '@/pages/manuscript-details/ManuscriptDetailsPage.tsx';
import { ManuscriptDraftPage } from '@/pages/manuscript-details/ManuscriptDraftPage.tsx';
import { ManuscriptsPage } from '@/pages/manuscripts/ManuscriptsPage.tsx';
import { NotificationsPage } from '@/pages/notifications/NotificationsPage.tsx';
import { ProfilePage } from '@/pages/profile/ProfilePage';
import { RegisterPage } from '@/pages/register/RegisterPage';
import { UserProfilePage } from '@/pages/user-profile/UserProfilePage.tsx';
import { UsersPage } from '@/pages/users/UsersPage.tsx';
import { MainLayout } from '@/widgets/layouts/ui/MainLayout';

export const router = createBrowserRouter([
  {
    errorElement: <RouteErrorPage />,
    children: [
      {
        element: <GuestRoute />,
        children: [
          { path: '/login', element: <LoginPage /> },
          { path: '/register', element: <RegisterPage /> },
        ],
      },
      { path: '/forbidden', element: <ForbiddenPage /> },
      {
        element: <ProtectedRoute />,
        children: [
          {
            element: <MainLayout />,
            children: [
              { index: true, element: <HomePage /> },
              { path: '/manuscripts', element: <ManuscriptsPage /> },
              { path: '/manuscripts/:id', element: <ManuscriptDetailsPage /> },
              { path: '/manuscripts/:id/draft', element: <ManuscriptDraftPage /> },
              {
                path: 'manuscripts/:manuscriptId/chapters/:chapterId',
                element: <ChapterPreviewPage />,
              },
              {
                path: 'manuscripts/:manuscriptId/chapters/:chapterId/revisions',
                element: <ChapterRevisionsPage />,
              },
              {
                path: 'manuscripts/:manuscriptId/chapters/:chapterId/diff',
                element: <ChapterDiffPage />,
              },
              { path: '/profile', element: <ProfilePage /> },
              { path: '/users/:id', element: <UserProfilePage /> },
              { path: '/notifications', element: <NotificationsPage /> },
              {
                element: <RoleGuard allow={['DESIGNER', 'CHIEF_EDITOR', 'ADMIN']} />,
                children: [{ path: '/covers/ai-analysis', element: <CoverAiAnalysisPage /> }],
              },
              {
                element: <RoleGuard allow={['ADMIN', 'CHIEF_EDITOR']} />,
                children: [{ path: '/users', element: <UsersPage /> }],
              },
              {
                element: <RoleGuard allow={['ADMIN']} />,
                children: [{ path: '/genres', element: <GenresPage /> }],
              },
              {
                element: <RoleGuard allow={['ACCOUNTANT', 'ADMIN']} />,
                children: [{ path: '/contracts', element: <ContractsPage /> }],
              },
            ],
          },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
