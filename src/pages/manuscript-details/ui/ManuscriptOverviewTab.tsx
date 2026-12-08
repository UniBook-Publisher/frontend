import { ArrowUpRight, Clock, UserCheck, XCircle } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';

import type { ManuscriptItem } from '@/entities/manuscript/api/use-manuscripts';
import { formatManuscriptDateTime } from '@/entities/manuscript/model/manuscript-helpers';
import type { components } from '@/shared/api/schema';
import { Button } from '@/shared/ui/button';

import { ManuscriptVerdictModal, type ManuscriptVerdictType } from './ManuscriptVerdictModal';

type AssignedMember = components['schemas']['AssignedMemberResponse'];

type ManuscriptOverviewTabProps = {
  manuscript: ManuscriptItem;
  isChiefEditor?: boolean;
};

const VALID_VERDICTS: readonly ManuscriptVerdictType[] = ['approve', 'postpone', 'reject'];

function isVerdictType(value: string | null): value is ManuscriptVerdictType {
  return Boolean(value && VALID_VERDICTS.includes(value as ManuscriptVerdictType));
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
}: ManuscriptOverviewTabProps) {
  const [searchParams, setSearchParams] = useSearchParams();

  const submittedDateTime = formatManuscriptDateTime(manuscript.submitted_at);
  const canOpenDraft = Boolean(manuscript.manuscript_id && manuscript.draft_file_url);

  const isSubmitted = manuscript.status === 'SUBMITTED';
  const isPostponed = manuscript.status === 'POSTPONED';
  const showChiefEditorActions =
    isChiefEditor && Boolean(manuscript.manuscript_id) && (isSubmitted || isPostponed);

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

  return (
    <>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        {/* Ліва колонка: інформація про рукопис + дії головного редактора */}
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
    </>
  );
}
