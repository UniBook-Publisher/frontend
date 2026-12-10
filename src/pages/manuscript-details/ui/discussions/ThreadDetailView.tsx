import { ArrowLeft, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import {
  formatRevisionDate,
  formatRevisionRole,
  useChapterRevisionsQuery,
} from '@/entities/chapter/api/use-revisions.ts';
import {
  type ThreadItem,
  useAcceptSuggestionMutation,
  useAddThreadMessageMutation,
  useDeleteThreadMutation,
  useRejectSuggestionMutation,
  useResolveThreadMutation,
} from '@/entities/chapter/api/use-threads.ts';
import { cn } from '@/shared/lib/utils.ts';
import { Button } from '@/shared/ui/button.tsx';

type ThreadDetailViewProps = {
  thread: ThreadItem;
  chapterLabel: string;
  isAuthor: boolean;
  canParticipate: boolean;
  onBack: () => void;
};

function getErrorMessage(error: unknown, fallback: string): string {
  if (error && typeof error === 'object') {
    if ('detail' in error && typeof error.detail === 'string' && error.detail) {
      return error.detail;
    }
    if ('message' in error && typeof error.message === 'string' && error.message) {
      return error.message;
    }
  }
  return fallback;
}

export function ThreadDetailView({
  thread,
  chapterLabel,
  isAuthor,
  canParticipate,
  onBack,
}: ThreadDetailViewProps) {
  const [replyText, setReplyText] = useState('');
  const [isConfirmDeleteOpen, setIsConfirmDeleteOpen] = useState(false);

  const chapterId = thread.chapter_id ?? '';
  const threadId = thread.id ?? '';

  const { data: revisions = [] } = useChapterRevisionsQuery(
    chapterId,
    Boolean(chapterId && thread.target_revision_id),
  );

  const targetRevision = revisions.find((item) => item.revision_id === thread.target_revision_id);

  const addMessageMutation = useAddThreadMessageMutation(chapterId);
  const acceptMutation = useAcceptSuggestionMutation(chapterId);
  const rejectMutation = useRejectSuggestionMutation(chapterId);
  const resolveMutation = useResolveThreadMutation(chapterId);
  const deleteMutation = useDeleteThreadMutation(chapterId);

  const isBusy =
    addMessageMutation.isPending ||
    acceptMutation.isPending ||
    rejectMutation.isPending ||
    resolveMutation.isPending ||
    deleteMutation.isPending;

  const isOpen = thread.status === 'OPEN';
  const isSuggestion = Boolean(thread.is_suggestion);
  const isPendingSuggestion = isSuggestion && thread.suggestion_status === 'PENDING';
  const messages = thread.messages ?? [];

  const handleSendReply = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = replyText.trim();
    if (!trimmed || !threadId) return;

    try {
      await addMessageMutation.mutateAsync({ threadId, content: trimmed });
      setReplyText('');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Не вдалося надіслати відповідь'));
    }
  };

  const handleAcceptSuggestion = async () => {
    if (!threadId) return;
    try {
      await acceptMutation.mutateAsync(threadId);
      toast.success('Правку прийнято, створено нову версію розділу');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Не вдалося прийняти правку'));
    }
  };

  const handleRejectSuggestion = async () => {
    if (!threadId) return;
    try {
      await rejectMutation.mutateAsync(threadId);
      toast.success('Пропозицію правки відхилено');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Не вдалося відхилити правку'));
    }
  };

  const handleResolveThread = async () => {
    if (!threadId) return;
    try {
      await resolveMutation.mutateAsync(threadId);
      toast.success('Обговорення позначено як вирішене');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Не вдалося закрити обговорення'));
    }
  };

  const handleDeleteThread = async () => {
    if (!threadId) return;
    try {
      await deleteMutation.mutateAsync(threadId);
      toast.success('Обговорення видалено');
      onBack();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Не вдалося видалити обговорення'));
    }
  };

  return (
    <div className="space-y-6">
      {/* Кнопка повернення до списку обговорень */}
      <button
        type="button"
        onClick={onBack}
        className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-background px-4 text-xs font-medium text-primary transition-colors hover:border-primary hover:bg-muted"
      >
        <ArrowLeft className="size-3.5" />
        <span>Назад до списку обговорень</span>
      </button>

      {/* Картка з інформацією про тред та цитатою */}
      <section className="space-y-4 rounded-xl border border-border bg-muted p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-6 text-xs">
            <span className="font-semibold text-primary">{chapterLabel}</span>
            {typeof targetRevision?.version_number === 'number' && (
              <span className="font-medium text-primary">
                Версія {targetRevision.version_number}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-accent/60 bg-background px-3 py-0.5 text-[11px] font-medium text-accent">
              {isSuggestion ? 'Пропозиція правки' : 'Коментар'}
            </span>

            {isSuggestion && thread.suggestion_status === 'ACCEPTED' && (
              <span className="rounded-full border border-emerald-600/60 bg-emerald-500/10 px-3 py-0.5 text-[11px] font-medium text-emerald-700">
                Прийнято
              </span>
            )}

            {isSuggestion && thread.suggestion_status === 'REJECTED' && (
              <span className="rounded-full border border-destructive/60 bg-destructive/10 px-3 py-0.5 text-[11px] font-medium text-destructive">
                Відхилено
              </span>
            )}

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

        {/* Блок цитати або пропозиції заміни */}
        <div className="rounded-lg border border-border/80 bg-background/70 p-4 text-xs">
          {isSuggestion ? (
            <div className="space-y-3">
              <div>
                <p className="mb-1.5 text-[11px] text-muted-foreground">
                  Цитований фрагмент тексту
                </p>
                <div className="inline-block max-w-full rounded-md bg-destructive/15 px-3 py-1.5 leading-relaxed text-destructive line-through">
                  «{thread.quoted_text ?? ''}»
                </div>
              </div>

              <hr className="border-border/70" />

              <div>
                <p className="mb-1.5 text-[11px] text-muted-foreground">Запропонована зміна</p>
                <div className="inline-block max-w-full rounded-md bg-emerald-500/15 px-3 py-1.5 leading-relaxed text-emerald-800">
                  «{thread.suggested_text ?? ''}»
                </div>
              </div>
            </div>
          ) : thread.quoted_text ? (
            <div>
              <p className="mb-1.5 text-[11px] text-muted-foreground">Цитований фрагмент тексту</p>
              <div className="inline-block max-w-full rounded-md bg-muted px-3 py-1.5 leading-relaxed text-foreground">
                «{thread.quoted_text}»
              </div>
            </div>
          ) : (
            <p className="text-muted-foreground">
              Загальне обговорення по всьому розділу (без прив&apos;язки до конкретної цитати).
            </p>
          )}
        </div>
      </section>

      {/* Повідомлення треду */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-primary">Обговорення</h2>

        {messages.length === 0 ? (
          <div className="rounded-xl border border-border bg-muted px-5 py-6 text-xs text-muted-foreground">
            Повідомлень у цьому треді поки що немає.
          </div>
        ) : (
          <div className="space-y-3">
            {messages.map((msg, index) => (
              <article
                key={msg.id ?? `msg-${index}`}
                className="rounded-xl border border-border bg-muted px-5 py-3.5"
              >
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-primary">
                    {msg.sender_display_name || 'Користувач'}
                  </span>

                  <div className="flex items-center gap-3">
                    {msg.sender_role && (
                      <span className="font-semibold text-foreground">
                        {formatRevisionRole(msg.sender_role)}
                      </span>
                    )}
                    <time dateTime={msg.sent_at} className="text-muted-foreground tabular-nums">
                      {formatRevisionDate(msg.sent_at)}
                    </time>
                  </div>
                </div>

                <p className="text-xs leading-relaxed whitespace-pre-wrap text-foreground">
                  {msg.content}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Кнопки прийняття / відхилення пропозиції правки для автора */}
      {isAuthor && isPendingSuggestion && isOpen && canParticipate && (
        <section className="space-y-2.5 pt-1">
          <p className="text-[11px] text-muted-foreground">
            Прийняття правки автоматично змінить цитований фрагмент та створить нову версію розділу.
            Відхилення залишить поточну версію без змін.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isBusy}
              onClick={() => void handleRejectSuggestion()}
              className="h-9 rounded-full px-6 text-xs font-medium"
            >
              Відхилити
            </Button>

            <Button
              type="button"
              variant="accent"
              size="sm"
              disabled={isBusy}
              onClick={() => void handleAcceptSuggestion()}
              className="h-9 rounded-full px-6 text-xs font-medium"
            >
              Прийняти правку
            </Button>
          </div>
        </section>
      )}

      {/* Форма відповіді та керування тредом */}
      {canParticipate && (
        <form onSubmit={(event) => void handleSendReply(event)} className="space-y-4">
          <textarea
            rows={3}
            value={replyText}
            onChange={(event) => setReplyText(event.target.value)}
            placeholder="Напишіть відповідь у тред"
            className="w-full resize-y rounded-xl border border-border bg-background p-4 text-xs leading-relaxed text-foreground focus:outline-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => setIsConfirmDeleteOpen(true)}
              className="inline-flex h-9 items-center justify-center rounded-full border border-destructive/60 bg-background px-6 text-xs font-medium text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50"
            >
              Видалити
            </button>

            <div className="ml-auto flex flex-wrap items-center gap-3">
              {isOpen && !isPendingSuggestion && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isBusy}
                  onClick={() => void handleResolveThread()}
                  className="h-9 rounded-full px-5 text-xs font-medium"
                >
                  Позначити як вирішене
                </Button>
              )}

              <Button
                type="submit"
                variant="accent"
                size="sm"
                disabled={isBusy || !replyText.trim()}
                className="h-9 rounded-full px-7 text-xs font-medium"
              >
                {addMessageMutation.isPending ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    <span>Надсилання...</span>
                  </>
                ) : (
                  'Надіслати'
                )}
              </Button>
            </div>
          </div>
        </form>
      )}

      {/* Попап підтвердження видалення треду */}
      {isConfirmDeleteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Закрити вікно"
            disabled={deleteMutation.isPending}
            onClick={() => setIsConfirmDeleteOpen(false)}
            className="fixed inset-0 cursor-default bg-black/45"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-thread-modal-title"
            className="relative z-10 w-full max-w-md rounded-2xl border border-border bg-background p-6 shadow-xl"
          >
            <h3 id="delete-thread-modal-title" className="text-lg font-bold text-primary">
              Видалити обговорення?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Усі повідомлення в цьому треді буде видалено без можливості відновлення.
            </p>

            <div className="mt-5 flex justify-end gap-2.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={deleteMutation.isPending}
                onClick={() => setIsConfirmDeleteOpen(false)}
                className="h-9 rounded-full px-5 text-xs font-medium"
              >
                Скасувати
              </Button>

              <button
                type="button"
                disabled={deleteMutation.isPending}
                onClick={() => void handleDeleteThread()}
                className="inline-flex h-9 items-center justify-center rounded-full bg-destructive px-5 text-xs font-medium text-destructive-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {deleteMutation.isPending ? 'Видалення...' : 'Видалити'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
