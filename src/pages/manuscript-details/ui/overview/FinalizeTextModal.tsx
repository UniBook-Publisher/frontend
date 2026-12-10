import { CheckCircle2, Loader2, X } from 'lucide-react';
import { useEffect } from 'react';
import { toast } from 'sonner';

import { useFinalizeManuscriptTextMutation } from '@/entities/manuscript/api/use-manuscripts.ts';
import { Button } from '@/shared/ui/button.tsx';

type FinalizeTextModalProps = {
  manuscriptId: string;
  manuscriptTitle?: string;
  onClose: () => void;
};

function getFinalizeErrorMessage(error: unknown): string {
  if (error && typeof error === 'object') {
    const status = 'status' in error ? Number(error.status) : undefined;
    const detail =
      'detail' in error && typeof error.detail === 'string' && error.detail
        ? error.detail
        : undefined;

    if (status === 403) {
      return detail ?? 'Завершити редактуру може лише призначений редактор цього рукопису.';
    }
    if (status === 422) {
      return (
        detail ??
        'Неможливо завершити редактуру: переконайтеся, що всі обговорення закриті та немає неприйнятих правок.'
      );
    }
    if (detail) return detail;
  }

  return 'Не вдалося завершити редактуру рукопису. Спробуйте ще раз.';
}

export function FinalizeTextModal({
  manuscriptId,
  manuscriptTitle,
  onClose,
}: FinalizeTextModalProps) {
  const finalizeMutation = useFinalizeManuscriptTextMutation(manuscriptId);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !finalizeMutation.isPending) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, finalizeMutation.isPending]);

  const handleConfirm = async () => {
    try {
      await finalizeMutation.mutateAsync();
      toast.success('Редактуру завершено. Текст рукопису затверджено.');
      onClose();
    } catch (error) {
      toast.error(getFinalizeErrorMessage(error));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Закрити"
        disabled={finalizeMutation.isPending}
        onClick={onClose}
        className="fixed inset-0 cursor-default bg-black/45"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="finalize-text-modal-title"
        className="relative z-10 w-full max-w-md rounded-2xl border border-border bg-background p-6 shadow-xl sm:p-7"
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2
            id="finalize-text-modal-title"
            className="text-xl font-bold tracking-tight text-primary"
          >
            Завершення редактури
          </h2>

          <button
            type="button"
            onClick={onClose}
            disabled={finalizeMutation.isPending}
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

          <p>
            Після підтвердження рукопис перейде у статус{' '}
            <span className="font-semibold text-primary">«Текст затверджено»</span>, а редагування
            розділів, завантаження нових версій та створення обговорень будуть закриті.
          </p>

          <p className="text-muted-foreground">
            Головний редактор зможе перейти до призначення дизайнера обкладинки.
          </p>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={finalizeMutation.isPending}
            className="h-9 rounded-full px-4 text-xs"
          >
            Скасувати
          </Button>

          <Button
            type="button"
            variant="accent"
            size="sm"
            onClick={() => void handleConfirm()}
            disabled={finalizeMutation.isPending}
            className="h-9 rounded-full px-5 text-xs font-semibold"
          >
            {finalizeMutation.isPending ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                <span>Завершення...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="size-3.5" />
                <span>Підтвердити фіналізацію</span>
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
