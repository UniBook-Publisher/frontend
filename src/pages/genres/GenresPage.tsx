import { Plus, Search, X } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';

import { useCreateGenreMutation, useGenresQuery } from '@/entities/genre/api/use-genres';
import { ApiError } from '@/shared/api/problem-detail';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';

import { GenreRowCard } from './ui/GenreRowCard';

export function GenresPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [newGenreName, setNewGenreName] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);

  const createInputRef = useRef<HTMLInputElement>(null);
  const { data: genres = [], isLoading, isError } = useGenresQuery();
  const createMutation = useCreateGenreMutation();

  const filteredGenres = useMemo(() => {
    const normalizedSearch = searchQuery.trim().toLowerCase();
    return [...genres]
      .sort((a, b) => (a.genreName ?? '').localeCompare(b.genreName ?? '', 'uk'))
      .filter((item) =>
        normalizedSearch ? (item.genreName ?? '').toLowerCase().includes(normalizedSearch) : true,
      );
  }, [genres, searchQuery]);

  const openCreateForm = () => {
    setCreateError(null);
    setNewGenreName('');
    setIsCreating(true);
    requestAnimationFrame(() => createInputRef.current?.focus());
  };

  const closeCreateForm = () => {
    setIsCreating(false);
    setNewGenreName('');
    setCreateError(null);
  };

  const handleCreate = () => {
    const trimmed = newGenreName.trim();
    if (!trimmed) {
      setCreateError('Введіть назву нового жанру');
      return;
    }

    createMutation.mutate(trimmed, {
      onSuccess: () => {
        closeCreateForm();
        toast.success(`Жанр «${trimmed}» додано`);
      },
      onError: (error) => {
        if (error instanceof ApiError && error.problem.status === 409) {
          setCreateError('Жанр із такою назвою вже існує');
        } else {
          setCreateError(error instanceof ApiError ? error.message : 'Не вдалося створити жанр');
        }
      },
    });
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-8">
      {/* Шапка: заголовок зліва, пошук та кнопка створення праворуч */}
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight text-primary">Жанри</h1>
          <p className="text-xs text-muted-foreground">
            Довідник літературних жанрів для класифікації рукописів ({genres.length})
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          {/* Поле пошуку */}
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Пошук за назвою..."
              aria-label="Пошук жанру за назвою"
              className="flex h-9 w-full rounded-md border border-input bg-transparent pr-8 pl-9 text-sm
              text-foreground transition-colors hover:border-primary/60 focus-visible:ring-2
              focus-visible:ring-primary/20 focus-visible:outline-none sm:w-64"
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

          <Button
            type="button"
            variant="accent"
            size="sm"
            onClick={openCreateForm}
            disabled={isCreating}
            className="h-9 rounded-full px-5 text-xs font-medium"
          >
            <Plus className="size-4" />
            <span>Додати жанр</span>
          </Button>
        </div>
      </div>

      {/* Інлайн-панель додавання нового жанру */}
      {isCreating && (
        <div className="mb-6 rounded-xl border border-primary/30 bg-muted p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <input
              ref={createInputRef}
              type="text"
              maxLength={100}
              disabled={createMutation.isPending}
              value={newGenreName}
              placeholder="Наприклад: Наукова фантастика"
              aria-label="Назва нового жанру"
              onChange={(e) => {
                setNewGenreName(e.target.value);
                if (createError) setCreateError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleCreate();
                } else if (e.key === 'Escape') {
                  closeCreateForm();
                }
              }}
              aria-invalid={Boolean(createError)}
              className={cn(
                'flex h-9 flex-1 rounded-md border border-input bg-background px-3.5 text-sm ' +
                  'text-foreground transition-colors focus-visible:ring-2 focus-visible:ring-primary/20 ' +
                  'focus-visible:outline-none disabled:opacity-50',
                createError && 'border-destructive',
              )}
            />
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="accent"
                size="sm"
                className="h-9 rounded-full px-5 text-xs"
                disabled={createMutation.isPending}
                onClick={handleCreate}
              >
                {createMutation.isPending ? 'Створення...' : 'Створити'}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 rounded-full bg-background px-4 text-xs"
                disabled={createMutation.isPending}
                onClick={closeCreateForm}
              >
                Скасувати
              </Button>
            </div>
          </div>
          {createError && (
            <p className="mt-1.5 text-[11px] font-medium text-destructive">{createError}</p>
          )}
        </div>
      )}

      {/* Сітка жанрів */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {[1, 2, 3, 4, 5, 6].map((item) => (
            <div
              key={item}
              className="flex h-14 animate-pulse items-center justify-between rounded-xl border border-border bg-muted/60 px-4"
            >
              <div className="h-4 w-36 rounded bg-card" />
              <div className="flex gap-1.5">
                <div className="size-8 rounded-md bg-card" />
                <div className="size-8 rounded-md bg-card" />
              </div>
            </div>
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-destructive/40 bg-muted p-6 text-sm text-destructive">
          Не вдалося завантажити список жанрів. Спробуйте оновити сторінку.
        </div>
      ) : filteredGenres.length === 0 ? (
        <div className="rounded-xl border border-border/70 bg-background px-6 py-12 text-center">
          <p className="text-sm font-medium text-primary">
            {searchQuery.trim()
              ? `За запитом «${searchQuery.trim()}» жанрів не знайдено`
              : 'Довідник жанрів поки що порожній'}
          </p>
          {!searchQuery.trim() && (
            <p className="mt-1 text-xs text-muted-foreground">
              Натисніть «Додати жанр», щоб створити перший жанр для рукописів.
            </p>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filteredGenres.map((genre, index) => (
            <GenreRowCard key={genre.genre_id ?? `genre-${index}`} genre={genre} />
          ))}
        </div>
      )}
    </div>
  );
}
