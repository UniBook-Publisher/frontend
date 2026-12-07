import { LogOut } from 'lucide-react';
import { useState } from 'react';

import { useCurrentUserQuery } from '@/entities/user/api/use-current-user';
import { useLogoutMutation } from '@/features/auth';
import { Button } from '@/shared/ui/button';

import { ProfileCard } from './ui/ProfileCard';

export function ProfilePage() {
  const [confirmLogout, setConfirmLogout] = useState(false);

  const { data: user, isLoading, isError } = useCurrentUserQuery();
  const logoutMutation = useLogoutMutation();

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-8">
      {/* Заголовок сторінки та вихід з акаунта */}
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-2">
          <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            ОСОБИСТИЙ КАБІНЕТ
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-primary">Мій профіль</h1>
          <p className="text-sm text-foreground">Ваша особиста інформація та налаштування.</p>
        </div>

        <div className="shrink-0">
          {confirmLogout ? (
            <div className="flex h-8 items-center gap-2">
              <span className="text-xs font-medium text-muted-foreground">Вийти з акаунта?</span>
              <Button
                type="button"
                size="sm"
                disabled={logoutMutation.isPending}
                onClick={() => logoutMutation.mutate()}
                className="h-8 rounded-full bg-destructive px-3.5 text-xs font-medium text-destructive-foreground hover:bg-destructive/90"
              >
                {logoutMutation.isPending ? 'Вихід...' : 'Так, вийти'}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={logoutMutation.isPending}
                onClick={() => setConfirmLogout(false)}
                className="h-8 rounded-full border-input bg-transparent px-3.5 text-xs font-medium text-foreground hover:bg-muted"
              >
                Скасувати
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setConfirmLogout(true)}
              className="h-8 rounded-full border-input bg-transparent px-4 text-xs font-medium text-foreground hover:border-destructive hover:text-destructive"
            >
              <LogOut className="size-3.5" />
              <span>Вийти з акаунта</span>
            </Button>
          )}
        </div>
      </div>

      {/* Картка профілю */}
      {isLoading ? (
        <div className="animate-pulse rounded-2xl border border-input p-8">
          <div className="flex items-center gap-6">
            <div className="size-28 rounded-full bg-muted" />
            <div className="space-y-3">
              <div className="h-6 w-44 rounded bg-muted" />
              <div className="h-4 w-56 rounded bg-muted" />
            </div>
          </div>
          <hr className="my-6 border-input" />
          <div className="space-y-2">
            <div className="h-5 w-24 rounded bg-muted" />
            <div className="h-16 w-full rounded bg-muted" />
          </div>
        </div>
      ) : isError || !user ? (
        <div className="rounded-2xl border border-destructive/40 bg-muted p-6 text-sm text-destructive">
          Не вдалося завантажити дані профілю. Спробуйте оновити сторінку.
        </div>
      ) : (
        <ProfileCard user={user} />
      )}
    </div>
  );
}
