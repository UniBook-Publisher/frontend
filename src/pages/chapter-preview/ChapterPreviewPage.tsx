import { ArrowLeft, BookOpen, Download, FileText, History, Loader2, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';

import { useChaptersQuery } from '@/entities/chapter/api/use-chapters';
import {
  formatRevisionDate,
  formatRevisionRole,
  useChapterRevisionsQuery,
} from '@/entities/chapter/api/use-revisions';
import {
  useChapterThreadsQuery,
  useRevisionContentQuery,
} from '@/entities/chapter/api/use-threads';
import { useManuscriptQuery } from '@/entities/manuscript/api/use-manuscripts';
import { useCurrentUserQuery } from '@/entities/user/api/use-current-user';
import { downloadStorageFile, extractFileNameFromPath } from '@/shared/api/storage';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { DocumentPreviewCard } from '@/shared/ui/DocumentPreviewCard';

import { CreateThreadModal, type TextQuoteSelection } from './ui/CreateThreadModal';
import { InteractiveChapterText } from './ui/InteractiveChapterText';

function getFileExtension(pathOrUrl?: string | null): string {
  const fileName = extractFileNameFromPath(pathOrUrl, '');
  const dotIndex = fileName.lastIndexOf('.');
  return dotIndex !== -1 ? fileName.slice(dotIndex + 1).toLowerCase() : '';
}

function buildDownloadFileName(title?: string, extension?: string): string {
  const safeTitle = (title || 'document').trim().replace(/[\\/:*?"<>|]+/g, '_');
  return extension ? `${safeTitle}.${extension}` : safeTitle;
}

export function ChapterPreviewPage() {
  const { manuscriptId = '', chapterId = '' } = useParams<{
    manuscriptId: string;
    chapterId: string;
  }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const requestedRevisionId = searchParams.get('revisionId');

  const [viewModeOverride, setViewModeOverride] = useState<'discussion' | 'formatted' | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isCreateThreadOpen, setIsCreateThreadOpen] = useState(false);
  const [pendingQuote, setPendingQuote] = useState<TextQuoteSelection | null>(null);

  const { data: currentUser } = useCurrentUserQuery();
  const {
    data: manuscript,
    isLoading: isManuscriptLoading,
    isError: isManuscriptError,
  } = useManuscriptQuery(manuscriptId, Boolean(manuscriptId));

  const { data: chapters = [], isLoading: isChaptersLoading } = useChaptersQuery(
    manuscriptId,
    Boolean(manuscriptId),
  );

  const {
    data: revisions = [],
    isLoading: isRevisionsLoading,
    isError: isRevisionsError,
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

  const latestRevision = sortedRevisions[sortedRevisions.length - 1];

  const selectedRevision = useMemo(() => {
    if (sortedRevisions.length === 0) return undefined;

    if (requestedRevisionId) {
      const matched = sortedRevisions.find((item) => item.revision_id === requestedRevisionId);
      if (matched) return matched;
    }

    return latestRevision;
  }, [sortedRevisions, requestedRevisionId, latestRevision]);

  const isLatestRevision = Boolean(
    selectedRevision &&
    latestRevision &&
    selectedRevision.revision_id === latestRevision.revision_id,
  );

  const role = currentUser?.role;
  const isInProgress = manuscript?.status === 'IN_PROGRESS';
  const canDiscussChapter =
    isInProgress &&
    isLatestRevision &&
    Boolean(selectedRevision?.revision_id) &&
    (role === 'AUTHOR' || role === 'EDITOR');

  const activeViewMode: 'discussion' | 'formatted' = canDiscussChapter
    ? (viewModeOverride ?? 'discussion')
    : 'formatted';

  const versionNumber = selectedRevision?.version_number;
  const fileUrl = selectedRevision?.file_url;
  const extension = useMemo(() => getFileExtension(fileUrl), [fileUrl]);

  const {
    data: plainContent = '',
    isLoading: isPlainContentLoading,
    isError: isPlainContentError,
  } = useRevisionContentQuery(
    chapterId,
    versionNumber,
    Boolean(activeViewMode === 'discussion' && chapterId && typeof versionNumber === 'number'),
  );

  const { data: chapterThreads = [] } = useChapterThreadsQuery(
    chapterId,
    'OPEN',
    Boolean(activeViewMode === 'discussion' && chapterId),
  );

  const isLoading = isManuscriptLoading || isChaptersLoading || isRevisionsLoading;

  const manuscriptTitle = manuscript?.title || 'Без назви';
  const chapterTitle = currentChapter?.chapter_title || 'Розділ';
  const chapterIndex = currentChapter?.chapter_index;
  const chapterHeading =
    typeof chapterIndex === 'number' ? `Розділ ${chapterIndex}. ${chapterTitle}` : chapterTitle;

  const backHref = manuscriptId ? `/manuscripts/${manuscriptId}?tab=chapters` : '/manuscripts';
  const revisionsHref = `/manuscripts/${manuscriptId}/chapters/${chapterId}/revisions`;

  const downloadBaseName = [
    manuscript?.title,
    typeof chapterIndex === 'number' ? `Rozdil-${chapterIndex}` : chapterTitle,
    typeof versionNumber === 'number' ? `v${versionNumber}` : null,
  ]
    .filter(Boolean)
    .join('_');

  const handleDownloadDiscussionFile = async () => {
    if (!fileUrl || isDownloading) return;

    setIsDownloading(true);
    try {
      const downloadName = buildDownloadFileName(downloadBaseName, extension);
      await downloadStorageFile(fileUrl, downloadName);
    } finally {
      setIsDownloading(false);
    }
  };

  const handleOpenGeneralThread = () => {
    setPendingQuote(null);
    setIsCreateThreadOpen(true);
  };

  const handleSelectQuote = (quote: TextQuoteSelection) => {
    setPendingQuote(quote);
    setIsCreateThreadOpen(true);
  };

  const handleSwitchToLatestRevision = () => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete('revisionId');
        return next;
      },
      { replace: true },
    );
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-8">
        <div className="mb-3 h-4 w-44 animate-pulse rounded bg-muted" />
        <div className="mb-7 h-9 w-80 animate-pulse rounded bg-muted" />
        <div className="h-96 animate-pulse rounded-xl border border-border bg-card" />
      </div>
    );
  }

  if (isManuscriptError || !manuscript) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-8">
        <Link
          to="/manuscripts"
          className="mb-5 inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
        >
          <ArrowLeft className="size-3.5" />
          <span>До списку рукописів</span>
        </Link>

        <div className="rounded-xl border border-destructive/40 bg-muted p-6 text-sm text-destructive">
          Не вдалося завантажити рукопис. Спробуйте оновити сторінку.
        </div>
      </div>
    );
  }

  const headerTitle =
    typeof versionNumber === 'number' ? `Версія ${versionNumber}` : 'Текст розділу';

  const headerSubtitleParts = [
    selectedRevision?.uploaded_by_display_name
      ? `${selectedRevision.uploaded_by_display_name} (${formatRevisionRole(selectedRevision.uploaded_by_role)})`
      : null,
    selectedRevision?.uploaded_at ? formatRevisionDate(selectedRevision.uploaded_at) : null,
  ].filter(Boolean);

  const headerSubtitle = headerSubtitleParts.join(' · ') || undefined;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-8">
      {/* Посилання повернення до вкладки розділів */}
      <Link
        to={backHref}
        className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
      >
        <ArrowLeft className="size-3.5" />
        <span>{manuscriptTitle} / Розділи</span>
      </Link>

      {/* Заголовок сторінки та кнопки дій */}
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-3xl font-bold tracking-tight text-primary">{chapterHeading}</h1>

          {canDiscussChapter && (
            <p className="text-xs text-muted-foreground">
              {activeViewMode === 'discussion'
                ? 'Виділіть фрагмент у тексті або натисніть «+ Нове обговорення» для загального зауваження до розділу.'
                : 'Форматований перегляд файлу. Для виділення цитат поверніться до режиму «Текст для обговорення».'}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isInProgress && chapterId && (
            <Link
              to={revisionsHref}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-background px-4 text-xs font-medium text-primary transition-colors hover:border-primary hover:bg-muted"
            >
              <History className="size-3.5" />
              <span>Історія версій</span>
            </Link>
          )}

          {canDiscussChapter && (
            <Button
              type="button"
              variant="accent"
              size="sm"
              onClick={handleOpenGeneralThread}
              className="h-9 rounded-full px-5 text-xs font-medium"
            >
              <Plus className="size-3.5" />
              <span>Нове обговорення</span>
            </Button>
          )}
        </div>
      </div>

      {/* Плашка при перегляді застарілої версії в статусі IN_PROGRESS */}
      {isInProgress && selectedRevision && !isLatestRevision && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted px-5 py-3 text-xs">
          <span className="text-foreground">
            Ви переглядаєте архівну версію розділу. Створення обговорень доступне лише для останньої
            версії.
          </span>
          <button
            type="button"
            onClick={handleSwitchToLatestRevision}
            className="font-semibold text-accent hover:underline"
          >
            Перейти до останньої версії
          </button>
        </div>
      )}

      {/* Вміст розділу */}
      {isRevisionsError ? (
        <div className="rounded-xl border border-destructive/40 bg-muted p-6 text-sm text-destructive">
          Не вдалося завантажити версії розділу. Спробуйте оновити сторінку.
        </div>
      ) : !selectedRevision ? (
        <div className="rounded-xl border border-border bg-card px-6 py-14 text-center sm:px-14">
          <p className="text-sm font-medium text-primary">
            Текст для цього розділу ще не завантажено
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {isInProgress
              ? 'Відкрийте історію версій, щоб завантажити перший файл розділу.'
              : 'Для цього розділу відсутні завантажені версії.'}
          </p>

          {isInProgress && chapterId && (
            <div className="mt-5">
              <Link
                to={revisionsHref}
                className="inline-flex h-9 items-center justify-center rounded-full bg-accent px-5 text-xs font-medium text-accent-foreground transition-opacity hover:opacity-90"
              >
                Перейти до історії версій
              </Link>
            </div>
          )}
        </div>
      ) : (
        <div>
          {/* Фіксований перемикач режимів над карткою */}
          {canDiscussChapter && (
            <div className="mb-3 flex justify-end">
              <div className="inline-flex rounded-lg border border-border bg-background p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setViewModeOverride('discussion')}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-md px-3 py-1 font-medium transition-colors',
                    activeViewMode === 'discussion'
                      ? 'bg-muted text-primary'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <FileText className="size-3" />
                  <span>Текст для обговорення</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewModeOverride('formatted')}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-md px-3 py-1 font-medium transition-colors',
                    activeViewMode === 'formatted'
                      ? 'bg-muted text-primary'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <BookOpen className="size-3" />
                  <span>Форматований вигляд</span>
                </button>
              </div>
            </div>
          )}

          {activeViewMode === 'discussion' ? (
            <section className="overflow-hidden rounded-xl border border-border bg-card">
              {/* Верхня смуга картки — ідентична за структурою та висотою до DocumentPreviewCard */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-6 py-4 sm:px-14">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-bold tracking-wide text-foreground">{headerTitle}</span>
                  {extension && (
                    <span className="rounded border border-border bg-background px-1.5 py-0.5 text-[10px] font-semibold uppercase text-muted-foreground">
                      {extension}
                    </span>
                  )}
                  {headerSubtitle && (
                    <span className="text-muted-foreground">· {headerSubtitle}</span>
                  )}
                </div>

                {fileUrl && (
                  <button
                    type="button"
                    onClick={() => void handleDownloadDiscussionFile()}
                    disabled={isDownloading}
                    className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-primary transition-colors hover:border-primary hover:bg-muted disabled:opacity-60"
                  >
                    {isDownloading ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Download className="size-3.5" />
                    )}
                    <span>Завантажити</span>
                  </button>
                )}
              </div>

              {/* Тіло документа */}
              {isPlainContentLoading ? (
                <div className="flex items-center justify-center gap-2.5 px-6 py-20 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin text-primary" />
                  <span>Завантаження тексту розділу...</span>
                </div>
              ) : isPlainContentError ? (
                <div className="px-6 py-12 text-center text-sm text-destructive sm:px-14">
                  Не вдалося завантажити текст цієї версії розділу.
                </div>
              ) : (
                <div className="px-6 py-8 sm:px-16 sm:py-12">
                  <InteractiveChapterText
                    content={plainContent}
                    manuscriptId={manuscriptId}
                    revisionId={selectedRevision.revision_id}
                    threads={chapterThreads}
                    canSelectQuotes={canDiscussChapter}
                    onSelectQuote={handleSelectQuote}
                  />
                </div>
              )}
            </section>
          ) : (
            <DocumentPreviewCard
              fileUrl={fileUrl}
              headerTitle={headerTitle}
              headerSubtitle={headerSubtitle}
              downloadBaseName={downloadBaseName}
              emptyMessage="Файл цієї версії розділу відсутній."
              loadingMessage="Завантаження тексту розділу..."
            />
          )}
        </div>
      )}

      {/* Модальне вікно створення обговорення */}
      {canDiscussChapter && isCreateThreadOpen && (
        <CreateThreadModal
          manuscriptTitle={manuscript.title}
          chapterId={chapterId}
          chapterTitle={currentChapter?.chapter_title}
          chapterIndex={currentChapter?.chapter_index}
          revisionId={selectedRevision?.revision_id}
          versionNumber={selectedRevision?.version_number}
          initialQuote={pendingQuote}
          isAuthor={role === 'AUTHOR'}
          onClose={() => {
            setIsCreateThreadOpen(false);
            setPendingQuote(null);
          }}
          onCreated={(createdThreadId) => {
            if (createdThreadId) {
              void navigate(
                `/manuscripts/${manuscriptId}?tab=discussions&threadId=${createdThreadId}`,
              );
            }
          }}
        />
      )}
    </div>
  );
}
