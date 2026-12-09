import { X } from 'lucide-react';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import {
  type ChapterItem,
  useCreateChapterMutation,
  useUpdateChapterMutation,
} from '@/entities/chapter/api/use-chapters.ts';
import { applyApiErrorToForm } from '@/shared/lib/form-errors.ts';
import { cn } from '@/shared/lib/utils.ts';
import { Button } from '@/shared/ui/button.tsx';

type ChapterFormModalProps = {
  mode: 'create' | 'edit';
  manuscriptId: string;
  manuscriptTitle?: string;
  chapter?: ChapterItem;
  defaultIndex?: number;
  onClose: () => void;
};

type ChapterFormValues = {
  chapterTitle: string;
  chapterIndex: number;
};

const MAX_CHAPTER_TITLE_LENGTH = 255;

const inputBaseClassName =
  'flex h-10 w-full rounded-md border border-input bg-transparent px-3.5 text-sm text-foreground transition-colors ' +
  'placeholder:text-muted-foreground enabled:hover:border-primary/60 enabled:hover:bg-muted/40 ' +
  'focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:outline-none ' +
  'disabled:cursor-not-allowed disabled:opacity-50';

const inputErrorClassName =
  'border-destructive enabled:hover:border-destructive focus-visible:border-destructive focus-visible:ring-destructive/20';

export function ChapterFormModal({
  mode,
  manuscriptId,
  manuscriptTitle,
  chapter,
  defaultIndex = 1,
  onClose,
}: ChapterFormModalProps) {
  const isEdit = mode === 'edit';

  const createMutation = useCreateChapterMutation(manuscriptId);
  const updateMutation = useUpdateChapterMutation(manuscriptId);

  const isSubmitting = createMutation.isPending || updateMutation.isPending;
  const activeError = isEdit ? updateMutation.error : createMutation.error;

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ChapterFormValues>({
    mode: 'onTouched',
    defaultValues: {
      chapterTitle: chapter?.chapter_title ?? '',
      chapterIndex: chapter?.chapter_index ?? defaultIndex,
    },
  });

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isSubmitting, onClose]);

  const onSubmit = (values: ChapterFormValues) => {
    const trimmedTitle = values.chapterTitle.trim();
    const parsedIndex = Number(values.chapterIndex);

    if (isEdit) {
      if (!chapter?.chapter_id) return;

      updateMutation.mutate(
        {
          chapterId: chapter.chapter_id,
          data: {
            chapterTitle: trimmedTitle,
            chapterIndex: parsedIndex,
          },
        },
        {
          onSuccess: () => {
            toast.success('Інформацію про розділ оновлено');
            onClose();
          },
          onError: (error) => {
            applyApiErrorToForm(error, setError);
          },
        },
      );
      return;
    }

    createMutation.mutate(
      {
        chapterTitle: trimmedTitle,
        chapterIndex: parsedIndex,
      },
      {
        onSuccess: () => {
          toast.success('Новий розділ додано');
          onClose();
        },
        onError: (error) => {
          applyApiErrorToForm(error, setError);
        },
      },
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Закрити вікно"
        disabled={isSubmitting}
        onClick={onClose}
        className="fixed inset-0 cursor-default bg-primary/25 backdrop-blur-[2px]"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="chapter-form-modal-title"
        className="relative z-10 w-full max-w-xl rounded-2xl border border-border bg-background p-6 shadow-xl sm:p-8"
      >
        {/* Кнопка закриття у правому верхньому куті */}
        <button
          type="button"
          disabled={isSubmitting}
          onClick={onClose}
          aria-label="Закрити вікно"
          className="absolute top-5 right-5 inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-primary disabled:opacity-50"
        >
          <X className="size-4" />
        </button>

        {/* Заголовок та назва рукопису */}
        <h2
          id="chapter-form-modal-title"
          className="pr-8 text-2xl font-bold tracking-tight text-foreground"
        >
          {isEdit ? 'Редагувати інформацію про розділ' : 'Новий розділ'}
        </h2>

        {manuscriptTitle && (
          <p className="mt-2 text-sm text-foreground">
            Рукопис: <span className="font-bold text-primary">{manuscriptTitle}</span>
          </p>
        )}

        {/* Серверна помилка */}
        {activeError && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-destructive/40 bg-muted px-4 py-2.5 text-xs text-destructive"
          >
            {activeError.message || 'Не вдалося зберегти розділ. Перевірте введені дані.'}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4" noValidate>
          {/* Назва розділу */}
          <div className="space-y-1">
            <input
              id="chapter-title-input"
              type="text"
              maxLength={MAX_CHAPTER_TITLE_LENGTH}
              placeholder="Введіть назву розділу"
              disabled={isSubmitting}
              aria-invalid={Boolean(errors.chapterTitle)}
              className={cn(inputBaseClassName, errors.chapterTitle && inputErrorClassName)}
              {...register('chapterTitle', {
                required: 'Введіть назву розділу',
                validate: (val) => val.trim().length > 0 || 'Назва розділу не може бути порожньою',
                maxLength: {
                  value: MAX_CHAPTER_TITLE_LENGTH,
                  message: `Максимум ${MAX_CHAPTER_TITLE_LENGTH} символів`,
                },
              })}
            />
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="chapter-title-input" className="text-[11px] text-muted-foreground">
                Назва розділу
              </label>
              {errors.chapterTitle && (
                <p className="text-[11px] font-medium text-destructive">
                  {errors.chapterTitle.message}
                </p>
              )}
            </div>
          </div>

          {/* Порядковий номер розділу */}
          <div className="space-y-1">
            <input
              id="chapter-index-input"
              type="number"
              min={1}
              step={1}
              disabled={isSubmitting}
              aria-invalid={Boolean(errors.chapterIndex)}
              className={cn(inputBaseClassName, errors.chapterIndex && inputErrorClassName)}
              {...register('chapterIndex', {
                valueAsNumber: true,
                required: 'Вкажіть порядковий номер розділу',
                min: {
                  value: 1,
                  message: 'Номер розділу має бути не менше 1',
                },
                validate: (val) =>
                  (Number.isFinite(val) && Number.isInteger(val)) || 'Номер має бути цілим числом',
              })}
            />
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="chapter-index-input" className="text-[11px] text-muted-foreground">
                Порядковий номер розділу
              </label>
              {errors.chapterIndex && (
                <p className="text-[11px] font-medium text-destructive">
                  {errors.chapterIndex.message}
                </p>
              )}
            </div>
          </div>

          {/* Кнопка відправки на всю ширину форми */}
          <div className="pt-2">
            <Button
              type="submit"
              variant="accent"
              disabled={isSubmitting}
              className="h-10 w-full rounded-full text-sm font-medium"
            >
              {isSubmitting
                ? isEdit
                  ? 'Збереження...'
                  : 'Додавання...'
                : isEdit
                  ? 'Зберегти зміни'
                  : 'Додати розділ'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
