import { ArrowLeft } from 'lucide-react';
import { useMemo } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';

import { useChaptersQuery } from '@/entities/chapter/api/use-chapters';
import { useManuscriptThreadsQuery } from '@/entities/chapter/api/use-threads';
import { useCoverVersionsQuery } from '@/entities/manuscript/api/use-cover-versions';
import { useManuscriptQuery } from '@/entities/manuscript/api/use-manuscripts';
import { ManuscriptStatusBadge } from '@/entities/manuscript/ui/ManuscriptStatusBadge';
import { useCurrentUserQuery } from '@/entities/user/api/use-current-user';
import { ManuscriptContractTab } from '@/pages/manuscript-details/ui/ManuscriptContractTab.tsx';
import { cn } from '@/shared/lib/utils';

import { ManuscriptChaptersTab } from './ui/chapters/ManuscriptChaptersTab.tsx';
import { ManuscriptCoverTab } from './ui/cover/ManuscriptCoverTab.tsx';
import { ManuscriptThreadsTab } from './ui/discussions/ManuscriptThreadsTab.tsx';
import { ManuscriptAuditLogTab } from './ui/ManuscriptAuditLogTab';
import { ManuscriptOverviewTab } from './ui/overview/ManuscriptOverviewTab.tsx';

type ManuscriptTabKey =
  'overview' | 'chapters' | 'discussions' | 'cover' | 'contract' | 'audit-log';

type TabConfig = {
  key: ManuscriptTabKey;
  label: string;
  count?: number;
  hasDot?: boolean;
};

const VALID_TABS: readonly ManuscriptTabKey[] = [
  'overview',
  'chapters',
  'discussions',
  'cover',
  'contract',
  'audit-log',
];

function isManuscriptTabKey(value: string | null): value is ManuscriptTabKey {
  return Boolean(value && VALID_TABS.includes(value as ManuscriptTabKey));
}

function getErrorMessage(error: unknown): string {
  if (error && typeof error === 'object') {
    const status = 'status' in error ? Number(error.status) : undefined;
    if (status === 403) {
      return 'У вас немає доступу до перегляду цього рукопису.';
    }
    if (status === 404) {
      return 'Рукопис не знайдено.';
    }
    if ('detail' in error && typeof error.detail === 'string' && error.detail) {
      return error.detail;
    }
  }

  return 'Не вдалося завантажити інформацію про рукопис. Спробуйте оновити сторінку.';
}

export function ManuscriptDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();

  const { data: currentUser } = useCurrentUserQuery();
  const { data: manuscript, isLoading, isError, error } = useManuscriptQuery(id);

  const role = currentUser?.role;
  const canViewAuditLog = role === 'CHIEF_EDITOR' || role === 'ADMIN';
  const canViewContract = role === 'AUTHOR' || role === 'ACCOUNTANT' || role === 'ADMIN';

  const rawTab = searchParams.get('tab');
  const parsedTab: ManuscriptTabKey = isManuscriptTabKey(rawTab) ? rawTab : 'overview';
  const activeTab: ManuscriptTabKey =
    (parsedTab === 'audit-log' && !canViewAuditLog) ||
    (parsedTab === 'contract' && !canViewContract)
      ? 'overview'
      : parsedTab;

  const manuscriptId = manuscript?.manuscript_id ?? id ?? '';
  const { data: chapters = [] } = useChaptersQuery(manuscriptId, Boolean(manuscriptId));

  const chapterIds = useMemo(
    () =>
      chapters
        .map((item) => item.chapter_id)
        .filter((chapterId): chapterId is string => Boolean(chapterId)),
    [chapters],
  );

  const { threads } = useManuscriptThreadsQuery(chapterIds);

  const openThreadsCount = useMemo(
    () => threads.filter((thread) => thread.status === 'OPEN').length,
    [threads],
  );

  const { data: coverVersions = [] } = useCoverVersionsQuery(manuscriptId, Boolean(manuscriptId));

  const backLabel =
    role === 'AUTHOR'
      ? 'Мої рукописи'
      : role === 'EDITOR' || role === 'DESIGNER'
        ? 'Призначені рукописи'
        : 'Рукописи';

  const isAssignedEditor =
    role === 'EDITOR' &&
    Boolean(currentUser?.user_id && manuscript?.assignedEditor?.user_id === currentUser.user_id);

  const tabs: TabConfig[] = [
    { key: 'overview', label: 'Огляд' },
    { key: 'chapters', label: 'Розділи' },
    { key: 'discussions', label: 'Обговорення', count: openThreadsCount },
    { key: 'cover', label: 'Обкладинка', count: coverVersions.length },
    { key: 'contract', label: 'Контракт' },
    ...(canViewAuditLog ? [{ key: 'audit-log' as const, label: 'Історія змін' }] : []),
  ];

  const handleTabChange = (tab: ManuscriptTabKey) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete('threadId');
        if (tab === 'overview') {
          next.delete('tab');
        } else {
          next.set('tab', tab);
        }

        return next;
      },
      { replace: true },
    );
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-8">
        <div className="mb-3 h-4 w-28 animate-pulse rounded bg-muted" />
        <div className="mb-7 flex items-center justify-between gap-4">
          <div className="h-9 w-72 animate-pulse rounded bg-muted" />
          <div className="h-8 w-36 animate-pulse rounded-full bg-muted" />
        </div>
        <div className="mb-7 h-10 w-full animate-pulse rounded bg-muted" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
          <div className="h-64 animate-pulse rounded-xl border border-border bg-muted/60" />
          <div className="h-44 animate-pulse rounded-xl border border-border bg-muted/60" />
        </div>
      </div>
    );
  }

  if (isError || !manuscript) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-8">
        <Link
          to="/manuscripts"
          className="mb-5 inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
        >
          <ArrowLeft className="size-3.5" />
          <span>{backLabel}</span>
        </Link>

        <div className="rounded-xl border border-destructive/40 bg-muted p-6 text-sm text-destructive">
          {getErrorMessage(error)}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-8">
      {/* Повернення до списку */}
      <Link
        to="/manuscripts"
        className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
      >
        <ArrowLeft className="size-3.5" />
        <span>{backLabel}</span>
      </Link>

      {/* Заголовок і статус */}
      <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold tracking-tight text-primary">
          {manuscript.title || 'Без назви'}
        </h1>

        <ManuscriptStatusBadge status={manuscript.status} className="h-8 px-5" />
      </div>

      {/* Вкладки */}
      <nav
        aria-label="Розділи рукопису"
        className="mb-7 flex items-center gap-3 overflow-x-auto border-b border-border sm:gap-6"
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.key;

          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => handleTabChange(tab.key)}
              className={cn(
                'relative flex shrink-0 items-center gap-2 px-4 pb-3 text-sm transition-colors sm:px-7',
                isActive
                  ? 'font-semibold text-accent'
                  : 'font-medium text-foreground hover:text-primary',
              )}
            >
              <span>{tab.label}</span>

              {typeof tab.count === 'number' && tab.count > 0 && (
                <span className="inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-accent px-1.5 text-[11px] leading-none font-semibold text-accent-foreground">
                  {tab.count}
                </span>
              )}

              {tab.hasDot && <span aria-hidden="true" className="size-2 rounded-full bg-accent" />}

              {isActive && <span className="absolute inset-x-0 bottom-0 h-0.5 bg-accent" />}
            </button>
          );
        })}
      </nav>

      {/* Вміст активної вкладки */}
      {activeTab === 'overview' && (
        <ManuscriptOverviewTab
          manuscript={manuscript}
          isChiefEditor={role === 'CHIEF_EDITOR'}
          isAssignedEditor={isAssignedEditor}
          openThreadsCount={openThreadsCount}
          chaptersCount={chapters.length}
        />
      )}

      {activeTab === 'chapters' && (
        <ManuscriptChaptersTab manuscript={manuscript} isAuthor={role === 'AUTHOR'} />
      )}

      {activeTab === 'discussions' && (
        <ManuscriptThreadsTab manuscript={manuscript} userRole={role} />
      )}

      {activeTab === 'cover' && (
        <ManuscriptCoverTab
          manuscript={manuscript}
          userRole={currentUser?.role}
          currentUserId={currentUser?.user_id}
        />
      )}

      {activeTab === 'contract' && canViewContract && (
        <ManuscriptContractTab
          manuscript={manuscript}
          userRole={currentUser?.role}
          currentUserId={currentUser?.user_id}
        />
      )}

      {activeTab === 'audit-log' && canViewAuditLog && (
        <ManuscriptAuditLogTab manuscript={manuscript} />
      )}
    </div>
  );
}
