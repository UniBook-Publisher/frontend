import {
  AlertCircle,
  ArrowUpRight,
  BookCheck,
  CheckCircle2,
  Clock,
  Loader2,
  Palette,
  Search,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { toast } from 'sonner';

import { useCoverVersionsQuery } from '@/entities/manuscript/api/use-cover-versions.ts';
import {
  type ManuscriptItem,
  useAssignDesignerMutation,
  useWorkersWorkloadQuery,
} from '@/entities/manuscript/api/use-manuscripts.ts';
import { formatManuscriptDateTime } from '@/entities/manuscript/model/manuscript-helpers.ts';
import type { components } from '@/shared/api/schema';
import { Button } from '@/shared/ui/button.tsx';

import { FinalizeTextModal } from './FinalizeTextModal.tsx';
import { ManuscriptVerdictModal, type ManuscriptVerdictType } from './ManuscriptVerdictModal.tsx';
import { PublishManuscriptModal } from './PublishManuscriptModal.tsx';
import { WorkerOptionCard } from './WorkerOptionCard.tsx';

type AssignedMember = components['schemas']['AssignedMemberResponse'];

type ManuscriptOverviewTabProps = {
  manuscript: ManuscriptItem;
  isChiefEditor?: boolean;
  isAssignedEditor?: boolean;
  openThreadsCount?: number;
  chaptersCount?: number;
};

const VALID_VERDICTS: readonly ManuscriptVerdictType[] = ['approve', 'postpone', 'reject'];

function isVerdictType(value: string | null): value is ManuscriptVerdictType {
  return Boolean(value && VALID_VERDICTS.includes(value as ManuscriptVerdictType));
}

function getAssignDesignerErrorMessage(error: unknown): string {
  if (error && typeof error === 'object') {
    if ('detail' in error && typeof error.detail === 'string' && error.detail.trim()) {
      return error.detail;
    }
    const status = 'status' in error ? Number(error.status) : undefined;
    if (status === 403) {
      return 'Лише головний редактор може призначати дизайнера обкладинки.';
    }
    if (status === 422) {
      return 'Призначення дизайнера недоступне для поточного статусу рукопису.';
    }
    if (error instanceof Error && error.message) {
      return error.message;
    }
  }

  return 'Не вдалося призначити дизайнера обкладинки.';
}

type AssignedMemberFieldProps = {
  label: string;
  member?: AssignedMember;
};

function AssignedMemberField({ label, member }: AssignedMemberFieldProps) {
  const displayName = member?.display_name;
  const userId = member?.user_id;

  return (
    <div>
      <p className="mb-1.5 text-sm text-muted-foreground">{label}</p>
      {displayName ? (
        userId ? (
          <Link
            to={`/users/${userId}`}
            className="inline-block text-base font-bold text-primary transition-colors hover:text-accent hover:underline"
          >
            {displayName}
          </Link>
        ) : (
          <p className="text-base font-bold text-primary">{displayName}</p>
        )
      ) : (
        <p className="text-base font-semibold text-muted-foreground/70">Не призначено</p>
      )}
    </div>
  );
}

export function ManuscriptOverviewTab({
  manuscript,
  isChiefEditor = false,
  isAssignedEditor = false,
  openThreadsCount = 0,
  chaptersCount = 0,
}: ManuscriptOverviewTabProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [isFinalizeModalOpen, setIsFinalizeModalOpen] = useState(false);
  const [isPublishModalOpen, setIsPublishModalOpen] = useState(false);
  const [selectedDesignerId, setSelectedDesignerId] = useState('');
  const [designerSearch, setDesignerSearch] = useState('');

  const submittedDateTime = formatManuscriptDateTime(manuscript.submitted_at);
  const canOpenDraft = Boolean(manuscript.manuscript_id && manuscript.draft_file_url);

  const isSubmitted = manuscript.status === 'SUBMITTED';
  const isPostponed = manuscript.status === 'POSTPONED';
  const isInProgress = manuscript.status === 'IN_PROGRESS';
  const isTextApproved = manuscript.status === 'TEXT_APPROVED';
  const isInDesign = manuscript.status === 'IN_DESIGN';

  const showChiefEditorActions =
    isChiefEditor && Boolean(manuscript.manuscript_id) && (isSubmitted || isPostponed);

  const showEditorFinalizeSection =
    isAssignedEditor && Boolean(manuscript.manuscript_id) && isInProgress;

  const showAssignDesignerSection =
    isChiefEditor && Boolean(manuscript.manuscript_id) && isTextApproved;

  const showChiefEditorPublishSection =
    isChiefEditor && Boolean(manuscript.manuscript_id) && isInDesign;

  const {
    data: designers = [],
    isLoading: isDesignersLoading,
    isError: isDesignersError,
  } = useWorkersWorkloadQuery('DESIGNER', showAssignDesignerSection);

  const { data: coverVersions = [], isLoading: isCoverVersionsLoading } = useCoverVersionsQuery(
    manuscript.manuscript_id ?? '',
    showChiefEditorPublishSection,
  );

  const approvedCoverVersion = useMemo(
    () => coverVersions.find((item) => Boolean(item.is_approved)),
    [coverVersions],
  );

  const assignDesignerMutation = useAssignDesignerMutation(manuscript.manuscript_id ?? '');

  const filteredDesigners = useMemo(() => {
    const query = designerSearch.trim().toLowerCase();
    const sorted = [...designers].sort(
      (a, b) => (a.active_projects_count ?? 0) - (b.active_projects_count ?? 0),
    );

    if (!query) return sorted;

    return sorted.filter((designer) => (designer.display_name ?? '').toLowerCase().includes(query));
  }, [designers, designerSearch]);

  const rawVerdict = searchParams.get('verdict');
  const parsedVerdict = isVerdictType(rawVerdict) ? rawVerdict : null;
  const activeVerdictModal: ManuscriptVerdictType | null =
    showChiefEditorActions && parsedVerdict
      ? parsedVerdict === 'postpone' && !isSubmitted
        ? 'approve'
        : parsedVerdict
      : null;

  const selectedEditorId = searchParams.get('editorId') ?? '';

  const openVerdictModal = (verdict: ManuscriptVerdictType) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('verdict', verdict);
        return next;
      },
      { replace: true },
    );
  };

  const closeVerdictModal = () => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete('verdict');
        next.delete('editorId');
        return next;
      },
      { replace: true },
    );
  };

  const handleEditorChange = (editorId: string) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (editorId) {
          next.set('editorId', editorId);
        } else {
          next.delete('editorId');
        }
        return next;
      },
      { replace: true },
    );
  };

  const handleSelectDesigner = (designerId: string) => {
    if (assignDesignerMutation.isPending) return;
    setSelectedDesignerId(designerId);
  };

  const handleAssignDesigner = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedDesignerId || assignDesignerMutation.isPending) return;

    try {
      await assignDesignerMutation.mutateAsync(selectedDesignerId);
      toast.success('Дизайнера обкладинки призначено.');
      setSelectedDesignerId('');
      setDesignerSearch('');
    } catch (error) {
      toast.error(getAssignDesignerErrorMessage(error));
    }
  };

  const hasBlockingOpenThreads = openThreadsCount > 0;
  const hasNoChapters = chaptersCount === 0;
  const canFinalizeNow = !hasBlockingOpenThreads && !hasNoChapters;
  const canPublishNow = !isCoverVersionsLoading && Boolean(approvedCoverVersion);

  return (
    <>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        {/* Ліва колонка: інформація про рукопис + дії за роллю */}
        <div className="space-y-6">
          <section className="rounded-xl border border-border bg-background p-6">
            <h2 className="mb-3 text-base font-bold text-primary">Про рукопис</h2>

            <p className="mb-5 text-sm leading-relaxed whitespace-pre-line text-foreground">
              {manuscript.annotation || 'Анотація відсутня.'}
            </p>

            {manuscript.genres && manuscript.genres.length > 0 && (
              <div className="mb-5 flex flex-wrap gap-2">
                {manuscript.genres.map((genre, index) => (
                  <span
                    key={genre.genre_id ?? `genre-${index}`}
                    className="inline-flex h-7 items-center rounded-full border border-border bg-background px-3.5 text-xs font-medium text-foreground"
                  >
                    {genre.genreName}
                  </span>
                ))}
              </div>
            )}

            <div className="space-y-2.5 text-sm text-foreground">
              <p>
                Автор: <span>{manuscript.author_display_name || 'Невідомий автор'}</span>
              </p>

              {submittedDateTime && <p>Подано: {submittedDateTime}</p>}

              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
                <span>Початковий файл:</span>
                {canOpenDraft ? (
                  <Link
                    to={`/manuscripts/${manuscript.manuscript_id}/draft`}
                    className="inline-flex items-center gap-1 font-semibold text-primary transition-colors hover:text-accent hover:underline"
                  >
                    <span>Відкрити</span>
                    <ArrowUpRight className="size-3.5" />
                  </Link>
                ) : (
                  <span className="text-muted-foreground">Файл відсутній</span>
                )}
              </div>
            </div>
          </section>

          {showChiefEditorActions && (
            <section className="rounded-xl border border-border bg-background p-6">
              <div className="mb-4">
                <h2 className="text-base font-bold text-primary">Розгляд рукопису</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {isSubmitted
                    ? 'Оберіть подальшу дію для поданого рукопису або призначте редактора тексту.'
                    : 'Рукопис перебуває у відкладених. Ви можете схвалити його та призначити редактора або відхилити.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Button
                  type="button"
                  variant="accent"
                  size="sm"
                  onClick={() => openVerdictModal('approve')}
                  className="h-9 rounded-full px-5 text-xs"
                >
                  <UserCheck className="size-3.5" />
                  <span>Схвалити</span>
                </Button>

                {isSubmitted && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => openVerdictModal('postpone')}
                    className="h-9 rounded-full px-5 text-xs"
                  >
                    <Clock className="size-3.5" />
                    <span>Відкласти</span>
                  </Button>
                )}

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => openVerdictModal('reject')}
                  className="h-9 rounded-full border-destructive/50 px-5 text-xs text-destructive hover:border-destructive hover:bg-destructive/10 hover:text-destructive"
                >
                  <XCircle className="size-3.5" />
                  <span>Відхилити</span>
                </Button>
              </div>
            </section>
          )}

          {showEditorFinalizeSection && (
            <section className="rounded-xl border border-border bg-background p-6">
              <div className="mb-4">
                <h2 className="text-base font-bold text-primary">Завершення редактури</h2>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Коли всі розділи вичитані та всі обговорення закриті, затвердьте фінальний текст
                  рукопису для передачі на етап дизайну обкладинки.
                </p>
              </div>

              {hasBlockingOpenThreads && (
                <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-border bg-muted px-3.5 py-2.5 text-xs text-foreground">
                  <AlertCircle className="mt-0.5 size-4 shrink-0 text-accent" />
                  <div>
                    <p>
                      Неможливо завершити редактуру, поки є відкриті обговорення ({openThreadsCount}
                      ).
                    </p>
                    <Link
                      to={`/manuscripts/${manuscript.manuscript_id}?tab=discussions`}
                      className="mt-1 inline-block font-semibold text-accent hover:underline"
                    >
                      Перейти до обговорень
                    </Link>
                  </div>
                </div>
              )}

              {!hasBlockingOpenThreads && hasNoChapters && (
                <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-border bg-muted px-3.5 py-2.5 text-xs text-foreground">
                  <AlertCircle className="mt-0.5 size-4 shrink-0 text-accent" />
                  <p>У рукописі ще немає жодного розділу для затвердження.</p>
                </div>
              )}

              <Button
                type="button"
                variant="accent"
                size="sm"
                disabled={!canFinalizeNow}
                onClick={() => setIsFinalizeModalOpen(true)}
                className="h-9 rounded-full px-5 text-xs font-semibold"
              >
                <CheckCircle2 className="size-3.5" />
                <span>Завершити редактуру</span>
              </Button>
            </section>
          )}

          {showAssignDesignerSection && (
            <section className="rounded-xl border border-border bg-background p-6">
              <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-primary">
                    Призначення дизайнера обкладинки
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    Текст рукопису затверджено. Оберіть дизайнера, щоб перевести рукопис у роботу
                    над обкладинкою.
                  </p>
                </div>
                <span className="text-[11px] text-muted-foreground">
                  Відсортовано за поточним навантаженням
                </span>
              </div>

              <form onSubmit={(event) => void handleAssignDesigner(event)} className="space-y-4">
                {designers.length > 4 && (
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
                    <input
                      type="text"
                      value={designerSearch}
                      onChange={(event) => setDesignerSearch(event.target.value)}
                      placeholder="Пошук дизайнера за ім'ям..."
                      aria-label="Пошук дизайнера за ім'ям"
                      className="h-9 w-full rounded-md border border-input bg-transparent pr-3 pl-8 text-xs text-foreground focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:outline-none"
                    />
                  </div>
                )}

                {isDesignersLoading ? (
                  <div className="space-y-2">
                    {[1, 2, 3].map((item) => (
                      <div
                        key={item}
                        className="h-14 animate-pulse rounded-xl border border-border bg-muted/60"
                      />
                    ))}
                  </div>
                ) : isDesignersError ? (
                  <div className="rounded-xl border border-destructive/40 bg-muted p-4 text-xs text-destructive">
                    Не вдалося завантажити список дизайнерів.
                  </div>
                ) : filteredDesigners.length === 0 ? (
                  <div className="rounded-xl border border-border bg-muted/40 p-5 text-center text-xs text-muted-foreground">
                    {designers.length === 0
                      ? 'У системі ще немає зареєстрованих дизайнерів.'
                      : 'Дизайнерів за вашим запитом не знайдено.'}
                  </div>
                ) : (
                  <div
                    role="group"
                    aria-label="Оберіть дизайнера обкладинки"
                    className="max-h-72 space-y-2 overflow-y-auto pr-1"
                  >
                    {filteredDesigners.map((designer, index) => (
                      <WorkerOptionCard
                        key={designer.user_id ?? `designer-${index}`}
                        worker={designer}
                        isSelected={
                          Boolean(designer.user_id) && selectedDesignerId === designer.user_id
                        }
                        onSelect={handleSelectDesigner}
                      />
                    ))}
                  </div>
                )}

                <div className="flex justify-end">
                  <Button
                    type="submit"
                    variant="accent"
                    size="sm"
                    disabled={!selectedDesignerId || assignDesignerMutation.isPending}
                    className="h-9 rounded-full px-5 text-xs font-semibold"
                  >
                    {assignDesignerMutation.isPending ? (
                      <>
                        <Loader2 className="size-3.5 animate-spin" />
                        <span>Призначення...</span>
                      </>
                    ) : (
                      <>
                        <Palette className="size-3.5" />
                        <span>Призначити дизайнера</span>
                      </>
                    )}
                  </Button>
                </div>
              </form>
            </section>
          )}

          {showChiefEditorPublishSection && (
            <section className="rounded-xl border border-border bg-background p-6">
              <div className="mb-4">
                <h2 className="text-base font-bold text-primary">Завершення роботи над книгою</h2>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Після затвердження обкладинки автором ви можете опублікувати книгу та активувати
                  контракт.
                </p>
              </div>

              {isCoverVersionsLoading ? (
                <div className="mb-4 h-12 animate-pulse rounded-lg border border-border bg-muted/60" />
              ) : !approvedCoverVersion ? (
                <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-border bg-muted px-3.5 py-2.5 text-xs text-foreground">
                  <AlertCircle className="mt-0.5 size-4 shrink-0 text-accent" />
                  <div>
                    <p>
                      Завершити книгу можна лише після того, як автор затвердить один із варіантів
                      обкладинки.
                    </p>
                    <Link
                      to={`/manuscripts/${manuscript.manuscript_id}?tab=cover`}
                      className="mt-1 inline-block font-semibold text-accent hover:underline"
                    >
                      Перейти до обкладинки
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-emerald-600/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-800">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-700" />
                  <p>
                    Автором затверджено обкладинку (Версія {approvedCoverVersion.version_number}).
                    Книга готова до публікації.
                  </p>
                </div>
              )}

              <Button
                type="button"
                variant="accent"
                size="sm"
                disabled={!canPublishNow}
                onClick={() => setIsPublishModalOpen(true)}
                className="h-9 rounded-full px-5 text-xs font-semibold"
              >
                <BookCheck className="size-3.5" />
                <span>Опублікувати книгу</span>
              </Button>
            </section>
          )}
        </div>

        {/* Права картка: призначена команда */}
        <aside className="rounded-xl border border-border bg-background p-6">
          <AssignedMemberField
            label="Призначений редактор тексту"
            member={manuscript.assignedEditor}
          />

          <hr className="my-5 border-border" />

          <AssignedMemberField
            label="Призначений дизайнер обкладинки"
            member={manuscript.assignedDesigner}
          />
        </aside>
      </div>

      {activeVerdictModal && manuscript.manuscript_id && (
        <ManuscriptVerdictModal
          manuscriptId={manuscript.manuscript_id}
          manuscriptTitle={manuscript.title}
          initialVerdict={activeVerdictModal}
          initialEditorId={selectedEditorId}
          allowPostpone={isSubmitted}
          onEditorChange={handleEditorChange}
          onClose={closeVerdictModal}
        />
      )}

      {showEditorFinalizeSection && isFinalizeModalOpen && manuscript.manuscript_id && (
        <FinalizeTextModal
          manuscriptId={manuscript.manuscript_id}
          manuscriptTitle={manuscript.title}
          onClose={() => setIsFinalizeModalOpen(false)}
        />
      )}

      {showChiefEditorPublishSection && isPublishModalOpen && manuscript.manuscript_id && (
        <PublishManuscriptModal
          manuscriptId={manuscript.manuscript_id}
          manuscriptTitle={manuscript.title}
          approvedCoverVersion={approvedCoverVersion?.version_number}
          onClose={() => setIsPublishModalOpen(false)}
        />
      )}
    </>
  );
}
