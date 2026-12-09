import { X } from 'lucide-react';
import { useEffect } from 'react';
import { toast } from 'sonner';

import { type ChapterItem, useDeleteChapterMutation } from '@/entities/chapter/api/use-chapters.ts';
import { ApiError } from '@/shared/api/problem-detail.ts';
import { Button } from '@/shared/ui/button.tsx';

type DeleteChapterModalProps = {
  manuscriptId: string;
  manuscriptTitle?: string;
  chapter: ChapterItem;
  onClose: () => void;
};

export function DeleteChapterModal({
  manuscriptId,
  manuscriptTitle,
  chapter,
  onClose,
}: DeleteChapterModalProps) {
  const deleteMutation = useDeleteChapterMutation(manuscriptId);
  const isDeleting = deleteMutation.isPending;

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isDeleting) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isDeleting, onClose]);

  const chapterLabel =
    typeof chapter.chapter_index === 'number'
      ? `${chapter.chapter_index}. ${chapter.chapter_title || 'Без назви'}`
      : chapter.chapter_title || 'Без назви';

  const handleConfirmDelete = () => {
    if (!chapter.chapter_id) return;

    deleteMutation.mutate(chapter.chapter_id, {
      onSuccess: () => {
        toast.success(`Розділ «${chapterLabel}» видалено`);
        onClose();
      },
      onError: (error) => {
        toast.error(error instanceof ApiError ? error.message : 'Не вдалося видалити розділ');
      },
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Закрити вікно"
        disabled={isDeleting}
        onClick={onClose}
        className="fixed inset-0 cursor-default bg-primary/25 backdrop-blur-[2px]"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-chapter-modal-title"
        className="relative z-10 w-full max-w-xl rounded-2xl border border-border bg-background p-6 shadow-xl sm:p-8"
      >
        {/* Кнопка закриття у правому верхньому куті */}
        <button
          type="button"
          disabled={isDeleting}
          onClick={onClose}
          aria-label="Закрити вікно"
          className="absolute top-5 right-5 inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-primary disabled:opacity-50"
        >
          <X className="size-4" />
        </button>

        {/* Заголовок та деталі видалення */}
        <h2
          id="delete-chapter-modal-title"
          className="pr-8 text-2xl font-bold tracking-tight text-foreground"
        >
          Видалити розділ?
        </h2>

        <div className="mt-3 space-y-2.5 text-sm leading-relaxed text-foreground">
          {manuscriptTitle && (
            <p>
              Рукопис: <span className="font-bold text-primary">{manuscriptTitle}</span>
            </p>
          )}

          <p>
            Розділ <span className="font-bold text-primary">{chapterLabel}</span> буде видалено
            разом з усіма його версіями
          </p>

          <p className="text-xs font-medium text-destructive">
            Цю дію неможливо скасувати. Історія інших розділів залишиться без змін.
          </p>
        </div>

        {/* Кнопки дій */}
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Button
            type="button"
            variant="outline"
            disabled={isDeleting}
            onClick={onClose}
            className="h-10 rounded-full text-sm font-medium"
          >
            Залишити без змін
          </Button>

          <Button
            type="button"
            variant="accent"
            disabled={isDeleting}
            onClick={handleConfirmDelete}
            className="h-10 rounded-full text-sm font-medium"
          >
            {isDeleting ? 'Видалення...' : 'Видалити розділ'}
          </Button>
        </div>
      </div>
    </div>
  );
}
