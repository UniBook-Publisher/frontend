import { ArrowUpRight, Check, Clock, Loader2, Search, UserCheck, X, XCircle } from 'lucide-react';
import { type SyntheticEvent, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';

import {
  useApproveManuscriptMutation,
  usePostponeManuscriptMutation,
  useRejectManuscriptMutation,
  useWorkersWorkloadQuery,
  type WorkerWorkloadItem,
} from '@/entities/manuscript/api/use-manuscripts';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';

export type ManuscriptVerdictType = 'approve' | 'postpone' | 'reject';

type ManuscriptVerdictModalProps = {
  manuscriptId: string;
  manuscriptTitle?: string;
  initialVerdict: ManuscriptVerdictType;
  initialEditorId?: string;
  allowPostpone: boolean;
  onEditorChange?: (editorId: string) => void;
  onClose: () => void;
};

const PROJECT_STATUS_LABELS: Record<string, string> = {
  SUBMITTED: 'Подано',
  POSTPONED: 'Відкладено',
  IN_PROGRESS: 'На редагуванні',
  TEXT_APPROVED: 'Текст схвалено',
  IN_DESIGN: 'Дизайн обкладинки',
  PUBLISHED: 'Опубліковано',
  REJECTED: 'Відхилено',
};

const MAX_VISIBLE_PROJECTS = 2;

function formatActiveProjectsCount(count = 0): string {
  const mod10 = count % 10;
  const mod100 = count % 100;

  if (mod10 === 1 && mod100 !== 11) {
    return `${count} активний проєкт`;
  }
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${count} активні проєкти`;
  }
  return `${count} активних проєктів`;
}

function getVerdictErrorMessage(error: unknown): string {
  if (error && typeof error === 'object') {
    if ('detail' in error && typeof error.detail === 'string' && error.detail.trim()) {
      return error.detail;
    }
    const status = 'status' in error ? Number(error.status) : undefined;
    if (status === 403) {
      return 'Лише головний редактор може виконувати цю дію.';
    }
    if (status === 422) {
      return 'Цей перехід статусу недоступний для поточного стану рукопису.';
    }
    if (error instanceof Error && error.message) {
      return error.message;
    }
  }

  return 'Не вдалося зберегти рішення. Спробуйте ще раз.';
}

type WorkerOptionCardProps = {
  worker: WorkerWorkloadItem;
  isSelected: boolean;
  onSelect: (userId: string) => void;
};

function WorkerOptionCard({ worker, isSelected, onSelect }: WorkerOptionCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const workerId = worker.user_id ?? '';
  const activeCount = worker.active_projects_count ?? 0;
  const activeProjects = worker.active_projects ?? [];
  const visibleProjects = isExpanded
    ? activeProjects
    : activeProjects.slice(0, MAX_VISIBLE_PROJECTS);
  const hiddenCount = activeProjects.length - visibleProjects.length;

  const handleSelect = () => {
    if (workerId) {
      onSelect(workerId);
    }
  };

  return (
    <div
      role="button"
      tabIndex={workerId ? 0 : -1}
      aria-pressed={isSelected}
      aria-disabled={!workerId}
      onClick={handleSelect}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if ((event.key === 'Enter' || event.key === ' ') && workerId) {
          event.preventDefault();
          handleSelect();
        }
      }}
      className={cn(
        'flex w-full cursor-pointer items-start justify-between gap-3 rounded-xl border p-3.5 text-left transition-colors focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:outline-none',
        !workerId && 'pointer-events-none opacity-60',
        isSelected
          ? 'border-primary bg-primary/5'
          : 'border-border bg-card/50 hover:border-primary/50 hover:bg-muted/60',
      )}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="truncate text-sm font-semibold text-primary">
            {worker.display_name || 'Без імені'}
          </span>

          {workerId && (
            <Link
              to={`/users/${workerId}`}
              onClick={(event) => event.stopPropagation()}
              className="inline-flex items-center gap-0.5 text-xs font-medium text-muted-foreground transition-colors hover:text-accent hover:underline"
            >
              <span>Профіль</span>
              <ArrowUpRight className="size-3" />
            </Link>
          )}
        </div>

        {activeProjects.length > 0 ? (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {visibleProjects.map((project, index) => {
              const statusLabel = project.status
                ? PROJECT_STATUS_LABELS[project.status]
                : undefined;
              const projectTitle = project.title || 'Без назви';

              const chipContent = (
                <>
                  <span className="truncate font-medium">{projectTitle}</span>
                  {statusLabel && (
                    <span className="shrink-0 text-muted-foreground">· {statusLabel}</span>
                  )}
                  {project.manuscript_id && (
                    <ArrowUpRight className="size-3 shrink-0 text-muted-foreground transition-colors group-hover/project:text-accent" />
                  )}
                </>
              );

              if (project.manuscript_id) {
                return (
                  <Link
                    key={project.manuscript_id}
                    to={`/manuscripts/${project.manuscript_id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={
                      statusLabel
                        ? `${projectTitle} (${statusLabel}) — відкрити у новій вкладці`
                        : `${projectTitle} — відкрити у новій вкладці`
                    }
                    onClick={(event) => event.stopPropagation()}
                    className="group/project inline-flex max-w-full items-center gap-1 rounded-md border border-border/80 bg-background px-2 py-0.5 text-[11px] text-foreground transition-colors hover:border-primary/60 hover:bg-muted"
                  >
                    {chipContent}
                  </Link>
                );
              }

              return (
                <span
                  key={`project-${index}`}
                  title={statusLabel ? `${projectTitle} (${statusLabel})` : projectTitle}
                  className="inline-flex max-w-full items-center gap-1 rounded-md border border-border/80 bg-background px-2 py-0.5 text-[11px] text-foreground"
                >
                  {chipContent}
                </span>
              );
            })}

            {hiddenCount > 0 && (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  setIsExpanded(true);
                }}
                className="inline-flex items-center rounded-md border border-border bg-muted px-2 py-0.5 text-[11px] font-medium text-primary transition-colors hover:border-primary"
              >
                + ще {hiddenCount}
              </button>
            )}

            {isExpanded && activeProjects.length > MAX_VISIBLE_PROJECTS && (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  setIsExpanded(false);
                }}
                className="inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] text-muted-foreground hover:text-primary"
              >
                Згорнути
              </button>
            )}
          </div>
        ) : (
          <p className="mt-1 text-xs text-muted-foreground">Вільний для нового рукопису</p>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <span
          className={cn(
            'inline-flex h-6 items-center rounded-full border px-2.5 text-[11px] font-medium',
            activeCount === 0
              ? 'border-emerald-600/40 bg-emerald-500/10 text-emerald-700'
              : 'border-border bg-background text-muted-foreground',
          )}
        >
          {formatActiveProjectsCount(activeCount)}
        </span>

        <span
          className={cn(
            'flex size-5 items-center justify-center rounded-full border transition-colors',
            isSelected
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-border bg-background',
          )}
        >
          {isSelected && <Check className="size-3" />}
        </span>
      </div>
    </div>
  );
}

export function ManuscriptVerdictModal({
  manuscriptId,
  manuscriptTitle,
  initialVerdict,
  initialEditorId,
  allowPostpone,
  onEditorChange,
  onClose,
}: ManuscriptVerdictModalProps) {
  const [verdict, setVerdict] = useState<ManuscriptVerdictType>(initialVerdict);
  const [prevInitialVerdict, setPrevInitialVerdict] = useState(initialVerdict);

  const [selectedEditorId, setSelectedEditorId] = useState(initialEditorId ?? '');
  const [prevInitialEditorId, setPrevInitialEditorId] = useState(initialEditorId);

  const [editorSearch, setEditorSearch] = useState('');
  const [comment, setComment] = useState('');
  const [reason, setReason] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);

  if (prevInitialVerdict !== initialVerdict) {
    setPrevInitialVerdict(initialVerdict);
    setVerdict(initialVerdict);
  }

  if (prevInitialEditorId !== initialEditorId) {
    setPrevInitialEditorId(initialEditorId);
    setSelectedEditorId(initialEditorId ?? '');
  }

  const {
    data: editors = [],
    isLoading: isEditorsLoading,
    isError: isEditorsError,
  } = useWorkersWorkloadQuery('EDITOR', verdict === 'approve');

  const approveMutation = useApproveManuscriptMutation();
  const postponeMutation = usePostponeManuscriptMutation();
  const rejectMutation = useRejectManuscriptMutation();

  const isPending =
    approveMutation.isPending || postponeMutation.isPending || rejectMutation.isPending;

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isPending) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isPending, onClose]);

  const filteredEditors = useMemo(() => {
    const query = editorSearch.trim().toLowerCase();
    const sorted = [...editors].sort(
      (a, b) => (a.active_projects_count ?? 0) - (b.active_projects_count ?? 0),
    );

    if (!query) return sorted;

    return sorted.filter((editor) => (editor.display_name ?? '').toLowerCase().includes(query));
  }, [editors, editorSearch]);

  const handleVerdictSelect = (nextVerdict: ManuscriptVerdictType) => {
    if (isPending) return;
    setVerdict(nextVerdict);
    setSubmitError(null);
  };

  const handleSelectEditor = (editorId: string) => {
    if (isPending) return;
    setSelectedEditorId(editorId);
    onEditorChange?.(editorId);
  };

  const canSubmit =
    !isPending &&
    (verdict === 'approve'
      ? Boolean(selectedEditorId)
      : verdict === 'postpone'
        ? comment.trim().length > 0
        : reason.trim().length > 0);

  const handleSubmit = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSubmit) return;

    setSubmitError(null);

    try {
      if (verdict === 'approve') {
        await approveMutation.mutateAsync({
          id: manuscriptId,
          data: { editor_id: selectedEditorId },
        });
      } else if (verdict === 'postpone') {
        await postponeMutation.mutateAsync({
          id: manuscriptId,
          data: { comment: comment.trim() },
        });
      } else {
        await rejectMutation.mutateAsync({
          id: manuscriptId,
          data: { reason: reason.trim() },
        });
      }

      onClose();
    } catch (err) {
      setSubmitError(getVerdictErrorMessage(err));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Закрити вікно"
        disabled={isPending}
        onClick={onClose}
        className="fixed inset-0 cursor-default bg-black/45 backdrop-blur-[1px]"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="manuscript-verdict-title"
        className="relative z-10 w-full max-w-xl rounded-2xl border border-border bg-background p-6 shadow-xl"
      >
        {/* Шапка модального вікна */}
        <div className="mb-5 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 id="manuscript-verdict-title" className="text-lg font-bold text-primary">
              Рішення щодо рукопису
            </h2>
            {manuscriptTitle && (
              <p className="mt-0.5 truncate text-xs text-muted-foreground">«{manuscriptTitle}»</p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            aria-label="Закрити вікно"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-md border border-border text-muted-foreground transition-colors hover:border-primary hover:text-primary disabled:opacity-50"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Перемикач вердикту */}
        <div
          className={cn(
            'mb-5 grid gap-2 rounded-xl border border-border bg-muted/60 p-1.5',
            allowPostpone ? 'grid-cols-3' : 'grid-cols-2',
          )}
        >
          <button
            type="button"
            onClick={() => handleVerdictSelect('approve')}
            className={cn(
              'flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors',
              verdict === 'approve'
                ? 'bg-background text-primary shadow-xs'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <UserCheck className="size-3.5" />
            <span>Схвалити</span>
          </button>

          {allowPostpone && (
            <button
              type="button"
              onClick={() => handleVerdictSelect('postpone')}
              className={cn(
                'flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors',
                verdict === 'postpone'
                  ? 'bg-background text-primary shadow-xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Clock className="size-3.5" />
              <span>Відкласти</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handleVerdictSelect('reject')}
            className={cn(
              'flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors',
              verdict === 'reject'
                ? 'bg-background text-destructive shadow-xs'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <XCircle className="size-3.5" />
            <span>Відхилити</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {verdict === 'approve' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  id="verdict-editor-group-label"
                  className="text-xs font-semibold text-primary"
                >
                  Оберіть редактора тексту *
                </span>
                <span className="text-[11px] text-muted-foreground">
                  Відсортовано за поточним навантаженням
                </span>
              </div>

              {editors.length > 4 && (
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="text"
                    value={editorSearch}
                    onChange={(event) => setEditorSearch(event.target.value)}
                    placeholder="Пошук редактора за ім'ям..."
                    aria-label="Пошук редактора за ім'ям"
                    className="h-9 w-full rounded-md border border-input bg-transparent pr-3 pl-8 text-xs text-foreground focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:outline-none"
                  />
                </div>
              )}

              {isEditorsLoading ? (
                <div className="space-y-2">
                  {[1, 2, 3].map((item) => (
                    <div
                      key={item}
                      className="h-14 animate-pulse rounded-xl border border-border bg-muted/60"
                    />
                  ))}
                </div>
              ) : isEditorsError ? (
                <div className="rounded-xl border border-destructive/40 bg-muted p-4 text-xs text-destructive">
                  Не вдалося завантажити список редакторів.
                </div>
              ) : filteredEditors.length === 0 ? (
                <div className="rounded-xl border border-border bg-muted/40 p-5 text-center text-xs text-muted-foreground">
                  {editors.length === 0
                    ? 'У системі ще немає зареєстрованих редакторів.'
                    : 'Редакторів за вашим запитом не знайдено.'}
                </div>
              ) : (
                <div
                  role="group"
                  aria-labelledby="verdict-editor-group-label"
                  className="max-h-64 space-y-2 overflow-y-auto pr-1"
                >
                  {filteredEditors.map((editor, index) => (
                    <WorkerOptionCard
                      key={editor.user_id ?? `editor-${index}`}
                      worker={editor}
                      isSelected={Boolean(editor.user_id) && selectedEditorId === editor.user_id}
                      onSelect={handleSelectEditor}
                    />
                  ))}
                </div>
              )}

              <p className="text-xs text-muted-foreground">
                Після схвалення рукопис перейде в статус «На редагуванні», а для автора автоматично
                створиться чернетка контракту.
              </p>
            </div>
          )}

          {verdict === 'postpone' && (
            <div className="space-y-2">
              <label
                htmlFor="manuscript-postpone-comment"
                className="block text-xs font-semibold text-primary"
              >
                Коментар для автора *
              </label>
              <textarea
                id="manuscript-postpone-comment"
                rows={4}
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                placeholder="Поясніть причину відкладення та орієнтовні терміни повернення до розгляду..."
                className="w-full resize-none rounded-xl border border-input bg-transparent p-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:outline-none"
              />
            </div>
          )}

          {verdict === 'reject' && (
            <div className="space-y-2">
              <label
                htmlFor="manuscript-reject-reason"
                className="block text-xs font-semibold text-primary"
              >
                Причина відхилення *
              </label>
              <textarea
                id="manuscript-reject-reason"
                rows={4}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Вкажіть аргументовану причину відхилення рукопису, яку отримає автор..."
                className="w-full resize-none rounded-xl border border-input bg-transparent p-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:outline-none"
              />
            </div>
          )}

          {submitError && (
            <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive">
              {submitError}
            </div>
          )}

          {/* Кнопки дій */}
          <div className="flex items-center justify-end gap-2.5 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={isPending}
              className="h-9 rounded-full px-5 text-xs"
            >
              Скасувати
            </Button>

            <Button
              type="submit"
              variant={verdict === 'reject' ? 'destructive' : 'accent'}
              size="sm"
              disabled={!canSubmit}
              className="h-9 rounded-full px-5 text-xs"
            >
              {isPending && <Loader2 className="size-3.5 animate-spin" />}
              <span>
                {verdict === 'approve'
                  ? 'Схвалити та призначити'
                  : verdict === 'postpone'
                    ? 'Відкласти рукопис'
                    : 'Відхилити рукопис'}
              </span>
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
