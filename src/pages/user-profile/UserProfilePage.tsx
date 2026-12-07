import { ArrowLeft } from 'lucide-react';
import { Navigate, useNavigate, useParams } from 'react-router';

import { useCurrentUserQuery } from '@/entities/user/api/use-current-user';
import { useUserProfileQuery } from '@/entities/user/api/use-user-profile';
import { ApiError } from '@/shared/api/problem-detail';
import { Button } from '@/shared/ui/button';

import { UserProfileCard } from './ui/UserProfileCard';

export function UserProfilePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { data: currentUser } = useCurrentUserQuery();
  const isOwnProfile = Boolean(id && currentUser?.user_id === id);

  const {
    data: user,
    isLoading,
    isError,
    error,
  } = useUserProfileQuery(isOwnProfile ? undefined : id);

  if (isOwnProfile) {
    return <Navigate to="/profile" replace />;
  }

  const isNotFound = error instanceof ApiError && error.problem.status === 404;

  const handleBack = () => {
    if (window.history.length > 1) {
      void navigate(-1);
    } else {
      void navigate('/');
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-8">
      {/* Навігація назад та заголовок */}
      <div className="mb-8 space-y-4">
        <button
          type="button"
          onClick={handleBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-primary"
        >
          <ArrowLeft className="size-3.5" />
          <span>Назад</span>
        </button>

        <div className="space-y-1.5">
          <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            УЧАСНИК ВИДАВНИЦТВА
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-primary">Профіль користувача</h1>
        </div>
      </div>

      {/* Стан завантаження / помилки / картка */}
      {isLoading ? (
        <div className="animate-pulse rounded-2xl border border-input p-8">
          <div className="flex items-center gap-6">
            <div className="size-28 rounded-full bg-muted" />
            <div className="space-y-3">
              <div className="h-6 w-44 rounded bg-muted" />
              <div className="h-4 w-36 rounded bg-muted" />
            </div>
          </div>
          <hr className="my-6 border-input" />
          <div className="space-y-2">
            <div className="h-5 w-32 rounded bg-muted" />
            <div className="h-16 w-full rounded bg-muted" />
          </div>
        </div>
      ) : isNotFound ? (
        <div className="space-y-4 rounded-2xl border border-input bg-muted/40 p-8 text-center">
          <p className="text-base font-bold text-primary">Користувача не знайдено</p>
          <p className="text-sm text-muted-foreground">
            Можливо, обліковий запис було видалено або посилання містить помилку.
          </p>
          <div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleBack}
              className="rounded-full px-5"
            >
              Повернутися назад
            </Button>
          </div>
        </div>
      ) : isError || !user ? (
        <div className="rounded-2xl border border-destructive/40 bg-muted p-6 text-sm text-destructive">
          Не вдалося завантажити профіль користувача. Спробуйте оновити сторінку.
        </div>
      ) : (
        <UserProfileCard user={user} />
      )}
    </div>
  );
}
