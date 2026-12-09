import { ArrowLeft, Loader2 } from 'lucide-react';
import { useMemo } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';

import { useChaptersQuery } from '@/entities/chapter/api/use-chapters';
import {
  type DiffLineItem,
  formatRevisionDate,
  formatRevisionRole,
  type RevisionItem,
  useChapterDiffQuery,
  useChapterRevisionsQuery,
} from '@/entities/chapter/api/use-revisions';
import { useManuscriptQuery } from '@/entities/manuscript/api/use-manuscripts';
import { cn } from '@/shared/lib/utils';

type SideBySideRow = {
  key: string;
  leftLineNumber: number | null;
  leftContent: string;
  leftStatus: 'EQUAL' | 'DELETED' | 'EMPTY';
  rightLineNumber: number | null;
  rightContent: string;
  rightStatus: 'EQUAL' | 'INSERTED' | 'EMPTY';
};

function buildSideBySideRows(lines: DiffLineItem[]): SideBySideRow[] {
  const rows: SideBySideRow[] = [];
  let index = 0;

  while (index < lines.length) {
    const current = lines[index];
    if (!current) break;

    const status = current.status ?? 'EQUAL';

    if (status === 'EQUAL') {
      rows.push({
        key: `equal-${index}-${current.oldLineIndex ?? ''}-${current.newLineIndex ?? ''}`,
        leftLineNumber: current.oldLineIndex ?? null,
        leftContent: current.content ?? '',
        leftStatus: 'EQUAL',
        rightLineNumber: current.newLineIndex ?? null,
        rightContent: current.content ?? '',
        rightStatus: 'EQUAL',
      });
      index += 1;
      continue;
    }

    const deletedBlock: DiffLineItem[] = [];
    const insertedBlock: DiffLineItem[] = [];

    while (index < lines.length) {
      const line = lines[index];
      if (!line || (line.status ?? 'EQUAL') === 'EQUAL') break;

      if (line.status === 'DELETED') {
        deletedBlock.push(line);
      } else if (line.status === 'INSERTED') {
        insertedBlock.push(line);
      }
      index += 1;
    }

    const pairCount = Math.max(deletedBlock.length, insertedBlock.length);
    for (let offset = 0; offset < pairCount; offset += 1) {
      const deletedItem = deletedBlock[offset];
      const insertedItem = insertedBlock[offset];

      rows.push({
        key: `change-${index}-${offset}`,
        leftLineNumber: deletedItem?.oldLineIndex ?? null,
        leftContent: deletedItem?.content ?? '',
        leftStatus: deletedItem ? 'DELETED' : 'EMPTY',
        rightLineNumber: insertedItem?.newLineIndex ?? null,
        rightContent: insertedItem?.content ?? '',
        rightStatus: insertedItem ? 'INSERTED' : 'EMPTY',
      });
    }
  }

  return rows;
}

type RevisionMetaColumnProps = {
  revision?: RevisionItem;
  fallbackLabel: string;
};

function RevisionMetaColumn({ revision, fallbackLabel }: RevisionMetaColumnProps) {
  return (
    <dl className="space-y-1 text-xs leading-relaxed text-foreground">
      <div>
        <dt className="inline">Версія: </dt>
        <dd className="inline font-semibold">
          {typeof revision?.version_number === 'number' ? revision.version_number : fallbackLabel}
        </dd>
      </div>
      <div>
        <dt className="inline">Завантажено користувачем: </dt>
        <dd className="inline font-medium">
          {revision?.uploaded_by_display_name || 'Невідомий користувач'}
        </dd>
      </div>
      <div>
        <dt className="inline">Роль: </dt>
        <dd className="inline">{formatRevisionRole(revision?.uploaded_by_role)}</dd>
      </div>
      <div>
        <dt className="inline">Дата та час: </dt>
        <dd className="inline tabular-nums">{formatRevisionDate(revision?.uploaded_at)}</dd>
      </div>
    </dl>
  );
}

export function ChapterDiffPage() {
  const { manuscriptId = '', chapterId = '' } = useParams<{
    manuscriptId: string;
    chapterId: string;
  }>();
  const [searchParams] = useSearchParams();

  const fromRevisionId = searchParams.get('from') ?? '';
  const toRevisionId = searchParams.get('to') ?? '';

  const { data: manuscript, isLoading: isManuscriptLoading } = useManuscriptQuery(
    manuscriptId,
    Boolean(manuscriptId),
  );
  const { data: chapters = [], isLoading: isChaptersLoading } = useChaptersQuery(
    manuscriptId,
    Boolean(manuscriptId),
  );
  const { data: revisions = [], isLoading: isRevisionsLoading } = useChapterRevisionsQuery(
    chapterId,
    Boolean(chapterId),
  );
  const {
    data: diffData,
    isLoading: isDiffLoading,
    isError: isDiffError,
    error: diffError,
  } = useChapterDiffQuery(chapterId, fromRevisionId, toRevisionId);

  const currentChapter = useMemo(
    () => chapters.find((item) => item.chapter_id === chapterId),
    [chapters, chapterId],
  );

  const fromRevision = useMemo(
    () => revisions.find((item) => item.revision_id === fromRevisionId),
    [revisions, fromRevisionId],
  );

  const toRevision = useMemo(
    () => revisions.find((item) => item.revision_id === toRevisionId),
    [revisions, toRevisionId],
  );

  const sideBySideRows = useMemo(
    () => buildSideBySideRows(diffData?.lines ?? []),
    [diffData?.lines],
  );

  const chapterTitle = currentChapter?.chapter_title || 'Розділ';
  const chapterIndex = currentChapter?.chapter_index;
  const chapterHeadingLabel =
    typeof chapterIndex === 'number' ? `Розділ ${chapterIndex}. ${chapterTitle}` : chapterTitle;

  const revisionsHref = `/manuscripts/${manuscriptId}/chapters/${chapterId}/revisions`;
  const isMetaLoading = isManuscriptLoading || isChaptersLoading || isRevisionsLoading;
  const hasMissingParams = !fromRevisionId || !toRevisionId;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-8">
      {/* Хлібні крихти повернення до історії версій */}
      <Link
        to={revisionsHref}
        className="mb-5 inline-flex items-center gap-1.5 text-xs font-medium text-primary transition-colors hover:text-accent"
      >
        <ArrowLeft className="size-3.5" />
        <span>{chapterTitle} / Історія версій</span>
      </Link>

      {/* Заголовок і підзаголовок */}
      <div className="mb-6 space-y-1.5">
        <h1 className="text-3xl font-bold tracking-tight text-primary">Порівняння версій</h1>

        <p className="text-xs font-medium text-primary">
          {manuscript?.title ? `${manuscript.title} / ` : ''}
          {chapterHeadingLabel}
        </p>
      </div>

      {hasMissingParams ? (
        <div className="rounded-xl border border-destructive/40 bg-muted p-6 text-sm text-destructive">
          Не обрано дві версії для порівняння. Поверніться до історії версій і оберіть дві ревізії.
        </div>
      ) : (
        <>
          {/* Метадані обох версій у дві колонки */}
          {isMetaLoading ? (
            <div className="mb-6 grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className="h-24 animate-pulse rounded-xl bg-muted/60" />
              <div className="h-24 animate-pulse rounded-xl bg-muted/60" />
            </div>
          ) : (
            <div className="mb-6 grid grid-cols-1 gap-6 md:grid-cols-2 md:gap-8">
              <RevisionMetaColumn revision={fromRevision} fallbackLabel="1" />
              <RevisionMetaColumn revision={toRevision} fallbackLabel="2" />
            </div>
          )}

          {/* Блок порівняння рядків */}
          {isDiffLoading ? (
            <div className="flex items-center justify-center gap-2.5 rounded-xl border border-border py-16 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin text-primary" />
              <span>Формування порівняння версій...</span>
            </div>
          ) : isDiffError ? (
            <div className="rounded-xl border border-destructive/40 bg-muted p-6 text-sm text-destructive">
              {diffError instanceof Error
                ? diffError.message
                : 'Не вдалося порівняти обрані версії розділу.'}
            </div>
          ) : sideBySideRows.length === 0 ? (
            <div className="rounded-xl border border-border bg-card px-6 py-12 text-center text-sm text-muted-foreground">
              Обидві версії порожні або не містять рядків для порівняння.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border bg-card">
              <div className="min-w-170 divide-y divide-border/60">
                {sideBySideRows.map((row) => (
                  <div
                    key={row.key}
                    className="grid grid-cols-2 divide-x divide-border/70 text-xs leading-relaxed"
                  >
                    {/* Ліва колонка: базова (старіша) версія */}
                    <div
                      className={cn(
                        'grid grid-cols-[52px_minmax(0,1fr)] items-baseline py-2.5 pr-4',
                        row.leftStatus === 'DELETED'
                          ? 'border-l-[3px] border-l-destructive bg-destructive/15 text-destructive'
                          : 'bg-background text-foreground',
                      )}
                    >
                      <span
                        className={cn(
                          'select-none text-center font-medium tabular-nums',
                          row.leftStatus === 'DELETED'
                            ? 'text-destructive'
                            : 'text-muted-foreground',
                        )}
                      >
                        {row.leftLineNumber !== null ? row.leftLineNumber : '—'}
                      </span>

                      <span className="min-w-0 wrap-break-word whitespace-pre-wrap">
                        {row.leftStatus === 'EMPTY' ? '\u00A0' : row.leftContent || '\u00A0'}
                      </span>
                    </div>

                    {/* Права колонка: новіша версія */}
                    <div
                      className={cn(
                        'grid grid-cols-[52px_minmax(0,1fr)] items-baseline py-2.5 pr-4',
                        row.rightStatus === 'INSERTED'
                          ? 'border-l-[3px] border-l-emerald-600 bg-emerald-500/15 text-emerald-800'
                          : 'bg-background text-foreground',
                      )}
                    >
                      <span
                        className={cn(
                          'select-none text-center font-medium tabular-nums',
                          row.rightStatus === 'INSERTED'
                            ? 'text-emerald-700'
                            : 'text-muted-foreground',
                        )}
                      >
                        {row.rightLineNumber !== null ? row.rightLineNumber : '—'}
                      </span>

                      <span className="min-w-0 wrap-break-word whitespace-pre-wrap">
                        {row.rightStatus === 'EMPTY' ? '\u00A0' : row.rightContent || '\u00A0'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
