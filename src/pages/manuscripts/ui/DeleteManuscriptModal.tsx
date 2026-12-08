import { X } from 'lucide-react';
import { useEffect } from 'react';
import { toast } from 'sonner';

import {
  type ManuscriptItem,
  useDeleteManuscriptMutation,
} from '@/entities/manuscript/api/use-manuscripts';
import { ApiError } from '@/shared/api/problem-detail';
import { Button } from '@/shared/ui/button';

type DeleteManuscriptModalProps = {
  manuscript: ManuscriptItem;
  onClose: () => void;
  onDeleted?: () => void;
};

export function DeleteManuscriptModal({
  manuscript,
  onClose,
  onDeleted,
}: DeleteManuscriptModalProps) {
  const deleteMutation = useDeleteManuscriptMutation();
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

  const handleConfirmDelete = () => {
    if (!manuscript.manuscript_id) return;

    deleteMutation.mutate(manuscript.manuscript_id, {
      onSuccess: () => {
        toast.success(`Рукопис «${manuscript.title || 'Без назви'}» видалено`);
        onClose();
        onDeleted?.();
      },
      onError: (error) => {
        toast.error(
          error instanceof ApiError
            ? error.message
            : 'Не вдалося видалити рукопис. Можливо, він уже перебуває в роботі.',
        );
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
        aria-labelledby="delete-manuscript-modal-title"
        className="relative z-10 w-full max-w-md rounded-2xl border border-border bg-background p-6 shadow-xl sm:p-7"
      >
        <button
          type="button"
          disabled={isDeleting}
          onClick={onClose}
          aria-label="Закрити вікно"
          className="absolute top-4 right-4 inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-primary disabled:opacity-50"
        >
          <X className="size-4" />
        </button>

        <h2
          id="delete-manuscript-modal-title"
          className="pr-8 text-lg font-bold tracking-tight text-primary"
        >
          Видалити рукопис?
        </h2>

        <p className="mt-2 text-sm leading-relaxed text-foreground">
          Ви дійсно бажаєте видалити рукопис{' '}
          <span className="font-semibold text-primary">«{manuscript.title || 'Без назви'}»</span>?
          Цю дію неможливо скасувати.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isDeleting}
            onClick={onClose}
            className="h-9 rounded-full bg-transparent px-5 text-xs font-medium"
          >
            Скасувати
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={isDeleting}
            onClick={handleConfirmDelete}
            className="h-9 rounded-full bg-destructive px-5 text-xs font-medium text-destructive-foreground hover:bg-destructive/90"
          >
            {isDeleting ? 'Видалення...' : 'Видалити'}
          </Button>
        </div>
      </div>
    </div>
  );
}
