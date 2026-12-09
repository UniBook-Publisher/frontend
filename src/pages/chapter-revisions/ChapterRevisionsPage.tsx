import { ArrowLeft, Check } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';

import { useChaptersQuery } from '@/entities/chapter/api/use-chapters';
import {
  formatRevisionDate,
  formatRevisionRole,
  useChapterRevisionsQuery,
} from '@/entities/chapter/api/use-revisions';
import { useManuscriptQuery } from '@/entities/manuscript/api/use-manuscripts';
import { useCurrentUserQuery } from '@/entities/user/api/use-current-user';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';

import { UploadRevisionModal } from './ui/UploadRevisionModal';

export function ChapterRevisionsPage() {
  const { manuscriptId = '', chapterId = '' } = useParams<{
    manuscriptId: string;
    chapterId: string;
  }>();
  const navigate = useNavigate();

  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isCompareMode, setIsCompareMode] = useState(false);
  const [selectedRevisionIds, setSelectedRevisionIds] = useState<string[]>([]);

  const { data: currentUser } = useCurrentUserQuery();
  const { data: manuscript, isLoading: isManuscriptLoading } = useManuscriptQuery(
    manuscriptId,
    Boolean(manuscriptId),
  );
  const { data: chapters = [], isLoading: isChaptersLoading } = useChaptersQuery(
    manuscriptId,
    Boolean(manuscriptId),
  );
  const {
    data: revisions = [],
    isLoading: isRevisionsLoading,
    isError,
  } = useChapterRevisionsQuery(chapterId, Boolean(chapterId));

  const currentChapter = useMemo(
    () => chapters.find((item) => item.chapter_id === chapterId),
    [chapters, chapterId],
  );

  const sortedRevisions = useMemo(
    () =>
      [...revisions].sort(
        (a, b) =>
          (a.version_number ?? Number.MAX_SAFE_INTEGER) -
          (b.version_number ?? Number.MAX_SAFE_INTEGER),
      ),
    [revisions],
  );

  const latestVersion = useMemo(
    () =>
      sortedRevisions.reduce(
        (max, item) =>
          typeof item.version_number === 'number' && item.version_number > max
            ? item.version_number
            : max,
        0,
      ),
    [sortedRevisions],
  );

  const role = currentUser?.role;
  const isInProgress = manuscript?.status === 'IN_PROGRESS';
  const canUploadRevision =
    isInProgress && Boolean(chapterId) && (role === 'AUTHOR' || role === 'EDITOR');

  const isLoading = isManuscriptLoading || isChaptersLoading || isRevisionsLoading;

  const chapterTitle = currentChapter?.chapter_title || 'Розділ';
  const chapterIndex = currentChapter?.chapter_index;
  const chapterHeadingLabel =
    typeof chapterIndex === 'number' ? `Розділ ${chapterIndex}. ${chapterTitle}` : chapterTitle;

  const handleToggleRevision = (revisionId: string) => {
    setSelectedRevisionIds((prev) => {
      if (prev.includes(revisionId)) {
        return prev.filter((id) => id !== revisionId);
      }
      if (prev.length >= 2) {
        return prev;
      }
      return [...prev, revisionId];
    });
  };

  const handleCancelCompare = () => {
    setIsCompareMode(false);
    setSelectedRevisionIds([]);
  };

  const handleCompareSubmit = () => {
    const [firstId, secondId] = selectedRevisionIds;
    if (!firstId || !secondId) return;

    const first = sortedRevisions.find((item) => item.revision_id === firstId);
    const second = sortedRevisions.find((item) => item.revision_id === secondId);

    const firstVersion = first?.version_number ?? 0;
    const secondVersion = second?.version_number ?? 0;

    // Старіша версія завжди йде зліва (from), новіша — справа (to)
    const [fromId, toId] =
      firstVersion <= secondVersion ? [firstId, secondId] : [secondId, firstId];

    const params = new URLSearchParams({
      from: fromId,
      to: toId,
    });

    void navigate(`/manuscripts/${manuscriptId}/chapters/${chapterId}/diff?${params.toString()}`);
  };

  const gridColumnsClass = isCompareMode
    ? 'lg:grid-cols-[72px_72px_minmax(0,1.4fr)_minmax(0,1.1fr)_160px_112px]'
    : 'lg:grid-cols-[72px_minmax(0,1.4fr)_minmax(0,1.1fr)_160px_112px]';

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-8">
      {/* Хлібні крихти повернення до вкладки розділів */}
      <Link
        to={`/manuscripts/${manuscriptId}?tab=chapters`}
        className="mb-5 inline-flex items-center gap-1.5 text-xs font-medium text-primary transition-colors hover:text-accent"
      >
        <ArrowLeft className="size-3.5" />
        <span>{chapterTitle} / Розділи</span>
      </Link>

      {/* Верхній блок: заголовок, підзаголовок і кнопка завантаження */}
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div className="space-y-1.5">
          <h1 className="text-3xl font-bold tracking-tight text-primary">Історія версій</h1>

          <p className="text-xs font-medium text-primary">
            {manuscript?.title ? `${manuscript.title} / ` : ''}
            {chapterHeadingLabel}
          </p>
        </div>

        {canUploadRevision && !isCompareMode && (
          <Button
            type="button"
            variant="accent"
            size="sm"
            onClick={() => setIsUploadOpen(true)}
            className="h-9 self-start rounded-full px-5 text-xs font-medium sm:self-auto"
          >
            Завантажити нову версію
          </Button>
        )}
      </div>

      {/* Панель порівняння версій */}
      {!isLoading && !isError && sortedRevisions.length >= 2 && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          {isCompareMode ? (
            <>
              <p className="text-xs text-muted-foreground">
                Для порівняння потрібно вибрати 2 версії
                {selectedRevisionIds.length > 0 && (
                  <span className="ml-1.5 font-semibold text-primary">
                    (обрано {selectedRevisionIds.length} з 2)
                  </span>
                )}
              </p>

              <div className="ml-auto flex items-center gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCancelCompare}
                  className="h-9 rounded-full px-5 text-xs font-medium"
                >
                  Повернутися назад
                </Button>

                <Button
                  type="button"
                  variant="accent"
                  size="sm"
                  disabled={selectedRevisionIds.length !== 2}
                  onClick={handleCompareSubmit}
                  className="h-9 rounded-full px-6 text-xs font-medium"
                >
                  Порівняти
                </Button>
              </div>
            </>
          ) : (
            <div className="ml-auto">
              <Button
                type="button"
                variant="accent"
                size="sm"
                onClick={() => setIsCompareMode(true)}
                className="h-9 rounded-full px-5 text-xs font-medium"
              >
                Порівняння версій
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Заголовки колонок на десктопі */}
      {!isLoading && !isError && sortedRevisions.length > 0 && (
        <div
          className={cn(
            'mb-2.5 hidden px-5 text-xs font-semibold text-primary lg:grid',
            gridColumnsClass,
          )}
        >
          {isCompareMode && <span className="text-center">Вибір</span>}
          <span className="text-center">Версія</span>
          <span>Завантажено користувачем</span>
          <span>Роль</span>
          <span>Дата та час</span>
          <span className="text-center">Текст</span>
        </div>
      )}

      {/* Список ревізій */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="flex h-14 animate-pulse items-center justify-between rounded-xl border border-border bg-muted/60 px-5"
            >
              <div className="h-4 w-10 rounded bg-card" />
              <div className="h-4 w-40 rounded bg-card" />
              <div className="hidden h-4 w-24 rounded bg-card sm:block" />
              <div className="hidden h-4 w-32 rounded bg-card md:block" />
              <div className="h-4 w-24 rounded bg-card" />
            </div>
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-destructive/40 bg-muted p-6 text-sm text-destructive">
          Не вдалося завантажити історію версій розділу. Спробуйте оновити сторінку.
        </div>
      ) : sortedRevisions.length === 0 ? (
        <div className="rounded-xl border border-border/70 bg-background px-6 py-12 text-center">
          <p className="text-sm font-medium text-primary">Версій цього розділу ще немає</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {canUploadRevision
              ? 'Натисніть «Завантажити нову версію», щоб додати перший варіант тексту розділу.'
              : 'Для цього розділу ще не завантажено жодної ревізії.'}
          </p>
        </div>
      ) : (
        <>
          <div className="space-y-3">
            {sortedRevisions.map((revision, index) => {
              const versionNumber = revision.version_number ?? index + 1;
              const revisionId = revision.revision_id ?? '';
              const isSelected = Boolean(revisionId && selectedRevisionIds.includes(revisionId));
              const isSelectionDisabled =
                !revisionId || (!isSelected && selectedRevisionIds.length >= 2);

              const rowClassName = cn(
                'flex flex-col gap-2.5 rounded-xl border px-5 py-3.5 text-sm transition-colors lg:grid lg:items-center lg:gap-0',
                gridColumnsClass,
                isCompareMode && !isSelectionDisabled && 'cursor-pointer',
                isSelected
                  ? 'border-primary bg-card'
                  : 'border-border bg-muted hover:border-primary/40',
              );

              const rowContent = (
                <>
                  {/* Вибір (чекбокс у режимі порівняння) */}
                  {isCompareMode && (
                    <div className="flex items-center justify-between lg:justify-center">
                      <span className="text-xs font-medium text-muted-foreground lg:hidden">
                        Вибір
                      </span>
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={isSelected}
                        disabled={isSelectionDisabled}
                        aria-label={`Обрати версію ${versionNumber}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          if (revisionId) {
                            handleToggleRevision(revisionId);
                          }
                        }}
                        className={cn(
                          'inline-flex size-4.5 items-center justify-center border transition-colors',
                          isSelected
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-primary/60 bg-background hover:border-primary',
                          isSelectionDisabled && 'cursor-not-allowed opacity-40',
                        )}
                      >
                        {isSelected && <Check className="size-3 stroke-[2.5]" />}
                      </button>
                    </div>
                  )}

                  {/* Версія */}
                  <div className="flex items-center justify-between lg:justify-center">
                    <span className="text-xs font-medium text-muted-foreground lg:hidden">
                      Версія
                    </span>
                    <span className="font-medium text-foreground tabular-nums">
                      {versionNumber}
                    </span>
                  </div>

                  {/* Завантажено користувачем */}
                  <div className="flex items-center justify-between gap-2 lg:block lg:pr-4">
                    <span className="text-xs font-medium text-muted-foreground lg:hidden">
                      Користувач
                    </span>
                    <span className="truncate font-medium text-foreground">
                      {revision.uploaded_by_display_name || 'Невідомий користувач'}
                    </span>
                  </div>

                  {/* Роль */}
                  <div className="flex items-center justify-between gap-2 lg:block lg:pr-4">
                    <span className="text-xs font-medium text-muted-foreground lg:hidden">
                      Роль
                    </span>
                    <span className="text-foreground">
                      {formatRevisionRole(revision.uploaded_by_role)}
                    </span>
                  </div>

                  {/* Дата та час */}
                  <div className="flex items-center justify-between gap-2 lg:block">
                    <span className="text-xs font-medium text-muted-foreground lg:hidden">
                      Дата та час
                    </span>
                    <time dateTime={revision.uploaded_at} className="text-foreground tabular-nums">
                      {formatRevisionDate(revision.uploaded_at)}
                    </time>
                  </div>

                  {/* Текст -> Переглянути */}
                  <div className="flex items-center justify-between border-t border-border/60 pt-2 lg:justify-center lg:border-0 lg:pt-0">
                    <span className="text-xs font-medium text-muted-foreground lg:hidden">
                      Текст
                    </span>
                    <Link
                      to={`/manuscripts/${manuscriptId}/chapters/${chapterId}${
                        revisionId ? `?revisionId=${revisionId}` : ''
                      }`}
                      onClick={(event) => event.stopPropagation()}
                      className="text-sm font-bold text-primary transition-colors hover:text-accent hover:underline"
                    >
                      Переглянути
                    </Link>
                  </div>
                </>
              );

              if (isCompareMode) {
                return (
                  <div
                    key={revisionId || `revision-${index}`}
                    role="button"
                    tabIndex={isSelectionDisabled ? -1 : 0}
                    aria-pressed={isSelected}
                    aria-disabled={isSelectionDisabled}
                    onClick={() => {
                      if (!isSelectionDisabled) {
                        handleToggleRevision(revisionId);
                      }
                    }}
                    onKeyDown={(event) => {
                      if (event.target !== event.currentTarget) return;
                      if ((event.key === 'Enter' || event.key === ' ') && !isSelectionDisabled) {
                        event.preventDefault();
                        handleToggleRevision(revisionId);
                      }
                    }}
                    className={rowClassName}
                  >
                    {rowContent}
                  </div>
                );
              }

              return (
                <article key={revisionId || `revision-${index}`} className={rowClassName}>
                  {rowContent}
                </article>
              );
            })}
          </div>

          <p className="mt-5 text-xs text-muted-foreground">
            Номер надається автоматично після завантаження. Остання завантажена версія —{' '}
            {latestVersion}.
          </p>
        </>
      )}

      {/* Модальне вікно завантаження нової версії */}
      {canUploadRevision && isUploadOpen && (
        <UploadRevisionModal
          chapterId={chapterId}
          chapterTitle={currentChapter?.chapter_title}
          chapterIndex={currentChapter?.chapter_index}
          manuscriptTitle={manuscript?.title}
          onClose={() => setIsUploadOpen(false)}
        />
      )}
    </div>
  );
}
