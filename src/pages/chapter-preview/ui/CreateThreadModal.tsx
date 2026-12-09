import { Check, Loader2, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';

import { type ChapterItem } from '@/entities/chapter/api/use-chapters';
import { useChapterRevisionsQuery } from '@/entities/chapter/api/use-revisions';
import { useOpenThreadMutation } from '@/entities/chapter/api/use-threads';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';

export type TextQuoteSelection = {
  quotedText: string;
  positionFrom: number;
  positionTo: number;
};

type CreateThreadModalProps = {
  manuscriptTitle?: string;
  chapterId?: string;
  chapterTitle?: string;
  chapterIndex?: number;
  revisionId?: string;
  versionNumber?: number;
  /** Передається, коли відкривається зі вкладки «Обговорення» для вибору розділу */
  chapters?: ChapterItem[];
  initialQuote?: TextQuoteSelection | null;
  isAuthor?: boolean;
  onClose: () => void;
  onCreated?: (threadId?: string) => void;
};

function getApiErrorMessage(error: unknown, fallback: string): string {
  if (error && typeof error === 'object') {
    if ('detail' in error && typeof error.detail === 'string' && error.detail) return error.detail;

    if ('message' in error && typeof error.message === 'string' && error.message)
      return error.message;
  }
  return fallback;
}

export function CreateThreadModal({
  manuscriptTitle,
  chapterId: fixedChapterId,
  chapterTitle: fixedChapterTitle,
  chapterIndex: fixedChapterIndex,
  revisionId: fixedRevisionId,
  versionNumber: fixedVersionNumber,
  chapters = [],
  initialQuote = null,
  isAuthor = false,
  onClose,
  onCreated,
}: CreateThreadModalProps) {
  const sortedChapters = useMemo(
    () =>
      [...chapters].sort(
        (a, b) =>
          (a.chapter_index ?? Number.MAX_SAFE_INTEGER) -
          (b.chapter_index ?? Number.MAX_SAFE_INTEGER),
      ),
    [chapters],
  );

  const [selectedChapterId, setSelectedChapterId] = useState<string>(
    fixedChapterId ?? sortedChapters[0]?.chapter_id ?? '',
  );
  const [isQuoteAttached, setIsQuoteAttached] = useState<boolean>(Boolean(initialQuote));
  const [isSuggestion, setIsSuggestion] = useState<boolean>(false);
  const [suggestedText, setSuggestedText] = useState<string>(initialQuote?.quotedText ?? '');
  const [message, setMessage] = useState<string>('');

  const activeChapterId = fixedChapterId ?? selectedChapterId;

  const { data: chapterRevisions = [], isLoading: isRevisionsLoading } = useChapterRevisionsQuery(
    activeChapterId,
    Boolean(activeChapterId && !fixedRevisionId),
  );

  const latestResolvedRevision = useMemo(() => {
    if (fixedRevisionId) {
      return {
        revision_id: fixedRevisionId,
        version_number: fixedVersionNumber,
      };
    }

    if (chapterRevisions.length === 0) return undefined;

    return [...chapterRevisions].sort(
      (a, b) =>
        (a.version_number ?? Number.MAX_SAFE_INTEGER) -
        (b.version_number ?? Number.MAX_SAFE_INTEGER),
    )[chapterRevisions.length - 1];
  }, [fixedRevisionId, fixedVersionNumber, chapterRevisions]);

  const activeChapter = useMemo(
    () => sortedChapters.find((item) => item.chapter_id === activeChapterId),
    [sortedChapters, activeChapterId],
  );

  const displayChapterTitle = fixedChapterTitle ?? activeChapter?.chapter_title ?? 'Розділ';
  const displayChapterIndex = fixedChapterIndex ?? activeChapter?.chapter_index;
  const displayChapterLabel =
    typeof displayChapterIndex === 'number'
      ? `${displayChapterIndex}. ${displayChapterTitle}`
      : displayChapterTitle;

  const displayVersionNumber = latestResolvedRevision?.version_number;
  const activeRevisionId = latestResolvedRevision?.revision_id;

  const openThreadMutation = useOpenThreadMutation(activeChapterId);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !openThreadMutation.isPending) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, openThreadMutation.isPending]);

  const hasInitialQuote = Boolean(initialQuote);
  const showAttachedQuote = Boolean(initialQuote && isQuoteAttached && activeRevisionId);
  const showSuggestionMode = showAttachedQuote && isSuggestion;

  const handleToggleQuote = () => {
    if (isQuoteAttached) {
      setIsQuoteAttached(false);
      setIsSuggestion(false);
    } else if (initialQuote) {
      setIsQuoteAttached(true);
      if (!suggestedText) {
        setSuggestedText(initialQuote.quotedText);
      }
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    const trimmedMessage = message.trim();
    if (!activeChapterId) {
      toast.error('Оберіть розділ для обговорення.');
      return;
    }

    if (!trimmedMessage) {
      toast.error('Введіть текст повідомлення.');
      return;
    }

    if (showSuggestionMode && !suggestedText.trim()) {
      toast.error('Введіть запропонований варіант тексту.');
      return;
    }

    try {
      const created = await openThreadMutation.mutateAsync({
        initialMessage: trimmedMessage,
        ...(showAttachedQuote && initialQuote && activeRevisionId
          ? {
              targetRevisionId: activeRevisionId,
              quotedText: initialQuote.quotedText,
              positionFrom: initialQuote.positionFrom,
              positionTo: initialQuote.positionTo,
              ...(showSuggestionMode ? { suggestedText: suggestedText.trim() } : {}),
            }
          : {}),
      });

      toast.success(showSuggestionMode ? 'Пропозицію правки створено' : 'Обговорення створено');
      onCreated?.(created.id);
      onClose();
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Не вдалося створити обговорення'));
    }
  };

  const messagePlaceholder = isAuthor
    ? 'Напишіть запитання, зауваження або пояснення для редактора'
    : 'Напишіть запитання, зауваження або пояснення для автора';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Закрити"
        disabled={openThreadMutation.isPending}
        onClick={onClose}
        className="fixed inset-0 cursor-default bg-black/45"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-thread-modal-title"
        className="relative z-10 max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-border bg-background p-6 shadow-xl sm:p-8"
      >
        {/* Заголовок, бейдж типу треду та кнопка закриття */}
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2
              id="create-thread-modal-title"
              className="text-xl font-bold tracking-tight text-primary"
            >
              Нове обговорення
            </h2>

            <span className="rounded-full border border-accent/60 bg-background px-3 py-0.5 text-[11px] font-medium text-accent">
              {showSuggestionMode ? 'Пропозиція правки' : 'Коментар'}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={openThreadMutation.isPending}
            aria-label="Закрити"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-foreground transition-colors hover:bg-muted disabled:opacity-50"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Метадані рукопису, розділу та версії */}
        <div className="mb-5 space-y-1 text-xs">
          {manuscriptTitle && (
            <p className="text-foreground">
              Рукопис: <span className="font-semibold text-primary">{manuscriptTitle}</span>
            </p>
          )}

          {!fixedChapterId && sortedChapters.length > 0 ? (
            <div className="pt-1">
              <label
                htmlFor="thread-chapter-select"
                className="mb-1 block text-xs font-medium text-foreground"
              >
                Розділ
              </label>
              <select
                id="thread-chapter-select"
                value={selectedChapterId}
                onChange={(event) => setSelectedChapterId(event.target.value)}
                className="h-9 w-full rounded-lg border border-border bg-background px-3 text-xs font-medium text-primary focus:outline-none"
              >
                {sortedChapters.map((item, index) => (
                  <option key={item.chapter_id ?? index} value={item.chapter_id ?? ''}>
                    {typeof item.chapter_index === 'number'
                      ? `${item.chapter_index}. ${item.chapter_title || 'Без назви'}`
                      : item.chapter_title || 'Без назви'}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <p className="text-foreground">
              Розділ: <span className="font-semibold text-primary">{displayChapterLabel}</span>
            </p>
          )}

          <p className="text-foreground">
            Версія:{' '}
            <span className="font-semibold text-primary">
              {isRevisionsLoading
                ? '...'
                : typeof displayVersionNumber === 'number'
                  ? displayVersionNumber
                  : '—'}
            </span>
          </p>
        </div>

        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
          {/* Блок цитати або загального обговорення */}
          <div>
            {hasInitialQuote && (
              <div className="mb-1.5 flex justify-end">
                <button
                  type="button"
                  onClick={handleToggleQuote}
                  className="text-xs font-semibold text-accent transition-opacity hover:underline"
                >
                  {isQuoteAttached ? 'Прибрати цитату' : 'Повернути цитату'}
                </button>
              </div>
            )}

            {showAttachedQuote && initialQuote ? (
              <div>
                <div className="max-h-48 overflow-y-auto rounded-lg bg-muted px-3.5 py-2.5 text-xs leading-relaxed wrap-break-word whitespace-pre-wrap text-foreground">
                  {initialQuote.quotedText}
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground">Виділений фрагмент тексту</p>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-border bg-background px-4 py-3 text-xs leading-relaxed text-muted-foreground">
                Загальне обговорення по всьому розділу (без прив&apos;язки до конкретної цитати).
              </div>
            )}
          </div>

          {/* Чекбокс пропозиції правки (лише коли є прив'язана цитата) */}
          {showAttachedQuote && (
            <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-foreground select-none">
              <button
                type="button"
                role="checkbox"
                aria-checked={isSuggestion}
                onClick={() => setIsSuggestion((prev) => !prev)}
                className={cn(
                  'inline-flex size-4 items-center justify-center rounded-lg border transition-colors',
                  isSuggestion
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-primary/60 bg-background hover:border-primary',
                )}
              >
                {isSuggestion && <Check className="size-3 stroke-[2.5]" />}
              </button>
              <span>Запропонувати варіант заміни тексту</span>
            </label>
          )}

          {/* Поле запропонованого варіанту тексту */}
          {showSuggestionMode && (
            <div className="rounded-xl border border-border bg-background p-4">
              <label
                htmlFor="suggested-replacement-text"
                className="mb-2 block text-xs font-medium text-foreground"
              >
                Запропонований варіант тексту
              </label>
              <textarea
                id="suggested-replacement-text"
                rows={4}
                value={suggestedText}
                onChange={(event) => setSuggestedText(event.target.value)}
                placeholder="Введіть новий варіант фрагмента"
                className="w-full resize-y rounded-lg bg-muted px-3.5 py-2.5 text-xs leading-relaxed text-foreground focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </div>
          )}

          {/* Поле першого повідомлення */}
          <div>
            <label
              htmlFor="thread-initial-message"
              className="mb-1.5 block text-xs font-medium text-foreground"
            >
              Повідомлення
            </label>
            <textarea
              id="thread-initial-message"
              rows={3}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder={messagePlaceholder}
              className="w-full resize-y rounded-lg border border-border bg-background px-3.5 py-2.5 text-xs leading-relaxed text-foreground focus:outline-none"
            />
          </div>

          <Button
            type="submit"
            variant="accent"
            disabled={openThreadMutation.isPending || !activeChapterId}
            className="mt-2 h-10 w-full rounded-full text-xs font-semibold"
          >
            {openThreadMutation.isPending ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                <span>Створення...</span>
              </>
            ) : (
              'Створити обговорення'
            )}
          </Button>
        </form>
      </div>
    </div>
  );
}
