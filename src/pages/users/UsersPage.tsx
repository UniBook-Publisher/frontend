import { Search, UserPlus, X } from 'lucide-react';
import { useMemo, useState } from 'react';

import { useCurrentUserQuery } from '@/entities/user/api/use-current-user';
import { useUsersQuery } from '@/entities/user/api/use-users';
import { ROLE_LABELS, type UserRole } from '@/entities/user/model/user-helpers';
import { Button } from '@/shared/ui/button';

import { CreateStaffModal } from './ui/CreateStaffModal';
import { UserRowCard } from './ui/UserRowCard';

const FILTER_ROLES: UserRole[] = [
  'AUTHOR',
  'EDITOR',
  'DESIGNER',
  'CHIEF_EDITOR',
  'ACCOUNTANT',
  'ADMIN',
];

export function UsersPage() {
  const [selectedRole, setSelectedRole] = useState<UserRole | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const { data: currentUser } = useCurrentUserQuery();
  const isAdmin = currentUser?.role === 'ADMIN';

  const {
    data: users = [],
    isLoading,
    isError,
  } = useUsersQuery(selectedRole === 'ALL' ? undefined : selectedRole);

  const filteredUsers = useMemo(() => {
    const normalized = searchQuery.trim().toLowerCase();
    return [...users]
      .sort((a, b) => (a.display_name ?? '').localeCompare(b.display_name ?? '', 'uk'))
      .filter((item) =>
        normalized ? (item.display_name ?? '').toLowerCase().includes(normalized) : true,
      );
  }, [users, searchQuery]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-8">
      {/* Заголовок і кнопка додавання */}
      <div className="mb-6 space-y-4">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <h1 className="text-3xl font-bold tracking-tight text-primary">Користувачі</h1>
            <p className="text-xs text-muted-foreground">
              {isAdmin
                ? `Управління авторами та штатними працівниками видавництва (${users.length})`
                : `Команда видавництва та автори рукописів (${users.length})`}
            </p>
          </div>

          {isAdmin && (
            <Button
              type="button"
              variant="accent"
              size="sm"
              onClick={() => setIsCreateOpen(true)}
              className="h-9 self-start rounded-full px-5 text-xs font-medium sm:self-auto"
            >
              <UserPlus className="size-3.5" />
              <span>Додати співробітника</span>
            </Button>
          )}
        </div>

        {/* Рядок пошуку та фільтрації одразу під описом */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Пошук за ім'ям..."
              aria-label="Пошук користувача за ім'ям"
              className="flex h-9 w-full rounded-md border border-input bg-transparent pr-8 pl-9 text-sm text-foreground transition-colors placeholder:text-muted-foreground hover:border-primary/60 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:outline-none sm:w-64"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Очистити пошук"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground hover:text-primary"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <select
            aria-label="Фільтр за роллю"
            value={selectedRole}
            onChange={(e) => setSelectedRole(e.target.value as UserRole | 'ALL')}
            className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground transition-colors hover:border-primary/60 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:outline-none sm:w-52"
          >
            <option value="ALL">Усі ролі</option>
            {FILTER_ROLES.map((roleKey) => (
              <option key={roleKey} value={roleKey}>
                {ROLE_LABELS[roleKey]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Попап створення співробітника */}
      {isAdmin && isCreateOpen && <CreateStaffModal onClose={() => setIsCreateOpen(false)} />}

      {/* Список користувачів */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((item) => (
            <div
              key={item}
              className="flex h-18 animate-pulse items-center justify-between rounded-xl border border-border bg-muted/60 px-5"
            >
              <div className="flex items-center gap-3.5">
                <div className="size-10 rounded-full bg-card" />
                <div className="space-y-2">
                  <div className="h-4 w-40 rounded bg-card" />
                  <div className="h-3 w-56 rounded bg-card" />
                </div>
              </div>
              <div className="size-8 rounded-md bg-card" />
            </div>
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-destructive/40 bg-muted p-6 text-sm text-destructive">
          Не вдалося завантажити список користувачів. Спробуйте оновити сторінку.
        </div>
      ) : filteredUsers.length === 0 ? (
        <div className="rounded-xl border border-border/70 bg-background px-6 py-12 text-center">
          <p className="text-sm font-medium text-primary">Користувачів не знайдено</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Спробуйте змінити параметри пошуку або обрати іншу роль у фільтрі.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredUsers.map((user, index) => (
            <UserRowCard
              key={user.user_id ?? `user-${index}`}
              user={user}
              canDelete={isAdmin}
              isCurrentUser={Boolean(user.user_id && currentUser?.user_id === user.user_id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
