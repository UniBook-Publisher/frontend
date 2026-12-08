import { Plus, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';

import {
  type ManuscriptItem,
  useManuscriptsQuery,
} from '@/entities/manuscript/api/use-manuscripts';
import type { ManuscriptStatus } from '@/entities/manuscript/model/manuscript-helpers';
import { useCurrentUserQuery } from '@/entities/user/api/use-current-user';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';

import { DeleteManuscriptModal } from './ui/DeleteManuscriptModal';
import { ManuscriptFormModal } from './ui/ManuscriptFormModal';
import { ManuscriptRowCard } from './ui/ManuscriptRowCard';
import { StatusFilterDropdown } from './ui/StatusFilterDropdown';

export function ManuscriptsPage() {
  const [selectedStatuses, setSelectedStatuses] = useState<ManuscriptStatus[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingManuscript, setEditingManuscript] = useState<ManuscriptItem | null>(null);
  const [deletingManuscript, setDeletingManuscript] = useState<ManuscriptItem | null>(null);

  const { data: currentUser, isLoading: isUserLoading } = useCurrentUserQuery();
  const role = currentUser?.role;
  const isAuthor = role === 'AUTHOR';
  const isAssignedStaff = role === 'EDITOR' || role === 'DESIGNER';

  const singleApiStatus = selectedStatuses.length === 1 ? selectedStatuses[0] : undefined;

  const {
    data: manuscripts = [],
    isLoading: isManuscriptsLoading,
    isError,
  } = useManuscriptsQuery({
    role,
    status: singleApiStatus,
    enabled: Boolean(role),
  });

  const isLoading = isUserLoading || isManuscriptsLoading;

  const filteredManuscripts = useMemo(() => {
    const normalizedSearch = searchQuery.trim().toLowerCase();

    return [...manuscripts]
      .sort((a, b) => {
        const timeA = a.submitted_at ? new Date(a.submitted_at).getTime() : 0;
        const timeB = b.submitted_at ? new Date(b.submitted_at).getTime() : 0;
        return timeB - timeA;
      })
      .filter((item) => {
        if (
          selectedStatuses.length > 0 &&
          (!item.status || !selectedStatuses.includes(item.status))
        ) {
          return false;
        }

        if (!normalizedSearch) return true;

        const matchesTitle = (item.title ?? '').toLowerCase().includes(normalizedSearch);
        const matchesAuthor =
          !isAuthor && (item.author_display_name ?? '').toLowerCase().includes(normalizedSearch);

        return matchesTitle || matchesAuthor;
      });
  }, [manuscripts, selectedStatuses, searchQuery, isAuthor]);

  const pageTitle = isAuthor
    ? 'Мої рукописи'
    : isAssignedStaff
      ? 'Призначені рукописи'
      : 'Рукописи';

  const pageSubtitle = isAuthor
    ? null
    : isAssignedStaff
      ? `Рукописи, призначені вам у роботу (${manuscripts.length})`
      : `Каталог поданих рукописів та проєктів видавництва (${manuscripts.length})`;

  const emptyStateDescription =
    searchQuery.trim() || selectedStatuses.length > 0
      ? 'Спробуйте змінити пошуковий запит або скинути фільтр за статусом.'
      : isAuthor
        ? 'Натисніть «Створити рукопис», щоб подати свій перший твір на розгляд видавництва.'
        : isAssignedStaff
          ? 'Коли головний редактор призначить вам рукопис, він з’явиться на цій сторінці.'
          : 'Нові подання авторів з’являться на цій сторінці автоматично.';

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-8">
      {/* Верхній блок: заголовок + пошук + фільтр за статусом + кнопка подачі для автора */}
      <div className="mb-7 space-y-4">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="space-y-1">
            <h1 className="text-3xl font-bold tracking-tight text-primary">{pageTitle}</h1>
            {pageSubtitle && <p className="text-xs text-muted-foreground">{pageSubtitle}</p>}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isAuthor ? 'Пошук за назвою...' : 'Пошук за назвою або автором...'}
                aria-label="Пошук рукопису"
                className="flex h-9 w-full rounded-md border border-input bg-transparent pr-8 pl-9
                text-sm text-foreground transition-colors hover:border-primary/60 focus-visible:ring-2
                focus-visible:ring-primary/20 focus-visible:outline-none sm:w-56"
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

            <StatusFilterDropdown
              selectedStatuses={selectedStatuses}
              onChange={setSelectedStatuses}
            />

            {isAuthor && (
              <Button
                type="button"
                variant="accent"
                size="sm"
                onClick={() => setIsCreateOpen(true)}
                className="h-9 rounded-full px-5 text-xs"
              >
                <Plus className="size-3.5" />
                <span>Створити рукопис</span>
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Заголовки колонок на десктопі */}
      {!isLoading && !isError && filteredManuscripts.length > 0 && (
        <div
          className={cn(
            'mb-2.5 hidden px-5 text-xs font-semibold text-primary lg:grid',
            isAuthor
              ? 'lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1.55fr)_176px_104px]'
              : 'lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1.65fr)_176px]',
          )}
        >
          <span>{isAuthor ? 'Назва рукопису' : 'Назва та автор'}</span>
          <span className="pl-5">Жанри</span>
          <span className="text-center">Статус</span>
          {isAuthor && <span className="sr-only">Дії</span>}
        </div>
      )}

      {/* Список рукописів */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((item) => (
            <div
              key={item}
              className="flex h-20 animate-pulse items-center justify-between rounded-xl border border-border bg-muted/60 px-5"
            >
              <div className="space-y-2">
                <div className="h-4 w-48 rounded bg-card" />
                <div className="h-3 w-28 rounded bg-card" />
              </div>
              <div className="hidden gap-2 sm:flex">
                <div className="h-6 w-20 rounded-full bg-card" />
                <div className="h-6 w-24 rounded-full bg-card" />
              </div>
              <div className="h-7 w-28 rounded-full bg-card" />
            </div>
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-destructive/40 bg-muted p-6 text-sm text-destructive">
          Не вдалося завантажити список рукописів. Спробуйте оновити сторінку.
        </div>
      ) : filteredManuscripts.length === 0 ? (
        <div className="rounded-xl border border-border/70 bg-background px-6 py-12 text-center">
          <p className="text-sm font-medium text-primary">
            {searchQuery.trim() || selectedStatuses.length > 0
              ? 'За обраними критеріями рукописів не знайдено'
              : isAuthor
                ? 'У вас ще немає поданих рукописів'
                : isAssignedStaff
                  ? 'Вам поки що не призначено жодного рукопису'
                  : 'У системі поки що немає рукописів'}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">{emptyStateDescription}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredManuscripts.map((manuscript, index) => (
            <ManuscriptRowCard
              key={manuscript.manuscript_id ?? `manuscript-${index}`}
              manuscript={manuscript}
              isAuthor={isAuthor}
              onEdit={setEditingManuscript}
              onDelete={setDeletingManuscript}
            />
          ))}
        </div>
      )}

      {/* Попапи для автора */}
      {isAuthor && isCreateOpen && (
        <ManuscriptFormModal mode="create" onClose={() => setIsCreateOpen(false)} />
      )}

      {isAuthor && editingManuscript && (
        <ManuscriptFormModal
          mode="edit"
          manuscript={editingManuscript}
          onClose={() => setEditingManuscript(null)}
        />
      )}

      {isAuthor && deletingManuscript && (
        <DeleteManuscriptModal
          manuscript={deletingManuscript}
          onClose={() => setDeletingManuscript(null)}
        />
      )}
    </div>
  );
}
