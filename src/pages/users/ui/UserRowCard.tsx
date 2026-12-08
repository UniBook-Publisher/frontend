import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';

import { useDeleteUserMutation } from '@/entities/user/api/use-users';
import { formatUserLocale, ROLE_LABELS } from '@/entities/user/model/user-helpers';
import { UserAvatar } from '@/entities/user/ui/UserAvatar';
import { ApiError } from '@/shared/api/problem-detail';
import type { components } from '@/shared/api/schema';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';

type UserItem = components['schemas']['UserResponse'];

type UserRowCardProps = {
  user: UserItem;
  canDelete: boolean;
  isCurrentUser: boolean;
};

export function UserRowCard({ user, canDelete, isCurrentUser }: UserRowCardProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const deleteUserMutation = useDeleteUserMutation();

  const profilePath = isCurrentUser ? '/profile' : `/users/${user.user_id}`;
  const showDeleteButton = canDelete && !isCurrentUser && Boolean(user.user_id);

  const handleDelete = () => {
    if (!user.user_id) return;

    deleteUserMutation.mutate(user.user_id, {
      onSuccess: () => {
        toast.success(`Користувача «${user.display_name || 'Без імені'}» видалено`);
      },
      onError: (error) => {
        toast.error(
          error instanceof ApiError
            ? error.message
            : 'Не вдалося видалити користувача. Можливо, він задіяний в активних проєктах.',
        );
        setConfirmDelete(false);
      },
    });
  };

  return (
    <article
      className={cn(
        'group relative rounded-xl border border-border bg-muted px-4 py-3.5 transition-colors sm:px-5',
        !confirmDelete && user.user_id && 'hover:border-primary/50 hover:bg-card/80',
      )}
    >
      {confirmDelete ? (
        <div className="flex min-h-10 flex-wrap items-center justify-between gap-3">
          <p className="min-w-0 text-xs font-medium text-foreground sm:text-sm">
            Остаточно видалити обліковий запис{' '}
            <span className="font-bold text-primary">«{user.display_name || 'Користувач'}»</span>?
          </p>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              size="xs"
              disabled={deleteUserMutation.isPending}
              onClick={handleDelete}
              className="h-8 rounded-full bg-destructive px-3.5 text-xs text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteUserMutation.isPending ? 'Видалення...' : 'Так, видалити'}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="xs"
              disabled={deleteUserMutation.isPending}
              onClick={() => setConfirmDelete(false)}
              className="h-8 rounded-full bg-background px-3.5 text-xs"
            >
              Скасувати
            </Button>
          </div>
        </div>
      ) : (
        <>
          {user.user_id && (
            <Link
              to={profilePath}
              aria-label={`Переглянути профіль ${user.display_name || 'користувача'}`}
              className="absolute inset-0 rounded-xl focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:outline-none"
            />
          )}

          <div className="flex items-center justify-between gap-4">
            {/* Ліва частина: аватар, ім'я, роль та опис */}
            <div className="flex min-w-0 flex-1 items-center gap-3.5">
              <UserAvatar
                userId={user.user_id}
                displayName={user.display_name}
                avatarUrl={user.avatar_url}
                size="sm"
                className="size-10 text-xs"
              />

              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="min-w-0 truncate text-sm font-bold text-primary transition-colors group-hover:text-accent">
                    {user.display_name || 'Користувач'}
                  </span>

                  {user.role && (
                    <span className="inline-flex h-5 shrink-0 items-center rounded-full border border-primary/20 bg-background px-2.5 text-[11px] font-semibold text-primary">
                      {ROLE_LABELS[user.role]}
                    </span>
                  )}

                  {isCurrentUser && (
                    <span className="text-[11px] font-medium text-muted-foreground">(Ви)</span>
                  )}
                </div>

                <p className="truncate text-xs text-muted-foreground">
                  {user.bio ? user.bio : `Локалізація: ${formatUserLocale(user.preferred_locale)}`}
                </p>
              </div>
            </div>

            {/* Права частина: лише кнопка видалення для ADMIN */}
            {showDeleteButton && (
              <div className="relative z-10 flex shrink-0 items-center border-l border-border pl-3.5">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  title="Видалити користувача"
                  aria-label={`Видалити користувача ${user.display_name || ''}`}
                  className="inline-flex size-8 items-center justify-center rounded-md border border-border bg-background text-destructive transition-colors hover:border-destructive hover:bg-destructive/10"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </article>
  );
}
