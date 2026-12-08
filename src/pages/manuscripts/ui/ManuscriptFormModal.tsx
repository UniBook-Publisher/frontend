import { Check, Download, FileText, Upload, X } from 'lucide-react';
import { type ChangeEvent, useEffect, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';

import { useGenresQuery } from '@/entities/genre/api/use-genres';
import {
  type ManuscriptItem,
  useSubmitManuscriptMutation,
  useUpdateManuscriptMutation,
} from '@/entities/manuscript/api/use-manuscripts';
import { ApiError } from '@/shared/api/problem-detail';
import { downloadStorageFile, extractFileNameFromPath } from '@/shared/api/storage';
import { applyApiErrorToForm } from '@/shared/lib/form-errors';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';

type ManuscriptFormModalProps = {
  mode: 'create' | 'edit';
  manuscript?: ManuscriptItem;
  onClose: () => void;
};

type ManuscriptFormValues = {
  title: string;
  annotation: string;
  genreIds: string[];
};

const MAX_DRAFT_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['.pdf', '.docx', '.txt', '.md'];
const MAX_ANNOTATION_LENGTH = 2000;

const inputBaseClassName =
  'flex h-10 w-full rounded-md border border-input bg-transparent px-3.5 text-sm text-foreground transition-colors ' +
  'placeholder:text-muted-foreground enabled:hover:border-primary/60 enabled:hover:bg-muted/40 ' +
  'focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:outline-none ' +
  'disabled:cursor-not-allowed disabled:opacity-50';

const inputErrorClassName =
  'border-destructive enabled:hover:border-destructive focus-visible:border-destructive focus-visible:ring-destructive/20';

function hasAllowedExtension(fileName: string): boolean {
  const lower = fileName.toLowerCase();
  return ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} МБ`;
}

export function ManuscriptFormModal({ mode, manuscript, onClose }: ManuscriptFormModalProps) {
  const isEdit = mode === 'edit';

  const [draftFile, setDraftFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isDownloadingExisting, setIsDownloadingExisting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: genres = [], isLoading: isGenresLoading } = useGenresQuery();
  const submitMutation = useSubmitManuscriptMutation();
  const updateMutation = useUpdateManuscriptMutation();

  const isSubmitting = submitMutation.isPending || updateMutation.isPending;
  const activeError = isEdit ? updateMutation.error : submitMutation.error;

  const initialGenreIds =
    manuscript?.genres
      ?.map((g) => g.genre_id)
      .filter((id): id is string => typeof id === 'string' && id.length > 0) ?? [];

  const {
    register,
    handleSubmit,
    control,
    setValue,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<ManuscriptFormValues>({
    mode: 'onTouched',
    defaultValues: {
      title: manuscript?.title ?? '',
      annotation: manuscript?.annotation ?? '',
      genreIds: initialGenreIds,
    },
  });

  const annotationValue = useWatch({ control, name: 'annotation' }) ?? '';
  const selectedGenreIds = useWatch({ control, name: 'genreIds' }) ?? [];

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

  const toggleGenre = (genreId: string) => {
    const next = selectedGenreIds.includes(genreId)
      ? selectedGenreIds.filter((id) => id !== genreId)
      : [...selectedGenreIds, genreId];

    setValue('genreIds', next, { shouldValidate: true, shouldTouch: true });
    if (next.length > 0) {
      clearErrors('genreIds');
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!hasAllowedExtension(file.name)) {
      setFileError('Підтримуються лише файли .pdf, .docx, .txt або .md');
      event.target.value = '';
      return;
    }

    if (file.size === 0) {
      setFileError('Обраний файл порожній');
      event.target.value = '';
      return;
    }

    if (file.size > MAX_DRAFT_BYTES) {
      setFileError('Максимальний розмір файлу чернетки — 10 МБ');
      event.target.value = '';
      return;
    }

    setFileError(null);
    setDraftFile(file);
  };

  const handleRemoveSelectedFile = () => {
    setDraftFile(null);
    setFileError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDownloadCurrentDraft = async () => {
    if (!manuscript?.draft_file_url) return;

    setIsDownloadingExisting(true);
    try {
      await downloadStorageFile(manuscript.draft_file_url);
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : 'Не вдалося завантажити файл чернетки',
      );
    } finally {
      setIsDownloadingExisting(false);
    }
  };

  const onSubmit = (values: ManuscriptFormValues) => {
    if (values.genreIds.length === 0) {
      setError('genreIds', {
        type: 'validate',
        message: 'Оберіть щонайменше один жанр',
      });
      return;
    }

    if (!isEdit && !draftFile) {
      setFileError('Прикріпіть файл чернетки (.pdf, .docx, .txt або .md)');
      return;
    }

    const trimmedTitle = values.title.trim();
    const trimmedAnnotation = values.annotation.trim();

    if (isEdit) {
      if (!manuscript?.manuscript_id) return;

      updateMutation.mutate(
        {
          id: manuscript.manuscript_id,
          data: {
            title: trimmedTitle,
            annotation: trimmedAnnotation,
            genreIds: values.genreIds,
          },
          draft: draftFile,
        },
        {
          onSuccess: () => {
            toast.success('Інформацію про рукопис оновлено');
            onClose();
          },
          onError: (error) => {
            applyApiErrorToForm(error, setError);
          },
        },
      );
      return;
    }

    if (!draftFile) return;

    submitMutation.mutate(
      {
        data: {
          title: trimmedTitle,
          annotation: trimmedAnnotation,
          genre_ids: values.genreIds,
        },
        draft: draftFile,
      },
      {
        onSuccess: () => {
          toast.success('Рукопис успішно подано на розгляд');
          onClose();
        },
        onError: (error) => {
          applyApiErrorToForm(error, setError);
        },
      },
    );
  };

  const existingDraftName = manuscript?.draft_file_url
    ? extractFileNameFromPath(manuscript.draft_file_url, 'draft')
    : null;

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
        aria-labelledby="manuscript-form-modal-title"
        className="relative z-10 max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-border bg-background p-6 shadow-xl sm:p-8"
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

        {/* Заголовок попапу */}
        <h2
          id="manuscript-form-modal-title"
          className="pr-8 text-2xl font-bold tracking-tight text-foreground"
        >
          {isEdit ? 'Редагувати інформацію про рукопис' : 'Новий рукопис'}
        </h2>

        {/* Серверна помилка */}
        {activeError && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-destructive/40 bg-muted px-4 py-2.5 text-xs text-destructive"
          >
            {activeError.message || 'Не вдалося зберегти рукопис. Перевірте заповнені поля.'}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4" noValidate>
          {/* Назва рукопису */}
          <div className="space-y-1">
            <label htmlFor="manuscript-title" className="sr-only">
              Назва рукопису
            </label>
            <input
              id="manuscript-title"
              type="text"
              maxLength={255}
              placeholder="Введіть назву рукопису"
              disabled={isSubmitting}
              aria-invalid={Boolean(errors.title)}
              className={cn(inputBaseClassName, errors.title && inputErrorClassName)}
              {...register('title', {
                required: 'Введіть назву рукопису',
                validate: (val) => val.trim().length > 0 || 'Назва не може бути порожньою',
              })}
            />
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-muted-foreground">Назва рукопису</span>
              {errors.title && (
                <p className="text-[11px] font-medium text-destructive">{errors.title.message}</p>
              )}
            </div>
          </div>

          {/* Вибір жанрів (сітка у 3 колонки як на макеті) */}
          <div className="space-y-2">
            <input
              type="hidden"
              {...register('genreIds', {
                validate: (val) => val.length > 0 || 'Оберіть щонайменше один жанр',
              })}
            />
            <p className="text-xs font-medium text-foreground">Виберіть жанри</p>

            {isGenresLoading ? (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {[1, 2, 3, 4, 5, 6].map((item) => (
                  <div key={item} className="h-5 animate-pulse rounded bg-muted" />
                ))}
              </div>
            ) : genres.length === 0 ? (
              <p className="rounded-md border border-border bg-muted px-3 py-2 text-xs text-muted-foreground">
                Список жанрів порожній. Зверніться до адміністратора видавництва.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-2 md:grid-cols-3">
                {genres.map((genre, index) => {
                  const genreId = genre.genre_id;
                  if (!genreId) return null;
                  const isChecked = selectedGenreIds.includes(genreId);

                  return (
                    <label
                      key={genreId || `genre-${index}`}
                      className="flex cursor-pointer items-center gap-2 text-xs text-foreground select-none hover:text-primary"
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        disabled={isSubmitting}
                        onChange={() => toggleGenre(genreId)}
                        className="peer sr-only"
                      />
                      <span
                        aria-hidden="true"
                        className={cn(
                          'flex size-4 shrink-0 items-center justify-center rounded-xs border-[1.5px] transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-primary/30',
                          isChecked
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-primary/70 bg-background',
                        )}
                      >
                        {isChecked && <Check className="size-3 stroke-[3]" />}
                      </span>
                      <span className="truncate" title={genre.genreName}>
                        {genre.genreName}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}

            {errors.genreIds && (
              <p className="text-[11px] font-medium text-destructive">{errors.genreIds.message}</p>
            )}
          </div>

          {/* Анотація рукопису */}
          <div className="space-y-1">
            <label htmlFor="manuscript-annotation" className="sr-only">
              Анотація рукопису
            </label>
            <textarea
              id="manuscript-annotation"
              rows={4}
              maxLength={MAX_ANNOTATION_LENGTH}
              placeholder="Коротко розкажіть, про що ваш рукопис"
              disabled={isSubmitting}
              aria-invalid={Boolean(errors.annotation)}
              className={cn(
                'flex w-full resize-none rounded-md border border-input bg-transparent px-3.5 py-2.5 text-sm text-foreground transition-colors ' +
                  'placeholder:text-muted-foreground enabled:hover:border-primary/60 enabled:hover:bg-muted/40 ' +
                  'focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:outline-none ' +
                  'disabled:cursor-not-allowed disabled:opacity-50',
                errors.annotation && inputErrorClassName,
              )}
              {...register('annotation', {
                required: 'Додайте коротку анотацію рукопису',
                validate: (val) => val.trim().length > 0 || 'Анотація не може бути порожньою',
                maxLength: {
                  value: MAX_ANNOTATION_LENGTH,
                  message: `Максимум ${MAX_ANNOTATION_LENGTH} символів`,
                },
              })}
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-muted-foreground">Анотація рукопису</span>
              <span className="text-[11px] text-muted-foreground">
                {annotationValue.length}/{MAX_ANNOTATION_LENGTH}
              </span>
            </div>
            {errors.annotation && (
              <p className="text-[11px] font-medium text-destructive">
                {errors.annotation.message}
              </p>
            )}
          </div>

          {/* Вкладення файлу чернетки */}
          <div className="space-y-1.5">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown"
              disabled={isSubmitting}
              onChange={handleFileChange}
              className="hidden"
            />

            {/* Якщо режим редагування і новий файл ще не обрано — показуємо поточну чернетку + кнопку заміни */}
            {isEdit && existingDraftName && !draftFile ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-input bg-muted/60 px-3.5 py-2.5">
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <FileText className="size-4 shrink-0 text-primary" />
                  <span
                    className="truncate text-xs font-medium text-foreground"
                    title={existingDraftName}
                  >
                    {existingDraftName}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isDownloadingExisting || isSubmitting}
                    onClick={() => void handleDownloadCurrentDraft()}
                    title="Завантажити поточну чернетку"
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-[11px] font-medium text-primary transition-colors hover:border-primary hover:bg-card disabled:opacity-50"
                  >
                    <Download className="size-3" />
                    <span>{isDownloadingExisting ? '...' : 'Скачати'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-[11px] font-medium text-foreground transition-colors hover:border-primary hover:text-primary disabled:opacity-50"
                  >
                    <Upload className="size-3" />
                    <span>Замінити</span>
                  </button>
                </div>
              </div>
            ) : draftFile ? (
              <div
                className={cn(
                  'flex items-center justify-between gap-3 rounded-md border border-primary/50 bg-muted/60 px-3.5 py-2.5',
                  fileError && 'border-destructive',
                )}
              >
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <FileText className="size-4 shrink-0 text-primary" />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-primary" title={draftFile.name}>
                      {draftFile.name}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {formatFileSize(draftFile.size)}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => fileInputRef.current?.click()}
                    className="rounded-md border border-border bg-background px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:border-primary hover:text-primary disabled:opacity-50"
                  >
                    Інший файл
                  </button>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleRemoveSelectedFile}
                    aria-label="Прибрати обраний файл"
                    className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-background hover:text-destructive disabled:opacity-50"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => fileInputRef.current?.click()}
                className={cn(
                  'flex w-full items-center justify-between gap-3 rounded-md border border-dashed border-input bg-transparent px-3.5 py-2.5 text-left transition-colors hover:border-primary/60 hover:bg-muted/40 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:outline-none disabled:opacity-50',
                  fileError && 'border-destructive hover:border-destructive',
                )}
              >
                <span className="flex items-center gap-2.5 text-xs text-muted-foreground">
                  <Upload className="size-4 shrink-0 text-primary" />
                  <span>Прикріпити файл чернетки (.pdf, .docx, .txt, .md)</span>
                </span>
                <span className="shrink-0 rounded-full border border-border bg-muted px-2.5 py-0.5 text-[11px] font-medium text-primary">
                  До 10 МБ
                </span>
              </button>
            )}

            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-muted-foreground">
                {isEdit
                  ? draftFile
                    ? 'Новий файл замінить поточну чернетку'
                    : 'Поточний файл чернетки'
                  : 'Файл чернетки рукопису'}
              </span>
              {fileError && <p className="text-[11px] font-medium text-destructive">{fileError}</p>}
            </div>
          </div>

          {/* Кнопка відправки на всю ширину форми */}
          <div className="space-y-1.5 pt-2">
            <Button
              type="submit"
              variant="accent"
              disabled={isSubmitting}
              className="h-10 w-full rounded-full text-sm font-medium"
            >
              {isSubmitting
                ? isEdit
                  ? 'Збереження...'
                  : 'Подання...'
                : isEdit
                  ? 'Зберегти'
                  : 'Подати на розгляд'}
            </Button>

            <p className="text-[11px] text-muted-foreground">
              {isEdit
                ? 'Зміни буде застосовано після натискання «Зберегти»'
                : 'Після подання рукопис отримає статус «Подано»'}
            </p>
          </div>
        </form>
      </div>
    </div>
  );
}
