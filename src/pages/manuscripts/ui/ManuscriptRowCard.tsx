import { SquarePen, Trash2 } from 'lucide-react';
import { Link } from 'react-router';

import type { ManuscriptItem } from '@/entities/manuscript/api/use-manuscripts';
import { formatManuscriptDate } from '@/entities/manuscript/model/manuscript-helpers';
import { ManuscriptStatusBadge } from '@/entities/manuscript/ui/ManuscriptStatusBadge';
import { cn } from '@/shared/lib/utils';

type ManuscriptRowCardProps = {
  manuscript: ManuscriptItem;
  isAuthor: boolean;
  onEdit: (manuscript: ManuscriptItem) => void;
  onDelete: (manuscript: ManuscriptItem) => void;
};

export function ManuscriptRowCard({
  manuscript,
  isAuthor,
  onEdit,
  onDelete,
}: ManuscriptRowCardProps) {
  const submittedDate = formatManuscriptDate(manuscript.submitted_at);
  const canEditOrDelete = isAuthor && manuscript.status !== 'PUBLISHED';

  return (
    <article
      className={cn(
        'group relative rounded-xl border border-border bg-muted px-5 py-4 transition-colors',
        manuscript.manuscript_id && 'hover:border-primary/50 hover:bg-card/80',
      )}
    >
      {manuscript.manuscript_id && (
        <Link
          to={`/manuscripts/${manuscript.manuscript_id}`}
          aria-label={`Відкрити рукопис «${manuscript.title || 'Без назви'}»`}
          className="absolute inset-0 rounded-xl focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:outline-none"
        />
      )}

      <div
        className={cn(
          'grid grid-cols-1 items-center gap-3.5 lg:gap-0',
          isAuthor
            ? 'lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1.55fr)_176px_104px]'
            : 'lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1.65fr)_176px]',
        )}
      >
        {/* Колонка 1: Назва (та автор для всіх ролей, окрім AUTHOR) */}
        <div className="min-w-0 lg:pr-5">
          <h2 className="truncate text-sm font-bold text-primary transition-colors group-hover:text-accent">
            {manuscript.title || 'Без назви'}
          </h2>

          {!isAuthor ? (
            <p className="mt-1 truncate text-xs text-muted-foreground">
              Автор:{' '}
              <span className="font-medium text-foreground">
                {manuscript.author_display_name || 'Невідомий автор'}
              </span>
              {submittedDate && ` • ${submittedDate}`}
            </p>
          ) : (
            submittedDate && (
              <p className="mt-1 text-xs text-muted-foreground">Подано {submittedDate}</p>
            )
          )}
        </div>

        {/* Колонка 2: Жанри */}
        <div className="flex flex-wrap items-center gap-1.5 lg:border-l lg:border-border lg:px-5">
          {manuscript.genres && manuscript.genres.length > 0 ? (
            manuscript.genres.map((genre, index) => (
              <span
                key={genre.genre_id ?? `genre-${index}`}
                className="inline-flex h-6 items-center rounded-full border border-border bg-background px-3 text-xs font-medium text-foreground"
              >
                {genre.genreName}
              </span>
            ))
          ) : (
            <span className="text-xs text-muted-foreground">Жанри не вказано</span>
          )}
        </div>

        {/* Колонка 3: Статус */}
        <div className="flex items-center lg:justify-center lg:border-l lg:border-border lg:px-4">
          <ManuscriptStatusBadge status={manuscript.status} />
        </div>

        {/* Колонка 4: Дії (редагування та видалення) тільки для AUTHOR */}
        {isAuthor && (
          <div className="relative z-10 flex items-center justify-end gap-2 lg:border-l lg:border-border lg:pl-4">
            {canEditOrDelete && (
              <>
                <button
                  type="button"
                  onClick={() => onEdit(manuscript)}
                  title="Редагувати рукопис"
                  aria-label={`Редагувати рукопис ${manuscript.title || ''}`}
                  className="inline-flex size-8 items-center justify-center rounded-md border border-border bg-background text-primary transition-colors hover:border-primary hover:bg-card"
                >
                  <SquarePen className="size-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => onDelete(manuscript)}
                  title="Видалити рукопис"
                  aria-label={`Видалити рукопис ${manuscript.title || ''}`}
                  className="inline-flex size-8 items-center justify-center rounded-md border border-border bg-background text-destructive transition-colors hover:border-destructive hover:bg-destructive/10"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
