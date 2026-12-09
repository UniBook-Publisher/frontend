import { History, Plus, SquarePen, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';

import { type ChapterItem, useChaptersQuery } from '@/entities/chapter/api/use-chapters.ts';
import type { ManuscriptItem } from '@/entities/manuscript/api/use-manuscripts.ts';
import { Button } from '@/shared/ui/button.tsx';

import { ChapterFormModal } from './ChapterFormModal.tsx';
import { DeleteChapterModal } from './DeleteChapterModal.tsx';

type ManuscriptChaptersTabProps = {
  manuscript: ManuscriptItem;
  isAuthor?: boolean;
};

export function ManuscriptChaptersTab({
  manuscript,
  isAuthor = false,
}: ManuscriptChaptersTabProps) {
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingChapter, setEditingChapter] = useState<ChapterItem | null>(null);
  const [deletingChapter, setDeletingChapter] = useState<ChapterItem | null>(null);

  const manuscriptId = manuscript.manuscript_id ?? '';
  const isInProgress = manuscript.status === 'IN_PROGRESS';
  const canManageChapters = isAuthor && Boolean(manuscriptId) && isInProgress;
  const canOpenRevisions = Boolean(manuscriptId) && isInProgress;

  const {
    data: chapters = [],
    isLoading,
    isError,
  } = useChaptersQuery(manuscriptId, Boolean(manuscriptId));

  const sortedChapters = useMemo(
    () =>
      [...chapters].sort(
        (a, b) =>
          (a.chapter_index ?? Number.MAX_SAFE_INTEGER) -
          (b.chapter_index ?? Number.MAX_SAFE_INTEGER),
      ),
    [chapters],
  );

  const nextChapterIndex = useMemo(() => {
    const maxIndex = sortedChapters.reduce(
      (max, item) =>
        typeof item.chapter_index === 'number' && item.chapter_index > max
          ? item.chapter_index
          : max,
      0,
    );
    return maxIndex + 1;
  }, [sortedChapters]);

  return (
    <div>
      {/* Заголовок секції та кнопка додавання для автора у статусі IN_PROGRESS */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-base font-bold text-primary">Розділи</h2>

        {canManageChapters && (
          <Button
            type="button"
            variant="accent"
            size="sm"
            onClick={() => setIsCreateOpen(true)}
            className="h-9 rounded-full px-5 text-xs font-medium"
          >
            <Plus className="size-3.5" />
            <span>Додати розділ</span>
          </Button>
        )}
      </div>

      {/* Стан завантаження / помилки / порожній список / перелік розділів */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="flex h-14 animate-pulse items-center justify-between rounded-xl border border-border bg-muted/60 px-5"
            >
              <div className="flex items-center gap-4">
                <div className="h-4 w-6 rounded bg-card" />
                <div className="h-4 w-48 rounded bg-card" />
              </div>
              <div className="flex gap-2">
                <div className="size-8 rounded-md bg-card" />
                <div className="size-8 rounded-md bg-card" />
                <div className="size-8 rounded-md bg-card" />
              </div>
            </div>
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-destructive/40 bg-muted p-6 text-sm text-destructive">
          Не вдалося завантажити список розділів. Спробуйте оновити сторінку.
        </div>
      ) : sortedChapters.length === 0 ? (
        <div className="rounded-xl border border-border/70 bg-background px-6 py-12 text-center">
          <p className="text-sm font-medium text-primary">Розділів поки що немає</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {canManageChapters
              ? 'Натисніть «Додати розділ», щоб сформувати структуру рукопису.'
              : 'Автор ще не додав розділи до цього рукопису.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {sortedChapters.map((chapter, index) => {
            const displayIndex = chapter.chapter_index ?? index + 1;
            const chapterPreviewUrl =
              manuscriptId && chapter.chapter_id
                ? `/manuscripts/${manuscriptId}/chapters/${chapter.chapter_id}`
                : null;

            return (
              <article
                key={chapter.chapter_id ?? `chapter-${index}`}
                className="group relative flex items-center justify-between gap-4 rounded-xl border border-border bg-muted px-5 py-3.5 transition-colors hover:border-primary/50 hover:bg-card/80"
              >
                {chapterPreviewUrl && (
                  <Link
                    to={chapterPreviewUrl}
                    aria-label={`Відкрити розділ ${chapter.chapter_title || ''}`}
                    className="absolute inset-0 rounded-xl focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:outline-none"
                  />
                )}

                {/* Порядковий номер та назва розділу */}
                <div className="flex min-w-0 flex-1 items-baseline gap-3">
                  <span className="min-w-11 shrink-0 text-sm font-medium text-muted-foreground tabular-nums">
                    {displayIndex}.
                  </span>

                  <span
                    title={chapter.chapter_title || undefined}
                    className="min-w-0 wrap-break-word text-sm leading-snug font-medium text-primary transition-colors group-hover:text-accent"
                  >
                    {chapter.chapter_title || 'Без назви'}
                  </span>
                </div>

                {/* Кнопки дій */}
                {chapter.chapter_id && (
                  <div className="relative z-10 flex shrink-0 items-center gap-2">
                    {canOpenRevisions && (
                      <Link
                        to={`/manuscripts/${manuscriptId}/chapters/${chapter.chapter_id}/revisions`}
                        title="Історія версій"
                        aria-label={`Історія версій розділу ${chapter.chapter_title || ''}`}
                        className="inline-flex size-8 items-center justify-center rounded-md border border-border bg-background text-primary transition-colors hover:border-primary hover:bg-card"
                      >
                        <History className="size-3.5" />
                      </Link>
                    )}

                    {canManageChapters && (
                      <>
                        <button
                          type="button"
                          onClick={() => setEditingChapter(chapter)}
                          title="Редагувати розділ"
                          aria-label={`Редагувати розділ ${chapter.chapter_title || ''}`}
                          className="inline-flex size-8 items-center justify-center rounded-md border border-border bg-background text-primary transition-colors hover:border-primary hover:bg-card"
                        >
                          <SquarePen className="size-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeletingChapter(chapter)}
                          title="Видалити розділ"
                          aria-label={`Видалити розділ ${chapter.chapter_title || ''}`}
                          className="inline-flex size-8 items-center justify-center rounded-md border border-border bg-background text-destructive transition-colors hover:border-destructive hover:bg-destructive/10"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Попапи керування розділами */}
      {canManageChapters && isCreateOpen && (
        <ChapterFormModal
          mode="create"
          manuscriptId={manuscriptId}
          manuscriptTitle={manuscript.title}
          defaultIndex={nextChapterIndex}
          onClose={() => setIsCreateOpen(false)}
        />
      )}

      {canManageChapters && editingChapter && (
        <ChapterFormModal
          mode="edit"
          manuscriptId={manuscriptId}
          manuscriptTitle={manuscript.title}
          chapter={editingChapter}
          onClose={() => setEditingChapter(null)}
        />
      )}

      {canManageChapters && deletingChapter && (
        <DeleteChapterModal
          manuscriptId={manuscriptId}
          manuscriptTitle={manuscript.title}
          chapter={deletingChapter}
          onClose={() => setDeletingChapter(null)}
        />
      )}
    </div>
  );
}
