import { ArrowRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';

import { type ChapterItem, useChaptersQuery } from '@/entities/chapter/api/use-chapters.ts';
import {
  formatRevisionDate,
  useChapterRevisionsQuery,
} from '@/entities/chapter/api/use-revisions.ts';
import {
  type ThreadItem,
  type ThreadStatusFilter,
  useManuscriptThreadsQuery,
} from '@/entities/chapter/api/use-threads.ts';
import type { ManuscriptItem } from '@/entities/manuscript/api/use-manuscripts.ts';
import { CreateThreadModal } from '@/pages/chapter-preview/ui/CreateThreadModal.tsx';
import { cn } from '@/shared/lib/utils.ts';
import { Button } from '@/shared/ui/button.tsx';

import { ThreadDetailView } from './ThreadDetailView.tsx';

type ManuscriptThreadsTabProps = {
  manuscript: ManuscriptItem;
  userRole?: string;
};

function RevisionVersionBadge({
  chapterId,
  revisionId,
}: {
  chapterId?: string;
  revisionId?: string;
}) {
  const { data: revisions = [] } = useChapterRevisionsQuery(
    chapterId,
    Boolean(chapterId && revisionId),
  );

  const revision = revisions.find((item) => item.revision_id === revisionId);
  if (typeof revision?.version_number !== 'number') return null;

  return <span className="font-medium text-primary">Версія {revision.version_number}</span>;
}

function formatChapterLabel(chapter?: ChapterItem): string {
  if (!chapter) return 'Розділ';
  const title = chapter.chapter_title || 'Без назви';
  return typeof chapter.chapter_index === 'number'
    ? `Розділ ${chapter.chapter_index}. ${title}`
    : title;
}

export function ManuscriptThreadsTab({ manuscript, userRole }: ManuscriptThreadsTabProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [statusFilter, setStatusFilter] = useState<ThreadStatusFilter>('ALL');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  const selectedThreadId = searchParams.get('threadId');
  const manuscriptId = manuscript.manuscript_id ?? '';
  const isInProgress = manuscript.status === 'IN_PROGRESS';
  const isAuthor = userRole === 'AUTHOR';
  const canParticipate = isInProgress && (userRole === 'AUTHOR' || userRole === 'EDITOR');

  const {
    data: chapters = [],
    isLoading: isChaptersLoading,
    isError: isChaptersError,
  } = useChaptersQuery(manuscriptId, Boolean(manuscriptId));

  const chapterIds = useMemo(
    () => chapters.map((item) => item.chapter_id).filter((id): id is string => Boolean(id)),
    [chapters],
  );

  const chaptersById = useMemo(() => {
    const map = new Map<string, ChapterItem>();
    for (const chapter of chapters) {
      if (chapter.chapter_id) {
        map.set(chapter.chapter_id, chapter);
      }
    }
    return map;
  }, [chapters]);

  const {
    threads,
    isLoading: isThreadsLoading,
    isError: isThreadsError,
  } = useManuscriptThreadsQuery(chapterIds);

  const filteredThreads = useMemo(() => {
    if (statusFilter === 'ALL') return threads;
    return threads.filter((thread) => thread.status === statusFilter);
  }, [threads, statusFilter]);

  const selectedThread = useMemo(
    () => (selectedThreadId ? threads.find((item) => item.id === selectedThreadId) : undefined),
    [threads, selectedThreadId],
  );

  const handleOpenThread = (threadId?: string) => {
    if (!threadId) return;
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('tab', 'discussions');
        next.set('threadId', threadId);
        return next;
      },
      { replace: false },
    );
  };

  const handleCloseThread = () => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('tab', 'discussions');
        next.delete('threadId');
        return next;
      },
      { replace: true },
    );
  };

  const isLoading = isChaptersLoading || isThreadsLoading;
  const isError = isChaptersError || isThreadsError;

  if (selectedThreadId && !isLoading && selectedThread) {
    const chapter = selectedThread.chapter_id
      ? chaptersById.get(selectedThread.chapter_id)
      : undefined;

    return (
      <ThreadDetailView
        thread={selectedThread}
        chapterLabel={formatChapterLabel(chapter)}
        isAuthor={isAuthor}
        canParticipate={canParticipate}
        onBack={handleCloseThread}
      />
    );
  }

  const filterButtons: { key: ThreadStatusFilter; label: string }[] = [
    { key: 'ALL', label: 'Усі' },
    { key: 'OPEN', label: 'Відкриті' },
    { key: 'RESOLVED', label: 'Вирішені' },
  ];

  return (
    <div>
      {/* Верхня панель фільтрів та кнопка створення */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {filterButtons.map((item) => {
            const isActive = statusFilter === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setStatusFilter(item.key)}
                className={cn(
                  'h-8 rounded-full px-4 text-xs font-medium transition-colors',
                  isActive
                    ? 'bg-accent text-accent-foreground'
                    : 'border border-border bg-background text-foreground hover:border-primary',
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {canParticipate && chapters.length > 0 && (
          <Button
            type="button"
            variant="accent"
            size="sm"
            onClick={() => setIsCreateModalOpen(true)}
            className="h-9 rounded-full px-5 text-xs font-medium"
          >
            Створити обговорення
          </Button>
        )}
      </div>

      {/* Список тредів */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-32 animate-pulse rounded-xl border border-border bg-muted/60"
            />
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-destructive/40 bg-muted p-6 text-sm text-destructive">
          Не вдалося завантажити обговорення рукопису. Спробуйте оновити сторінку.
        </div>
      ) : filteredThreads.length === 0 ? (
        <div className="rounded-xl border border-border/70 bg-background px-6 py-12 text-center">
          <p className="text-sm font-medium text-primary">
            {statusFilter === 'ALL'
              ? 'Обговорень поки що немає'
              : statusFilter === 'OPEN'
                ? 'Відкритих обговорень немає'
                : 'Вирішених обговорень немає'}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {canParticipate && chapters.length > 0
              ? 'Виділіть фрагмент тексту в розділі або натисніть «Створити обговорення».'
              : 'Усі зауваження та пропозиції правок за розділами відображатимуться тут.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredThreads.map((thread: ThreadItem, index) => {
            const chapter = thread.chapter_id ? chaptersById.get(thread.chapter_id) : undefined;
            const firstMessage = thread.messages?.[0];
            const isOpen = thread.status === 'OPEN';
            const isSuggestion = Boolean(thread.is_suggestion);

            return (
              <div
                key={thread.id ?? `thread-${index}`}
                role="button"
                tabIndex={thread.id ? 0 : -1}
                onClick={() => handleOpenThread(thread.id)}
                onKeyDown={(event) => {
                  if (event.target !== event.currentTarget) return;
                  if ((event.key === 'Enter' || event.key === ' ') && thread.id) {
                    event.preventDefault();
                    handleOpenThread(thread.id);
                  }
                }}
                className="group cursor-pointer space-y-3 rounded-xl border border-border bg-muted p-5 text-left transition-colors hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:outline-none"
              >
                {/* Заголовок картки треду */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-6 text-xs">
                    <span className="font-semibold text-primary">
                      {formatChapterLabel(chapter)}
                    </span>

                    <RevisionVersionBadge
                      chapterId={thread.chapter_id}
                      revisionId={thread.target_revision_id}
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-accent/60 bg-background px-3 py-0.5 text-[11px] font-medium text-accent">
                      {isSuggestion ? 'Пропозиція правки' : 'Коментар'}
                    </span>

                    <span
                      className={cn(
                        'rounded-full border bg-background px-3 py-0.5 text-[11px] font-medium',
                        isOpen
                          ? 'border-emerald-600 text-emerald-700'
                          : 'border-border text-muted-foreground',
                      )}
                    >
                      {isOpen ? 'Відкрите' : 'Вирішене'}
                    </span>
                  </div>
                </div>

                {/* Прев'ю цитати / пропозиції / тексту обговорення */}
                <div className="rounded-lg border border-border/80 bg-background/70 px-4 py-2.5 text-xs">
                  {isSuggestion && thread.quoted_text ? (
                    <div className="space-y-2">
                      <p className="line-clamp-2 text-muted-foreground line-through">
                        «{thread.quoted_text}»
                      </p>
                      <hr className="border-border/70" />
                      <p className="line-clamp-2 text-foreground">
                        → «{thread.suggested_text ?? ''}»
                      </p>
                    </div>
                  ) : thread.quoted_text ? (
                    <p className="line-clamp-2 text-foreground">«{thread.quoted_text}»</p>
                  ) : (
                    <p className="line-clamp-2 text-foreground">
                      {firstMessage?.content || 'Загальне обговорення по розділу'}
                    </p>
                  )}
                </div>

                {/* Підвал картки треду */}
                <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex flex-wrap items-center gap-6 text-foreground">
                    <span>{firstMessage?.sender_display_name || 'Користувач'}</span>
                    <time
                      dateTime={thread.created_at}
                      className="text-muted-foreground tabular-nums"
                    >
                      {formatRevisionDate(thread.created_at)}
                    </time>
                  </div>

                  <span className="inline-flex items-center gap-1 font-semibold text-primary transition-colors group-hover:text-accent">
                    <span>Відкрити тред</span>
                    <ArrowRight className="size-3.5" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Модальне вікно створення загального обговорення по розділу */}
      {canParticipate && isCreateModalOpen && (
        <CreateThreadModal
          manuscriptTitle={manuscript.title}
          chapters={chapters}
          initialQuote={null}
          isAuthor={isAuthor}
          onClose={() => setIsCreateModalOpen(false)}
          onCreated={(createdThreadId) => handleOpenThread(createdThreadId)}
        />
      )}
    </div>
  );
}
