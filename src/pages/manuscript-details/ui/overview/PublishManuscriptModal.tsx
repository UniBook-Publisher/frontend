import { BookCheck, Loader2, X } from 'lucide-react';
import { useEffect } from 'react';
import { toast } from 'sonner';

import { usePublishManuscriptMutation } from '@/entities/manuscript/api/use-manuscripts.ts';
import { Button } from '@/shared/ui/button.tsx';

type PublishManuscriptModalProps = {
  manuscriptId: string;
  manuscriptTitle?: string;
  approvedCoverVersion?: number;
  onClose: () => void;
};

function getPublishErrorMessage(error: unknown): string {
  if (error && typeof error === 'object') {
    const status = 'status' in error ? Number(error.status) : undefined;
    const detail =
      'detail' in error && typeof error.detail === 'string' && error.detail.trim()
        ? error.detail
        : undefined;

    if (status === 403) {
      return detail ?? 'Завершити та опублікувати книгу може лише головний редактор.';
    }
    if (status === 422) {
      return (
        detail ??
        'Неможливо опублікувати рукопис: переконайтеся, що рукопис у статусі «На оформленні» та має затверджену обкладинку.'
      );
    }
    if (detail) {
      return detail;
    }
  }

  return 'Не вдалося опублікувати книгу. Спробуйте ще раз.';
}

export function PublishManuscriptModal({
  manuscriptId,
  manuscriptTitle,
  approvedCoverVersion,
  onClose,
}: PublishManuscriptModalProps) {
  const publishMutation = usePublishManuscriptMutation(manuscriptId);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !publishMutation.isPending) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, publishMutation.isPending]);

  const handleConfirm = async () => {
    try {
      await publishMutation.mutateAsync();
      toast.success('Книгу успішно опубліковано, контракт активовано.');
      onClose();
    } catch (error) {
      toast.error(getPublishErrorMessage(error));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Закрити"
        disabled={publishMutation.isPending}
        onClick={onClose}
        className="fixed inset-0 cursor-default bg-black/45"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="publish-manuscript-modal-title"
        className="relative z-10 w-full max-w-md rounded-2xl border border-border bg-background p-6 shadow-xl sm:p-7"
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2
            id="publish-manuscript-modal-title"
            className="text-xl font-bold tracking-tight text-primary"
          >
            Завершення та публікація книги
          </h2>

          <button
            type="button"
            onClick={onClose}
            disabled={publishMutation.isPending}
            aria-label="Закрити"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-foreground transition-colors hover:bg-muted disabled:opacity-50"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs leading-relaxed text-foreground">
          {manuscriptTitle && (
            <p>
              Рукопис: <span className="font-semibold text-primary">{manuscriptTitle}</span>
            </p>
          )}

          {typeof approvedCoverVersion === 'number' && (
            <p>
              Затверджена обкладинка:{' '}
              <span className="font-semibold text-primary">Версія {approvedCoverVersion}</span>
            </p>
          )}

          <p>
            Після підтвердження рукопис перейде у фінальний статус{' '}
            <span className="font-semibold text-primary">«Опубліковано»</span>, а пов&apos;язаний
            контракт з автором буде активовано.
          </p>

          <p className="text-muted-foreground">
            Зміна обкладинки чи редагування матеріалів після публікації будуть закриті.
          </p>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={publishMutation.isPending}
            className="h-9 rounded-full px-4 text-xs"
          >
            Скасувати
          </Button>

          <Button
            type="button"
            variant="accent"
            size="sm"
            onClick={() => void handleConfirm()}
            disabled={publishMutation.isPending}
            className="h-9 rounded-full px-5 text-xs font-semibold"
          >
            {publishMutation.isPending ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                <span>Публікація...</span>
              </>
            ) : (
              <>
                <BookCheck className="size-3.5" />
                <span>Опублікувати книгу</span>
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
