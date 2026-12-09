import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  FileImage,
  History,
  ImagePlus,
  Lightbulb,
  Loader2,
  ShieldAlert,
  Sparkles,
  Type,
  X,
  XCircle,
} from 'lucide-react';
import { type ChangeEvent, type DragEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { toast } from 'sonner';

import {
  type CoverAiAnalysisItem,
  useAnalyzeCoverMutation,
  useCoverAiAnalysisHistoryQuery,
} from '@/entities/manuscript/api/use-cover-ai-analysis';
import { useManuscriptsQuery } from '@/entities/manuscript/api/use-manuscripts';
import { formatManuscriptDateTime } from '@/entities/manuscript/model/manuscript-helpers';
import { useCurrentUserQuery } from '@/entities/user/api/use-current-user';
import type { UserRole } from '@/entities/user/model/user-helpers';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';

const ALLOWED_ROLES: readonly UserRole[] = ['DESIGNER', 'EDITOR', 'CHIEF_EDITOR', 'ADMIN'];
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 МБ
const ACCEPTED_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const ACCEPTED_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp'];

const COVER_VERDICT_OPTIONS = [
  'APPROVED_FOR_REVIEW',
  'NEEDS_REVISION',
  'REJECTED',
  'MANUAL_REVIEW_REQUIRED',
] as const;

function canAccessAiAnalysis(role?: UserRole): boolean {
  return Boolean(role && ALLOWED_ROLES.includes(role));
}

function validateImageFile(file: File): string | null {
  const lowerName = file.name.toLowerCase();
  const hasValidExtension = ACCEPTED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  const hasValidMime = ACCEPTED_MIME_TYPES.includes(file.type);

  if (!hasValidExtension && !hasValidMime) {
    return 'Підтримуються лише зображення у форматах .png, .jpg, .jpeg або .webp.';
  }

  if (file.size === 0) {
    return 'Обраний файл порожній.';
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return 'Розмір файлу не повинен перевищувати 10 МБ.';
  }

  return null;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} КБ`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} МБ`;
}

function formatProcessingTime(ms?: number): string | null {
  if (typeof ms !== 'number' || Number.isNaN(ms)) return null;
  if (ms < 1000) return `${ms} мс`;
  return `${(ms / 1000).toFixed(2)} с`;
}

function getAnalyzeErrorMessage(error: unknown): string {
  if (error && typeof error === 'object') {
    const status = 'status' in error ? Number(error.status) : undefined;
    const detail =
      'detail' in error && typeof error.detail === 'string' && error.detail.trim()
        ? error.detail
        : undefined;

    if (status === 400) {
      return detail ?? 'Некоректний або непідтримуваний формат зображення.';
    }
    if (status === 403) {
      return detail ?? 'У вас недостатньо прав для запуску AI-перевірки обкладинки.';
    }
    if (status === 404) {
      return detail ?? 'Обраний рукопис не знайдено.';
    }
    if (detail) {
      return detail;
    }
  }

  return 'Не вдалося виконати AI-аналіз обкладинки. Спробуйте ще раз.';
}

type VerdictPresentation = {
  label: string;
  className: string;
  Icon: typeof CheckCircle2;
};

function getVerdictPresentation(verdict?: string): VerdictPresentation {
  const normalized = (verdict ?? '').trim().toUpperCase();

  switch (normalized) {
    case 'APPROVED_FOR_REVIEW':
      return {
        label: 'Схвалено до розгляду',
        className: 'border-emerald-600/60 bg-emerald-500/10 text-emerald-800',
        Icon: CheckCircle2,
      };
    case 'NEEDS_REVISION':
      return {
        label: 'Потребує доопрацювання',
        className: 'border-amber-600/60 bg-amber-500/10 text-amber-800',
        Icon: AlertTriangle,
      };
    case 'REJECTED':
      return {
        label: 'Відхилено',
        className: 'border-destructive/60 bg-destructive/10 text-destructive',
        Icon: XCircle,
      };
    case 'MANUAL_REVIEW_REQUIRED':
      return {
        label: 'Потрібна ручна перевірка',
        className: 'border-sky-600/60 bg-sky-500/10 text-sky-800',
        Icon: Eye,
      };
    default:
      return {
        label: verdict?.trim() || 'Оцінено',
        className: 'border-primary/40 bg-primary/10 text-primary',
        Icon: CheckCircle2,
      };
  }
}

function getScoreMetrics(score?: number): {
  displayValue: string;
  maxLabel: string;
  percent: number;
  barClassName: string;
} | null {
  if (typeof score !== 'number' || Number.isNaN(score)) return null;

  const isTenScale = score <= 10;
  const percent = Math.min(100, Math.max(0, isTenScale ? score * 10 : score));

  const barClassName =
    percent >= 75 ? 'bg-emerald-600' : percent >= 50 ? 'bg-amber-500' : 'bg-destructive';

  return {
    displayValue: String(score),
    maxLabel: isTenScale ? '/ 10' : '/ 100',
    percent,
    barClassName,
  };
}

export function CoverAiAnalysisPage() {
  const [searchParams] = useSearchParams();
  const initialManuscriptId = searchParams.get('manuscriptId') ?? '';

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [selectedManuscriptId, setSelectedManuscriptId] = useState(initialManuscriptId);
  const [activeResult, setActiveResult] = useState<CoverAiAnalysisItem | null>(null);
  const [verdictFilter, setVerdictFilter] = useState('');

  const { data: currentUser, isLoading: isUserLoading } = useCurrentUserQuery();
  const role = currentUser?.role;
  const hasAccess = canAccessAiAnalysis(role);
  const isAdmin = role === 'ADMIN';

  const { data: manuscripts = [], isLoading: isManuscriptsLoading } = useManuscriptsQuery({
    role,
    enabled: hasAccess,
  });

  const analyzeMutation = useAnalyzeCoverMutation();

  const {
    data: analysisHistory = [],
    isLoading: isHistoryLoading,
    isError: isHistoryError,
  } = useCoverAiAnalysisHistoryQuery(verdictFilter, isAdmin);

  useEffect(() => {
    if (!previewUrl) return;

    return () => {
      URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const manuscriptTitleById = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of manuscripts) {
      if (item.manuscript_id && item.title) {
        map.set(item.manuscript_id, item.title);
      }
    }
    return map;
  }, [manuscripts]);

  const availableVerdicts = useMemo(() => {
    const set = new Set<string>(COVER_VERDICT_OPTIONS);
    for (const item of analysisHistory) {
      if (item.verdict?.trim()) {
        set.add(item.verdict.trim());
      }
    }
    return Array.from(set);
  }, [analysisHistory]);

  const applySelectedFile = (file?: File) => {
    if (!file) return;

    const error = validateImageFile(file);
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
    if (!analyzeMutation.isPending) {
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
    if (analyzeMutation.isPending) return;

    applySelectedFile(event.dataTransfer.files?.[0]);
  };

  const handleAnalyzeSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedFile || analyzeMutation.isPending) return;

    try {
      const response = await analyzeMutation.mutateAsync({
        file: selectedFile,
        manuscriptId: selectedManuscriptId || undefined,
      });
      setActiveResult(response);
      toast.success('AI-перевірку обкладинки завершено');
    } catch (error) {
      toast.error(getAnalyzeErrorMessage(error));
    }
  };

  if (isUserLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-8">
        <div className="mb-3 h-8 w-64 animate-pulse rounded bg-muted" />
        <div className="mb-7 h-4 w-96 animate-pulse rounded bg-muted" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="h-80 animate-pulse rounded-xl border border-border bg-muted/60" />
          <div className="h-80 animate-pulse rounded-xl border border-border bg-muted/60" />
        </div>
      </div>
    );
  }

  if (!hasAccess) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-8">
        <div className="rounded-xl border border-destructive/40 bg-muted p-6">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 size-5 shrink-0 text-destructive" />
            <div className="space-y-2">
              <h1 className="text-base font-bold text-primary">Доступ обмежено</h1>
              <p className="text-xs leading-relaxed text-foreground">
                AI-перевірка обкладинок доступна лише дизайнерам, редакторам, головному редактору та
                адміністраторам.
              </p>
              <Link
                to="/manuscripts"
                className="inline-block text-xs font-semibold text-accent hover:underline"
              >
                Повернутися до рукописів
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const verdictInfo = activeResult ? getVerdictPresentation(activeResult.verdict) : null;
  const VerdictIcon = verdictInfo?.Icon ?? CheckCircle2;
  const scoreMetrics = activeResult ? getScoreMetrics(activeResult.qualityScore) : null;
  const processingTimeLabel = activeResult
    ? formatProcessingTime(activeResult.processingTimeMs)
    : null;
  const linkedManuscriptTitle = activeResult?.manuscriptId
    ? manuscriptTitleById.get(activeResult.manuscriptId)
    : undefined;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-8">
      {/* Заголовок сторінки */}
      <div className="mb-7 space-y-1.5">
        <h1 className="text-3xl font-bold tracking-tight text-primary">AI-перевірка обкладинки</h1>
        <p className="max-w-2xl text-sm text-foreground">
          Завантажте макет обкладинки, щоб отримати оцінку композиції, читабельності типографіки та
          рекомендації перед подачею автору або публікацією.
        </p>
      </div>

      {/* Основна двоколонкова сітка: форма завантаження + результат аналізу */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        {/* Ліва картка: завантаження зображення */}
        <section className="rounded-xl border border-border bg-background p-6">
          <h2 className="mb-4 text-base font-bold text-primary">Макет для перевірки</h2>

          <form onSubmit={(event) => void handleAnalyzeSubmit(event)} className="space-y-4">
            <input
              ref={fileInputRef}
              id="cover-ai-file-input"
              type="file"
              accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
              disabled={analyzeMutation.isPending}
              onChange={handleFileChange}
              className="sr-only"
            />

            <label
              htmlFor="cover-ai-file-input"
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={cn(
                'flex min-h-56 cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-5 py-6 text-center transition-colors',
                isDragging
                  ? 'border-primary bg-muted'
                  : 'border-border bg-muted/60 hover:border-primary/60',
                analyzeMutation.isPending && 'pointer-events-none opacity-60',
              )}
            >
              {previewUrl && selectedFile ? (
                <div className="flex w-full flex-col items-center gap-3.5">
                  <img
                    src={previewUrl}
                    alt="Попередній перегляд обкладинки"
                    className="h-44 w-auto rounded-md border border-border object-contain shadow-xs"
                  />

                  <div className="space-y-1">
                    <p className="max-w-64 truncate text-xs font-semibold text-primary">
                      {selectedFile.name}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {formatFileSize(selectedFile.size)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={(event) => {
                        event.preventDefault();
                        fileInputRef.current?.click();
                      }}
                      className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-background px-4 text-xs font-medium text-foreground transition-colors hover:border-primary"
                    >
                      <ImagePlus className="size-3.5" />
                      <span>Замінити файл</span>
                    </button>

                    <button
                      type="button"
                      onClick={(event) => {
                        event.preventDefault();
                        setSelectedFile(null);
                        setPreviewUrl(null);
                        setValidationError(null);
                      }}
                      aria-label="Очистити обраний файл"
                      className="inline-flex size-8 items-center justify-center rounded-full border border-border bg-background text-muted-foreground transition-colors hover:border-destructive hover:text-destructive"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex size-11 items-center justify-center rounded-full border border-border bg-background text-primary">
                    <ImagePlus className="size-5" />
                  </div>

                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-primary">
                      Перетягніть зображення сюди або оберіть файл
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Формати .png, .jpg, .jpeg або .webp, до 10 МБ
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={(event) => {
                      event.preventDefault();
                      fileInputRef.current?.click();
                    }}
                    className="mt-1 inline-flex h-9 items-center justify-center rounded-full border border-border bg-background px-6 text-xs font-medium text-foreground shadow-2xs transition-colors hover:border-primary"
                  >
                    Обрати файл
                  </button>
                </>
              )}
            </label>

            {/* Опціональна прив'язка до рукопису */}
            <div className="space-y-1.5">
              <label
                htmlFor="ai-analysis-manuscript-select"
                className="block text-xs font-medium text-foreground"
              >
                Прив&apos;язка до рукопису{' '}
                <span className="text-muted-foreground">(необов&apos;язково)</span>
              </label>

              <select
                id="ai-analysis-manuscript-select"
                value={selectedManuscriptId}
                disabled={analyzeMutation.isPending || isManuscriptsLoading}
                onChange={(event) => setSelectedManuscriptId(event.target.value)}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs text-foreground focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:outline-none disabled:opacity-60"
              >
                <option value="">Без прив&apos;язки до рукопису</option>
                {manuscripts.map((item) =>
                  item.manuscript_id ? (
                    <option key={item.manuscript_id} value={item.manuscript_id}>
                      {item.title || 'Без назви'}
                    </option>
                  ) : null,
                )}
              </select>
            </div>

            {validationError && (
              <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive">
                {validationError}
              </div>
            )}

            <Button
              type="submit"
              variant="accent"
              disabled={!selectedFile || analyzeMutation.isPending}
              className="h-10 w-full rounded-full text-xs font-semibold"
            >
              {analyzeMutation.isPending ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  <span>Аналізуємо обкладинку...</span>
                </>
              ) : (
                <>
                  <Sparkles className="size-3.5" />
                  <span>Перевірити обкладинку</span>
                </>
              )}
            </Button>
          </form>
        </section>

        {/* Права картка: результати AI-аналізу */}
        <section className="rounded-xl border border-border bg-background p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-primary">Результат AI-аналізу</h2>

            {activeResult?.createdAt && (
              <span className="text-[11px] text-muted-foreground tabular-nums">
                {formatManuscriptDateTime(activeResult.createdAt)}
              </span>
            )}
          </div>

          {analyzeMutation.isPending ? (
            <div className="flex min-h-72 flex-col items-center justify-center gap-3 rounded-xl border border-border/70 bg-muted/40 p-6 text-center">
              <Loader2 className="size-7 animate-spin text-accent" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-primary">
                  Мультимодальний аналіз зображення…
                </p>
                <p className="text-xs text-muted-foreground">
                  Перевіряємо типографіку, контрастність та візуальну композицію.
                </p>
              </div>
            </div>
          ) : !activeResult ? (
            <div className="flex min-h-72 flex-col items-center justify-center gap-2.5 rounded-xl border border-border/70 bg-muted/30 px-6 py-10 text-center">
              <Sparkles className="size-7 text-muted-foreground opacity-70" />
              <p className="text-sm font-medium text-primary">
                Звіт з&apos;явиться після перевірки
              </p>
              <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">
                Оберіть файл обкладинки ліворуч та натисніть «Перевірити обкладинку», щоб отримати
                оцінку якості та перелік рекомендацій.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Попередження про fallback-режим */}
              {activeResult.fallback && (
                <div className="flex items-start gap-2.5 rounded-lg border border-amber-600/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-900">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-700" />
                  <p>
                    Сформовано резервну оцінку (fallback), оскільки основний AI-сервіс тимчасово
                    недоступний.
                  </p>
                </div>
              )}

              {/* Вердикт та бал якості */}
              <div className="rounded-xl border border-border bg-muted/45 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  {verdictInfo && (
                    <span
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold',
                        verdictInfo.className,
                      )}
                    >
                      <VerdictIcon className="size-3.5" />
                      <span>{verdictInfo.label}</span>
                    </span>
                  )}

                  {scoreMetrics && (
                    <div className="flex items-baseline gap-1 tabular-nums">
                      <span className="text-2xl font-bold text-primary">
                        {scoreMetrics.displayValue}
                      </span>
                      <span className="text-xs text-muted-foreground">{scoreMetrics.maxLabel}</span>
                    </div>
                  )}
                </div>

                {scoreMetrics && (
                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-card">
                    <div
                      style={{ width: `${scoreMetrics.percent}%` }}
                      className={cn(
                        'h-full rounded-full transition-all duration-500',
                        scoreMetrics.barClassName,
                      )}
                    />
                  </div>
                )}

                {/* Метадані файлу та часу обробки */}
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                  {activeResult.fileName && (
                    <span className="inline-flex items-center gap-1">
                      <FileImage className="size-3" />
                      <span>{activeResult.fileName}</span>
                    </span>
                  )}

                  {processingTimeLabel && (
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Clock className="size-3" />
                      <span>Час аналізу: {processingTimeLabel}</span>
                    </span>
                  )}

                  {activeResult.manuscriptId && (
                    <span>
                      Рукопис:{' '}
                      <Link
                        to={`/manuscripts/${activeResult.manuscriptId}`}
                        className="font-semibold text-primary hover:text-accent hover:underline"
                      >
                        {linkedManuscriptTitle ?? activeResult.manuscriptId.slice(0, 8)}
                      </Link>
                    </span>
                  )}
                </div>
              </div>

              {/* Загальний висновок */}
              {activeResult.summary && (
                <div className="space-y-1.5">
                  <h3 className="text-xs font-bold tracking-wide text-primary uppercase">
                    Загальний висновок
                  </h3>
                  <p className="text-xs leading-relaxed whitespace-pre-line text-foreground">
                    {activeResult.summary}
                  </p>
                </div>
              )}

              {/* Типографіка */}
              {activeResult.typographyFeedback && (
                <div className="space-y-1.5 rounded-xl border border-border/80 bg-muted/30 p-4">
                  <div className="flex items-center gap-1.5 text-primary">
                    <Type className="size-3.5" />
                    <h3 className="text-xs font-bold">Типографіка та читабельність</h3>
                  </div>
                  <p className="text-xs leading-relaxed whitespace-pre-line text-foreground">
                    {activeResult.typographyFeedback}
                  </p>
                </div>
              )}

              {/* Рекомендації */}
              {activeResult.recommendations && activeResult.recommendations.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-primary">
                    <Lightbulb className="size-3.5 text-accent" />
                    <h3 className="text-xs font-bold">Рекомендації</h3>
                  </div>

                  <ul className="space-y-2">
                    {activeResult.recommendations.map((rec, index) => (
                      <li
                        key={`rec-${index}`}
                        className="flex items-start gap-2.5 rounded-lg border border-border/70 bg-muted/35 px-3.5 py-2.5 text-xs leading-relaxed text-foreground"
                      >
                        <span className="mt-0.5 inline-flex size-4 shrink-0 items-center justify-center rounded-full bg-accent/15 text-[10px] font-bold text-accent">
                          {index + 1}
                        </span>
                        <span>{rec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Секція історії всіх перевірок (доступна лише для ADMIN) */}
      {isAdmin && (
        <section className="mt-8 rounded-xl border border-border bg-background p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <History className="size-4 text-primary" />
              <h2 className="text-base font-bold text-primary">Історія AI-перевірок</h2>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="admin-verdict-filter" className="text-xs text-muted-foreground">
                Вердикт:
              </label>
              <select
                id="admin-verdict-filter"
                value={verdictFilter}
                onChange={(event) => setVerdictFilter(event.target.value)}
                className="h-8 rounded-full border border-input bg-background px-3.5 text-xs text-foreground focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:outline-none"
              >
                <option value="">Усі вердикти</option>
                {availableVerdicts.map((verdict) => (
                  <option key={verdict} value={verdict}>
                    {getVerdictPresentation(verdict).label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {isHistoryLoading ? (
            <div className="space-y-2.5">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="h-14 animate-pulse rounded-xl border border-border bg-muted/60"
                />
              ))}
            </div>
          ) : isHistoryError ? (
            <div className="rounded-xl border border-destructive/40 bg-muted p-4 text-xs text-destructive">
              Не вдалося завантажити історію AI-перевірок.
            </div>
          ) : analysisHistory.length === 0 ? (
            <div className="rounded-xl border border-border/70 bg-muted/30 px-6 py-8 text-center text-xs text-muted-foreground">
              Записів AI-перевірок за обраним фільтром не знайдено.
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {analysisHistory.map((item, index) => {
                const itemVerdict = getVerdictPresentation(item.verdict);
                const itemScore = getScoreMetrics(item.qualityScore);
                const isSelected = Boolean(item.id && activeResult?.id === item.id);

                return (
                  <li
                    key={item.id ?? `analysis-history-${item.createdAt ?? index}-${index}`}
                    className={cn(
                      'flex flex-col justify-between gap-3 py-3.5 transition-colors sm:flex-row sm:items-center',
                      isSelected && 'rounded-lg bg-muted/50 px-3',
                    )}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-xs font-semibold text-primary">
                          {item.fileName || 'Зображення обкладинки'}
                        </span>

                        <span
                          className={cn(
                            'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-semibold',
                            itemVerdict.className,
                          )}
                        >
                          {itemVerdict.label}
                        </span>

                        {itemScore && (
                          <span className="text-xs font-semibold text-foreground tabular-nums">
                            {itemScore.displayValue} {itemScore.maxLabel}
                          </span>
                        )}

                        {item.fallback && (
                          <span className="rounded-full border border-amber-600/50 bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-800">
                            Fallback
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                        {item.createdAt && (
                          <span className="tabular-nums">
                            {formatManuscriptDateTime(item.createdAt)}
                          </span>
                        )}

                        {item.manuscriptId && (
                          <Link
                            to={`/manuscripts/${item.manuscriptId}`}
                            className="font-medium text-primary hover:text-accent hover:underline"
                          >
                            {manuscriptTitleById.get(item.manuscriptId) ??
                              `Рукопис (${item.manuscriptId.slice(0, 8)}…)`}
                          </Link>
                        )}
                      </div>
                    </div>

                    <Button
                      type="button"
                      variant={isSelected ? 'accent' : 'outline'}
                      size="sm"
                      onClick={() => setActiveResult(item)}
                      className="h-8 shrink-0 rounded-full px-4 text-xs"
                    >
                      {isSelected ? 'Переглядається' : 'Детальніше'}
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
