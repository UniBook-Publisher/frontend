import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ImageOff,
  Loader2,
  Maximize2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';

import { formatRevisionDate } from '@/entities/chapter/api/use-revisions.ts';
import {
  type CoverVersionItem,
  useApproveCoverVersionMutation,
  useCoverVersionsQuery,
} from '@/entities/manuscript/api/use-cover-versions.ts';
import type { ManuscriptItem } from '@/entities/manuscript/api/use-manuscripts.ts';
import { useStorageFileUrl } from '@/shared/api/storage.ts';
import { cn } from '@/shared/lib/utils.ts';
import { Button } from '@/shared/ui/button.tsx';

import { UploadCoverModal } from './UploadCoverModal.tsx';

type ManuscriptCoverTabProps = {
  manuscript: ManuscriptItem;
  userRole?: string;
  currentUserId?: string;
};

function getApproveCoverErrorMessage(error: unknown): string {
  if (error && typeof error === 'object') {
    const status = 'status' in error ? Number(error.status) : undefined;
    const detail =
      'detail' in error && typeof error.detail === 'string' && error.detail.trim()
        ? error.detail
        : undefined;

    if (status === 403) {
      return detail ?? 'Затвердити макет обкладинки може лише автор рукопису.';
    }
    if (status === 422) {
      return detail ?? 'Затвердження обкладинки недоступне для поточного статусу рукопису.';
    }
    if (detail) {
      return detail;
    }
  }

  return 'Не вдалося затвердити варіант обкладинки. Спробуйте ще раз.';
}

function CoverImagePreview({ fileUrl, alt }: { fileUrl?: string; alt: string }) {
  const { src, isLoading, isError } = useStorageFileUrl(fileUrl);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (isLoading) {
    return <div className="h-full w-full animate-pulse bg-muted" />;
  }

  const hasLoadError = Boolean(src && failedSrc === src);

  if (!src || isError || hasLoadError) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-card px-3 text-center text-muted-foreground">
        <ImageOff className="size-6 opacity-60" />
        <span className="text-[11px]">Зображення недоступне</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailedSrc(src)}
      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
    />
  );
}

function LightboxCoverImage({ fileUrl, alt }: { fileUrl?: string; alt: string }) {
  const { src, isLoading, isError } = useStorageFileUrl(fileUrl);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (isLoading) {
    return (
      <div className="flex h-96 w-64 animate-pulse items-center justify-center rounded-md border border-border bg-muted">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const hasLoadError = Boolean(src && failedSrc === src);

  if (!src || isError || hasLoadError) {
    return (
      <div className="flex h-80 w-60 flex-col items-center justify-center gap-2 rounded-md border border-border bg-muted px-4 text-center text-muted-foreground">
        <ImageOff className="size-7 opacity-60" />
        <span className="text-xs">Не вдалося завантажити зображення</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      onError={() => setFailedSrc(src)}
      className="max-h-[75vh] w-auto rounded-md border border-border object-contain"
    />
  );
}

export function ManuscriptCoverTab({
  manuscript,
  userRole,
  currentUserId,
}: ManuscriptCoverTabProps) {
  const manuscriptId = manuscript.manuscript_id ?? '';
  const carouselRef = useRef<HTMLDivElement>(null);

  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [confirmApproveVersion, setConfirmApproveVersion] = useState<CoverVersionItem | null>(null);
  const [lightboxVersion, setLightboxVersion] = useState<CoverVersionItem | null>(null);
  const [visibleCount, setVisibleCount] = useState(3);
  const [activeIndex, setActiveIndex] = useState(0);

  const {
    data: coverVersions = [],
    isLoading,
    isError,
  } = useCoverVersionsQuery(manuscriptId, Boolean(manuscriptId));

  const approveMutation = useApproveCoverVersionMutation(manuscriptId);

  const isInDesign = manuscript.status === 'IN_DESIGN';
  const isAssignedDesigner =
    userRole === 'DESIGNER' &&
    (!manuscript.assignedDesigner?.user_id ||
      !currentUserId ||
      manuscript.assignedDesigner.user_id === currentUserId);

  const canUploadCover = isInDesign && isAssignedDesigner;

  const approvedVersion = useMemo(
    () => coverVersions.find((item) => Boolean(item.is_approved)),
    [coverVersions],
  );

  // Автор може обрати або змінити затверджену обкладинку, доки рукопис перебуває у статусі IN_DESIGN
  const canApproveCover = userRole === 'AUTHOR' && isInDesign;

  const maxStartIndex = Math.max(0, coverVersions.length - visibleCount);
  const hasCarouselOverflow = maxStartIndex > 0;
  const clampedActiveIndex = Math.min(activeIndex, maxStartIndex);
  const canScrollPrev = clampedActiveIndex > 0;
  const canScrollNext = clampedActiveIndex < maxStartIndex;

  const syncCarouselMetrics = useCallback(() => {
    const container = carouselRef.current;
    if (!container) return;

    const firstCard = container.firstElementChild as HTMLElement | null;
    const secondCard = firstCard?.nextElementSibling as HTMLElement | null;

    if (!firstCard) {
      setVisibleCount(3);
      setActiveIndex(0);
      return;
    }

    const step = secondCard
      ? secondCard.offsetLeft - firstCard.offsetLeft
      : firstCard.offsetWidth + 20;

    const nextVisibleCount =
      step > 0 ? Math.max(1, Math.round((container.clientWidth + 20) / step)) : 1;
    const nextMaxIndex = Math.max(0, coverVersions.length - nextVisibleCount);

    setVisibleCount(nextVisibleCount);

    const { scrollLeft, scrollWidth, clientWidth } = container;
    if (scrollLeft + clientWidth >= scrollWidth - 4) {
      setActiveIndex(nextMaxIndex);
      return;
    }

    const nextIndex =
      step > 0 ? Math.min(nextMaxIndex, Math.max(0, Math.round(scrollLeft / step))) : 0;
    setActiveIndex(nextIndex);
  }, [coverVersions.length]);

  useEffect(() => {
    syncCarouselMetrics();

    const container = carouselRef.current;
    if (!container) return;

    const resizeObserver = new ResizeObserver(() => {
      syncCarouselMetrics();
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
    };
  }, [coverVersions.length, syncCarouselMetrics]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;

      if (lightboxVersion) {
        setLightboxVersion(null);
      } else if (confirmApproveVersion && !approveMutation.isPending) {
        setConfirmApproveVersion(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxVersion, confirmApproveVersion, approveMutation.isPending]);

  const scrollToSlide = (targetIndex: number) => {
    const container = carouselRef.current;
    if (!container) return;

    const clamped = Math.min(maxStartIndex, Math.max(0, targetIndex));
    const firstCard = container.firstElementChild as HTMLElement | undefined;
    const targetCard = container.children[clamped] as HTMLElement | undefined;

    if (targetCard) {
      const baseOffset = firstCard?.offsetLeft ?? 0;
      container.scrollTo({
        left: Math.max(0, targetCard.offsetLeft - baseOffset),
        behavior: 'smooth',
      });
    }
  };

  const handleConfirmApprove = async () => {
    const versionNumber = confirmApproveVersion?.version_number;
    if (typeof versionNumber !== 'number') return;

    try {
      await approveMutation.mutateAsync(versionNumber);
      toast.success(`Обкладинку (Версія ${versionNumber}) затверджено`);
      setConfirmApproveVersion(null);
    } catch (error) {
      toast.error(getApproveCoverErrorMessage(error));
    }
  };

  const rangeStart = clampedActiveIndex + 1;
  const rangeEnd = Math.min(coverVersions.length, clampedActiveIndex + visibleCount);

  return (
    <div>
      {/* Заголовок секції, кнопки прокрутки каруселі та кнопка подачі макета дизайнером */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-base font-bold text-primary">Запропоновані дизайнером обкладинки</h2>

          {approvedVersion && typeof approvedVersion.version_number === 'number' && (
            <p className="text-xs text-emerald-700">
              Обраний варіант: Версія {approvedVersion.version_number}
              {canApproveCover ? ' (можна змінити на інший)' : ''}
            </p>
          )}
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-3">
          {!isLoading && !isError && hasCarouselOverflow && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground tabular-nums">
                {rangeStart === rangeEnd
                  ? `${rangeStart} з ${coverVersions.length}`
                  : `${rangeStart}–${rangeEnd} з ${coverVersions.length}`}
              </span>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Попередні варіанти обкладинки"
                  disabled={!canScrollPrev}
                  onClick={() => scrollToSlide(clampedActiveIndex - 1)}
                  className="inline-flex size-8 items-center justify-center rounded-full border border-border bg-background text-primary transition-colors hover:border-primary disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft className="size-4" />
                </button>

                <button
                  type="button"
                  aria-label="Наступні варіанти обкладинки"
                  disabled={!canScrollNext}
                  onClick={() => scrollToSlide(clampedActiveIndex + 1)}
                  className="inline-flex size-8 items-center justify-center rounded-full border border-border bg-background text-primary transition-colors hover:border-primary disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronRight className="size-4" />
                </button>
              </div>
            </div>
          )}

          {canUploadCover && (
            <Button
              type="button"
              variant="accent"
              size="sm"
              onClick={() => setIsUploadModalOpen(true)}
              className="h-9 rounded-full px-5 text-xs font-medium"
            >
              Завантажити нову версію
            </Button>
          )}
        </div>
      </div>

      {/* Стан завантаження / помилки / порожнього списку / карусель карток */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((item) => (
            <div key={item} className="space-y-3">
              <div className="h-96 animate-pulse rounded-2xl border border-border bg-muted/60" />
              <div className="h-10 animate-pulse rounded-full bg-muted/60" />
            </div>
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-destructive/40 bg-muted p-6 text-sm text-destructive">
          Не вдалося завантажити варіанти обкладинки. Спробуйте оновити сторінку.
        </div>
      ) : coverVersions.length === 0 ? (
        <div className="rounded-xl border border-border/70 bg-background px-6 py-12 text-center">
          <p className="text-sm font-medium text-primary">Варіантів обкладинки поки що немає</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {canUploadCover
              ? 'Натисніть «Завантажити нову версію», щоб додати перший макет обкладинки.'
              : 'Запропоновані дизайнером макети обкладинки з’являться тут.'}
          </p>
        </div>
      ) : (
        <div>
          <div
            ref={carouselRef}
            onScroll={syncCarouselMetrics}
            className="relative flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-smooth scrollbar-none [-ms-overflow-style:none]"
          >
            {coverVersions.map((version, index) => {
              const versionNumber = version.version_number ?? index + 1;
              const hasFileUrl = Boolean(version.file_url);
              const isApproved = Boolean(version.is_approved);

              return (
                <div
                  key={version.id ?? `cover-version-${versionNumber}-${index}`}
                  className="flex w-full shrink-0 snap-start flex-col gap-3 sm:w-[calc((100%-1.25rem)/2)] lg:w-[calc((100%-2.5rem)/3)]"
                >
                  {/* Картка версії обкладинки */}
                  <article
                    className={cn(
                      'flex flex-1 flex-col justify-between rounded-2xl border p-5 transition-colors',
                      isApproved
                        ? 'border-emerald-600/70 bg-emerald-500/5'
                        : 'border-border bg-muted/45',
                    )}
                  >
                    {/* Бейдж затвердження або підказка збільшення */}
                    <div className="mb-3 flex min-h-5 items-center justify-between gap-2">
                      {isApproved ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-600/60 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                          <CheckCircle2 className="size-3" />
                          <span>Затверджено</span>
                        </span>
                      ) : (
                        <span />
                      )}

                      {hasFileUrl && (
                        <button
                          type="button"
                          onClick={() => setLightboxVersion(version)}
                          aria-label={`Переглянути версію ${versionNumber} у повному розмірі`}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground transition-colors hover:text-primary"
                        >
                          <Maximize2 className="size-3" />
                          <span>Збільшити</span>
                        </button>
                      )}
                    </div>

                    {/* Макет обкладинки */}
                    <button
                      type="button"
                      disabled={!hasFileUrl}
                      onClick={() => {
                        if (hasFileUrl) setLightboxVersion(version);
                      }}
                      className="group relative mx-auto mb-5 aspect-2/3 w-full max-w-56 overflow-hidden rounded-sm border border-border/60 bg-card shadow-sm focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:outline-none disabled:cursor-default"
                    >
                      <CoverImagePreview
                        fileUrl={version.file_url}
                        alt={`Обкладинка рукопису — Версія ${versionNumber}`}
                      />
                    </button>

                    {/* Номер версії та дата завантаження */}
                    <div className="space-y-0.5">
                      <p className="text-sm font-bold text-primary">Версія {versionNumber}</p>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        Завантажено {formatRevisionDate(version.uploaded_at)}
                      </p>
                    </div>
                  </article>

                  {/* Статус або кнопка затвердження під карткою */}
                  {isApproved ? (
                    <div className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full border border-emerald-600/60 bg-emerald-500/10 px-4 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="size-3.5" />
                      <span>Затверджено</span>
                    </div>
                  ) : (
                    canApproveCover &&
                    typeof version.version_number === 'number' && (
                      <Button
                        type="button"
                        variant="accent"
                        disabled={approveMutation.isPending}
                        onClick={() => setConfirmApproveVersion(version)}
                        className="h-10 w-full rounded-full text-xs font-semibold"
                      >
                        Затвердити
                      </Button>
                    )
                  )}
                </div>
              );
            })}
          </div>

          {/* Клікабельні індикатори слайдів замість системного скролбара */}
          {hasCarouselOverflow && (
            <div
              role="tablist"
              aria-label="Позиція каруселі обкладинок"
              className="mt-4 flex items-center justify-center gap-1.5"
            >
              {Array.from({ length: maxStartIndex + 1 }).map((_, dotIndex) => {
                const isActive = dotIndex === clampedActiveIndex;
                return (
                  <button
                    key={dotIndex}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={`Перейти до позиції ${dotIndex + 1}`}
                    onClick={() => scrollToSlide(dotIndex)}
                    className={cn(
                      'h-1.5 rounded-full transition-all',
                      isActive ? 'w-6 bg-primary' : 'w-1.5 bg-border hover:bg-primary/45',
                    )}
                  />
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Модальне вікно завантаження нової версії дизайнером */}
      {canUploadCover && isUploadModalOpen && (
        <UploadCoverModal
          manuscriptId={manuscriptId}
          manuscriptTitle={manuscript.title}
          onClose={() => setIsUploadModalOpen(false)}
        />
      )}

      {/* Попап підтвердження затвердження обкладинки автором */}
      {confirmApproveVersion && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Закрити"
            disabled={approveMutation.isPending}
            onClick={() => setConfirmApproveVersion(null)}
            className="fixed inset-0 cursor-default bg-black/45"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="approve-cover-modal-title"
            className="relative z-10 w-full max-w-md rounded-2xl border border-border bg-background p-6 shadow-xl sm:p-7"
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <h3
                id="approve-cover-modal-title"
                className="text-xl font-bold tracking-tight text-primary"
              >
                Затвердити обкладинку?
              </h3>

              <button
                type="button"
                onClick={() => setConfirmApproveVersion(null)}
                disabled={approveMutation.isPending}
                aria-label="Закрити"
                className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-foreground transition-colors hover:bg-muted disabled:opacity-50"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs leading-relaxed text-foreground">
              <p>
                Ви обираєте{' '}
                <span className="font-semibold text-primary">
                  Версію {confirmApproveVersion.version_number}
                </span>
                {approvedVersion && typeof approvedVersion.version_number === 'number'
                  ? ` замість поточної затвердженої Версії ${approvedVersion.version_number}`
                  : ''}{' '}
                як фінальну обкладинку для рукопису.
              </p>

              <p className="text-muted-foreground">
                Обраний варіант буде використано під час публікації книги. За потреби ви зможете
                змінити вибір, доки рукопис перебуває на етапі оформлення.
              </p>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={approveMutation.isPending}
                onClick={() => setConfirmApproveVersion(null)}
                className="h-9 rounded-full px-5 text-xs font-medium"
              >
                Скасувати
              </Button>

              <Button
                type="button"
                variant="accent"
                size="sm"
                disabled={approveMutation.isPending}
                onClick={() => void handleConfirmApprove()}
                className="h-9 rounded-full px-6 text-xs font-semibold"
              >
                {approveMutation.isPending ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    <span>Затвердження...</span>
                  </>
                ) : (
                  'Підтвердити'
                )}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Повноекранний перегляд обраної обкладинки */}
      {lightboxVersion && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Закрити перегляд"
            onClick={() => setLightboxVersion(null)}
            className="fixed inset-0 cursor-default bg-black/70"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Обкладинка — Версія ${lightboxVersion.version_number ?? ''}`}
            className="relative z-10 flex max-h-[92vh] max-w-2xl flex-col items-center gap-3 rounded-2xl border border-border bg-background p-5 shadow-2xl"
          >
            <div className="flex w-full items-center justify-between gap-4">
              <div>
                <p className="text-sm font-bold text-primary">
                  Версія {lightboxVersion.version_number}
                </p>
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  Завантажено {formatRevisionDate(lightboxVersion.uploaded_at)}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setLightboxVersion(null)}
                aria-label="Закрити"
                className="inline-flex size-8 items-center justify-center rounded-md text-foreground transition-colors hover:bg-muted"
              >
                <X className="size-4" />
              </button>
            </div>

            <LightboxCoverImage
              fileUrl={lightboxVersion.file_url}
              alt={`Обкладинка — Версія ${lightboxVersion.version_number ?? ''}`}
            />
          </div>
        </div>
      )}
    </div>
  );
}
