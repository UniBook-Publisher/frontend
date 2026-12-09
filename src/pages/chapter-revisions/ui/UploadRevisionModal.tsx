import { FileText, X } from 'lucide-react';
import {
  type ChangeEvent,
  type DragEvent,
  type SyntheticEvent,
  useEffect,
  useRef,
  useState,
} from 'react';
import { toast } from 'sonner';

import { useUploadRevisionMutation } from '@/entities/chapter/api/use-revisions';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';

type UploadRevisionModalProps = {
  chapterId: string;
  chapterTitle?: string;
  chapterIndex?: number;
  manuscriptTitle?: string;
  onClose: () => void;
};

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 МБ
const ALLOWED_EXTENSIONS = ['.txt', '.md'];

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} МБ`;
}

function validateRevisionFile(file: File): string | null {
  const lowerName = file.name.toLowerCase();
  const hasValidExtension = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));

  if (!hasValidExtension) {
    return 'Підтримуються лише файли у форматі .txt або .md.';
  }

  if (file.size === 0) {
    return 'Обраний файл порожній.';
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return 'Розмір файлу перевищує максимально допустимі 10 МБ.';
  }

  return null;
}

export function UploadRevisionModal({
  chapterId,
  chapterTitle,
  chapterIndex,
  manuscriptTitle,
  onClose,
}: UploadRevisionModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const uploadMutation = useUploadRevisionMutation(chapterId);
  const isUploading = uploadMutation.isPending;

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isUploading) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isUploading, onClose]);

  const handleFileSelection = (file: File | undefined) => {
    if (!file) return;

    const error = validateRevisionFile(file);
    if (error) {
      setSelectedFile(null);
      setValidationError(error);
      return;
    }

    setValidationError(null);
    uploadMutation.reset();
    setSelectedFile(file);
  };

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    handleFileSelection(event.target.files?.[0]);
    event.target.value = '';
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!isUploading) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (isUploading) return;
    handleFileSelection(event.dataTransfer.files?.[0]);
  };

  const handleSubmit = (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedFile || isUploading) return;

    uploadMutation.mutate(selectedFile, {
      onSuccess: (created) => {
        const versionSuffix =
          typeof created?.version_number === 'number' ? ` (версія ${created.version_number})` : '';
        toast.success(`Нову версію розділу завантажено${versionSuffix}`);
        onClose();
      },
    });
  };

  const chapterLabel =
    typeof chapterIndex === 'number'
      ? `${chapterIndex}. ${chapterTitle || 'Без назви'}`
      : chapterTitle || 'Без назви';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Закрити вікно"
        disabled={isUploading}
        onClick={onClose}
        className="fixed inset-0 cursor-default bg-primary/25 backdrop-blur-[2px]"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="upload-revision-modal-title"
        className="relative z-10 w-full max-w-xl rounded-2xl border border-border bg-background p-6 shadow-xl sm:p-8"
      >
        {/* Кнопка закриття у правому верхньому куті */}
        <button
          type="button"
          disabled={isUploading}
          onClick={onClose}
          aria-label="Закрити вікно"
          className="absolute top-5 right-5 inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-primary disabled:opacity-50"
        >
          <X className="size-4" />
        </button>

        {/* Заголовок та контекст рукопису / розділу */}
        <h2
          id="upload-revision-modal-title"
          className="pr-8 text-2xl font-bold tracking-tight text-foreground"
        >
          Завантажити нову версію
        </h2>

        <div className="mt-3 space-y-1.5 text-sm text-foreground">
          {manuscriptTitle && (
            <p>
              Рукопис: <span className="font-bold text-primary">{manuscriptTitle}</span>
            </p>
          )}

          <p>
            Розділ: <span className="font-bold text-primary">{chapterLabel}</span>
          </p>
        </div>

        {/* Помилка валідації або сервера */}
        {(validationError || uploadMutation.error) && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-destructive/40 bg-muted px-4 py-2.5 text-xs text-destructive"
          >
            {validationError ||
              uploadMutation.error?.message ||
              'Не вдалося завантажити файл. Спробуйте ще раз.'}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-3" noValidate>
          <input
            ref={fileInputRef}
            id="revision-file-input"
            type="file"
            accept=".txt,.md,text/plain,text/markdown"
            disabled={isUploading}
            onChange={handleInputChange}
            className="sr-only"
          />

          {/* Зона вибору / перетягування файлу */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={cn(
              'flex min-h-36 flex-col items-center justify-center rounded-2xl border-2 border-dashed px-5 py-6 text-center transition-colors',
              isDragging
                ? 'border-primary bg-muted'
                : 'border-border bg-muted/70 hover:border-primary/50',
            )}
          >
            {selectedFile ? (
              <div className="flex w-full max-w-md flex-col items-center gap-3">
                <div className="flex w-full items-center justify-between gap-3 rounded-xl border border-border bg-background px-4 py-2.5 text-left">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <FileText className="size-4 shrink-0 text-primary" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-primary">
                        {selectedFile.name}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {formatFileSize(selectedFile.size)}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isUploading}
                    onClick={() => setSelectedFile(null)}
                    aria-label="Прибрати обраний файл"
                    className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-destructive disabled:opacity-50"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={isUploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="text-xs font-medium text-primary underline-offset-4 hover:underline disabled:opacity-50"
                >
                  Обрати інший файл
                </button>
              </div>
            ) : (
              <Button
                type="button"
                variant="outline"
                disabled={isUploading}
                onClick={() => fileInputRef.current?.click()}
                className="h-10 min-w-48 rounded-full border-border bg-background px-8 text-sm font-medium text-foreground hover:border-primary hover:bg-card"
              >
                Обрати файл
              </Button>
            )}
          </div>

          <p className="text-xs text-muted-foreground">Лише .txt або .md, до 10 МБ</p>

          {/* Кнопка збереження */}
          <div className="pt-2">
            <Button
              type="submit"
              variant="accent"
              disabled={!selectedFile || isUploading}
              className="h-10 w-full rounded-full text-sm font-medium"
            >
              {isUploading ? 'Завантаження...' : 'Зберегти зміни'}
            </Button>
          </div>

          <p className="pt-1 text-center text-[11px] text-muted-foreground">
            Після завантаження нової версії рукопису, номер версії буде призначено автоматично
          </p>
        </form>
      </div>
    </div>
  );
}
