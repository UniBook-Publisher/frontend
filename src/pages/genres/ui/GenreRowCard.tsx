import { Pencil, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';

import {
  type GenreItem,
  useDeleteGenreMutation,
  useUpdateGenreMutation,
} from '@/entities/genre/api/use-genres';
import { ApiError } from '@/shared/api/problem-detail';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';

type GenreRowCardProps = {
  genre: GenreItem;
};

type CardMode = 'view' | 'edit' | 'confirm-delete';

export function GenreRowCard({ genre }: GenreRowCardProps) {
  const [mode, setMode] = useState<CardMode>('view');
  const [draftName, setDraftName] = useState(genre.genreName ?? '');
  const [errorText, setErrorText] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const updateMutation = useUpdateGenreMutation();
  const deleteMutation = useDeleteGenreMutation();

  const isBusy = updateMutation.isPending || deleteMutation.isPending;

  const startEditing = () => {
    setErrorText(null);
    setDraftName(genre.genreName ?? '');
    setMode('edit');
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const resetMode = () => {
    setMode('view');
    setErrorText(null);
    setDraftName(genre.genreName ?? '');
  };

  const handleSave = () => {
    const trimmed = draftName.trim();
    if (!trimmed) {
      setErrorText('Введіть назву жанру');
      return;
    }

    if (trimmed === genre.genreName) {
      resetMode();
      return;
    }

    if (!genre.genre_id) return;

    updateMutation.mutate(
      { id: genre.genre_id, genreName: trimmed },
      {
        onSuccess: () => {
          setMode('view');
          setErrorText(null);
          toast.success('Назву жанру оновлено');
        },
        onError: (error) => {
          if (error instanceof ApiError && error.problem.status === 409) {
            setErrorText('Жанр із такою назвою вже існує');
          } else {
            setErrorText(error instanceof ApiError ? error.message : 'Не вдалося оновити жанр');
          }
        },
      },
    );
  };

  const handleDelete = () => {
    if (!genre.genre_id) return;

    deleteMutation.mutate(genre.genre_id, {
      onSuccess: () => {
        toast.success(`Жанр «${genre.genreName}» видалено`);
      },
      onError: (error) => {
        toast.error(
          error instanceof ApiError
            ? error.message
            : 'Не вдалося видалити жанр. Можливо, він використовується в рукописах.',
        );
        resetMode();
      },
    });
  };

  return (
    <div className="rounded-xl border border-border bg-muted px-4 py-3 transition-colors">
      {mode === 'edit' ? (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={inputRef}
              type="text"
              maxLength={100}
              disabled={isBusy}
              value={draftName}
              aria-label="Назва жанру"
              onChange={(e) => {
                setDraftName(e.target.value);
                if (errorText) setErrorText(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSave();
                } else if (e.key === 'Escape') {
                  resetMode();
                }
              }}
              aria-invalid={Boolean(errorText)}
              className={cn(
                'flex h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm ' +
                  'text-foreground transition-colors focus-visible:ring-2 focus-visible:ring-primary/20 ' +
                  'focus-visible:outline-none disabled:opacity-50',
                errorText && 'border-destructive',
              )}
            />
            <Button
              type="button"
              variant="accent"
              size="xs"
              className="h-8 rounded-full px-3.5"
              disabled={isBusy}
              onClick={handleSave}
            >
              {updateMutation.isPending ? 'Збереження...' : 'Зберегти'}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="xs"
              className="h-8 rounded-full bg-background px-3.5"
              disabled={isBusy}
              onClick={resetMode}
            >
              Скасувати
            </Button>
          </div>
          {errorText && <p className="text-[11px] font-medium text-destructive">{errorText}</p>}
        </div>
      ) : mode === 'confirm-delete' ? (
        <div className="flex min-h-8 flex-wrap items-center justify-between gap-2">
          <p className="min-w-0 text-xs font-medium text-foreground">
            Видалити жанр <span className="font-bold text-primary">«{genre.genreName}»</span>?
          </p>
          <div className="flex shrink-0 items-center gap-1.5">
            <Button
              type="button"
              size="xs"
              disabled={isBusy}
              onClick={handleDelete}
              className="h-7 rounded-full bg-destructive px-3 text-xs text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteMutation.isPending ? 'Видалення...' : 'Видалити'}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="xs"
              disabled={isBusy}
              onClick={resetMode}
              className="h-7 rounded-full bg-background px-3 text-xs"
            >
              Скасувати
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex min-h-8 items-center justify-between gap-3">
          <span
            className="min-w-0 truncate text-sm font-semibold text-primary"
            title={genre.genreName}
          >
            {genre.genreName}
          </span>

          {/* Вертикальний розділювач і квадратні кнопки дій у стилі макета рукописів */}
          <div className="flex shrink-0 items-center gap-1.5 border-l border-border pl-3">
            <button
              type="button"
              onClick={startEditing}
              title="Перейменувати жанр"
              aria-label={`Перейменувати жанр ${genre.genreName}`}
              className="inline-flex size-8 items-center justify-center rounded-md border border-border bg-background text-primary transition-colors hover:border-primary hover:bg-card"
            >
              <Pencil className="size-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setMode('confirm-delete')}
              title="Видалити жанр"
              aria-label={`Видалити жанр ${genre.genreName}`}
              className="inline-flex size-8 items-center justify-center rounded-md border border-border bg-background text-destructive transition-colors hover:border-destructive hover:bg-destructive/10"
            >
              <Trash2 className="size-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
