import { ImagePlus, Loader2, X } from 'lucide-react';
import { type ChangeEvent, type DragEvent, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

import { useUploadCoverVersionMutation } from '@/entities/manuscript/api/use-cover-versions.ts';
import { cn } from '@/shared/lib/utils.ts';
import { Button } from '@/shared/ui/button.tsx';

type UploadCoverModalProps = {
  manuscriptId: string;
  manuscriptTitle?: string;
  onClose: () => void;
};

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 МБ
const ACCEPTED_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const ACCEPTED_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp'];

function validateCoverFile(file: File): string | null {
  const lowerName = file.name.toLowerCase();
  const hasValidExtension = ACCEPTED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  const hasValidMime = ACCEPTED_MIME_TYPES.includes(file.type);

  if (!hasValidExtension && !hasValidMime) {
    return 'Підтримуються лише зображення у форматах .png, .jpg, .jpeg або .webp.';
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return 'Розмір файлу не повинен перевищувати 10 МБ.';
  }

  return null;
}

function getUploadCoverErrorMessage(error: unknown): string {
  if (error && typeof error === 'object') {
    const status = 'status' in error ? Number(error.status) : undefined;
    const detail =
      'detail' in error && typeof error.detail === 'string' && error.detail.trim()
        ? error.detail
        : undefined;

    if (status === 400) {
      return detail ?? 'Некоректний файл обкладинки. Перевірте формат та розмір зображення.';
    }
    if (status === 403) {
      return detail ?? 'Завантажувати макети обкладинки може лише призначений дизайнер.';
    }
    if (status === 422) {
      return detail ?? 'Завантаження обкладинки доступне лише у статусі «На оформленні».';
    }
    if (detail) {
      return detail;
    }
  }

  return 'Не вдалося завантажити нову версію обкладинки. Спробуйте ще раз.';
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} КБ`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} МБ`;
}

export function UploadCoverModal({
  manuscriptId,
  manuscriptTitle,
  onClose,
}: UploadCoverModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const uploadMutation = useUploadCoverVersionMutation(manuscriptId);

  useEffect(() => {
    if (!previewUrl) return;

    return () => {
      URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !uploadMutation.isPending) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, uploadMutation.isPending]);

  const applySelectedFile = (file?: File) => {
    if (!file) return;

    const error = validateCoverFile(file);
    if (error) {
      setValidationError(error);
      return;
    }

    setValidationError(null);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    applySelectedFile(event.target.files?.[0]);
    event.target.value = '';
  };

  const handleDragOver = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    if (!uploadMutation.isPending) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (uploadMutation.isPending) return;

    applySelectedFile(event.dataTransfer.files?.[0]);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedFile || uploadMutation.isPending) return;

    try {
      await uploadMutation.mutateAsync(selectedFile);
      toast.success('Нову версію обкладинки завантажено');
      onClose();
    } catch (error) {
      toast.error(getUploadCoverErrorMessage(error));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Закрити"
        disabled={uploadMutation.isPending}
        onClick={onClose}
        className="fixed inset-0 cursor-default bg-black/45"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="upload-cover-modal-title"
        className="relative z-10 w-full max-w-2xl rounded-2xl border border-border bg-background p-6 shadow-xl sm:p-9"
      >
        {/* Шапка */}
        <div className="mb-5 flex items-start justify-between gap-4">
          <h2
            id="upload-cover-modal-title"
            className="text-2xl font-bold tracking-tight text-primary sm:text-3xl"
          >
            Завантажити нову версію
          </h2>

          <button
            type="button"
            onClick={onClose}
            disabled={uploadMutation.isPending}
            aria-label="Закрити"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-foreground transition-colors hover:bg-muted disabled:opacity-50"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Метадані рукопису */}
        {manuscriptTitle && (
          <p className="mb-5 text-xs text-foreground">
            Рукопис: <span className="font-semibold text-primary">{manuscriptTitle}</span>
          </p>
        )}

        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
          <input
            ref={fileInputRef}
            id="cover-version-file-input"
            type="file"
            accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
            disabled={uploadMutation.isPending}
            onChange={handleFileChange}
            className="sr-only"
          />

          {/* Зона вибору / перетягування файлу */}
          <label
            htmlFor="cover-version-file-input"
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={cn(
              'flex min-h-44 cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-6 py-6 text-center transition-colors',
              isDragging
                ? 'border-primary bg-muted'
                : 'border-border bg-muted/65 hover:border-primary/60',
              uploadMutation.isPending && 'pointer-events-none opacity-60',
            )}
          >
            {previewUrl && selectedFile ? (
              <div className="flex flex-col items-center gap-3 sm:flex-row sm:text-left">
                <img
                  src={previewUrl}
                  alt="Попередній перегляд обкладинки"
                  className="h-32 w-22 rounded-md border border-border object-cover shadow-xs"
                />

                <div className="space-y-2">
                  <div>
                    <p className="max-w-xs truncate text-xs font-semibold text-primary">
                      {selectedFile.name}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {formatFileSize(selectedFile.size)}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={(event) => {
                      event.preventDefault();
                      fileInputRef.current?.click();
                    }}
                    className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-background px-4 text-xs font-medium text-foreground transition-colors hover:border-primary"
                  >
                    <ImagePlus className="size-3.5" />
                    <span>Обрати інший файл</span>
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={(event) => {
                  event.preventDefault();
                  fileInputRef.current?.click();
                }}
                className="inline-flex h-10 min-w-52 items-center justify-center rounded-full border border-border bg-background px-8 text-xs font-medium text-foreground shadow-2xs transition-colors hover:border-primary"
              >
                Обрати файл
              </button>
            )}
          </label>

          <p className="text-xs text-muted-foreground">
            Лише .png, .jpg, .jpeg або .webp, до 10 МБ
          </p>

          {validationError && (
            <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive">
              {validationError}
            </div>
          )}

          <Button
            type="submit"
            variant="accent"
            disabled={!selectedFile || uploadMutation.isPending}
            className="mt-2 h-11 w-full rounded-full text-xs font-semibold"
          >
            {uploadMutation.isPending ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                <span>Завантаження...</span>
              </>
            ) : (
              'Зберегти зміни'
            )}
          </Button>

          <p className="text-[11px] text-muted-foreground">
            Після завантаження нової версії обкладинки, номер версії буде призначено автоматично
          </p>
        </form>
      </div>
    </div>
  );
}
