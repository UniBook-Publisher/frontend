import { ArrowRight, Clock, History, User } from 'lucide-react';
import { Link } from 'react-router';

import {
  type ManuscriptItem,
  useManuscriptAuditLogQuery,
} from '@/entities/manuscript/api/use-manuscripts';
import { formatManuscriptDateTime } from '@/entities/manuscript/model/manuscript-helpers';
import { ManuscriptStatusBadge } from '@/entities/manuscript/ui/ManuscriptStatusBadge';
import { useCurrentUserQuery } from '@/entities/user/api/use-current-user';

type ManuscriptAuditLogTabProps = {
  manuscript: ManuscriptItem;
};

function getAuditLogErrorMessage(error: unknown): string {
  if (error && typeof error === 'object') {
    const status = 'status' in error ? Number(error.status) : undefined;
    if (status === 403) {
      return 'Історія змін статусів доступна лише головному редактору та адміністратору.';
    }
    if ('detail' in error && typeof error.detail === 'string' && error.detail.trim()) {
      return error.detail;
    }
  }

  return 'Не вдалося завантажити історію змін статусів. Спробуйте оновити сторінку.';
}

export function ManuscriptAuditLogTab({ manuscript }: ManuscriptAuditLogTabProps) {
  const manuscriptId = manuscript.manuscript_id ?? '';
  const { data: currentUser } = useCurrentUserQuery();
  const {
    data: auditLogs = [],
    isLoading,
    isError,
    error,
  } = useManuscriptAuditLogQuery(manuscriptId, Boolean(manuscriptId));

  const knownUsersMap = new Map<string, string>();
  if (currentUser?.user_id && currentUser.display_name) {
    knownUsersMap.set(currentUser.user_id, currentUser.display_name);
  }
  if (manuscript.author_id && manuscript.author_display_name) {
    knownUsersMap.set(manuscript.author_id, manuscript.author_display_name);
  }
  if (manuscript.assignedEditor?.user_id && manuscript.assignedEditor.display_name) {
    knownUsersMap.set(manuscript.assignedEditor.user_id, manuscript.assignedEditor.display_name);
  }
  if (manuscript.assignedDesigner?.user_id && manuscript.assignedDesigner.display_name) {
    knownUsersMap.set(
      manuscript.assignedDesigner.user_id,
      manuscript.assignedDesigner.display_name,
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((item) => (
          <div
            key={item}
            className="h-18 animate-pulse rounded-xl border border-border bg-muted/60"
          />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-xl border border-destructive/40 bg-muted p-6 text-sm text-destructive">
        {getAuditLogErrorMessage(error)}
      </div>
    );
  }

  if (auditLogs.length === 0) {
    return (
      <div className="rounded-xl border border-border/70 bg-background px-6 py-12 text-center">
        <History className="mx-auto mb-2.5 size-6 text-muted-foreground opacity-70" />
        <p className="text-sm font-medium text-primary">Записів про зміну статусу ще немає</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Усі переходи між етапами роботи над рукописом фіксуватимуться у цьому списку.
        </p>
      </div>
    );
  }

  return (
    <section className="rounded-xl border border-border bg-background p-6">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="text-base font-bold text-primary">Історія змін статусів</h2>
        <span className="text-xs text-muted-foreground tabular-nums">
          Усього записів: {auditLogs.length}
        </span>
      </div>

      <ul className="divide-y divide-border">
        {auditLogs.map((entry, index) => {
          const userId = entry.changed_by_user_id;
          const resolvedName = userId ? knownUsersMap.get(userId) : undefined;
          const formattedTime = formatManuscriptDateTime(entry.timestamp);

          return (
            <li
              key={entry.id ?? `audit-log-${entry.timestamp ?? index}-${index}`}
              className="flex flex-col justify-between gap-3 py-4 first:pt-1 last:pb-1 sm:flex-row sm:items-center"
            >
              {/* Перехід статусів */}
              <div className="flex flex-wrap items-center gap-2">
                {entry.old_status ? (
                  <>
                    <ManuscriptStatusBadge
                      status={entry.old_status}
                      className="h-6 px-3 text-[11px]"
                    />
                    <ArrowRight
                      aria-label="змінено на"
                      className="size-3.5 shrink-0 text-muted-foreground"
                    />
                    <ManuscriptStatusBadge
                      status={entry.new_status}
                      className="h-6 px-3 text-[11px]"
                    />
                  </>
                ) : (
                  <>
                    <span className="text-xs text-muted-foreground">Початковий статус:</span>
                    <ManuscriptStatusBadge
                      status={entry.new_status}
                      className="h-6 px-3 text-[11px]"
                    />
                  </>
                )}
              </div>

              {/* Автор зміни та час */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <User className="size-3.5 shrink-0" />
                  {userId ? (
                    <Link
                      to={`/users/${userId}`}
                      className="font-medium text-primary transition-colors hover:text-accent hover:underline"
                    >
                      {resolvedName ?? `Користувач (${userId.slice(0, 8)}…)`}
                    </Link>
                  ) : (
                    <span>Система</span>
                  )}
                </span>

                {formattedTime && (
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Clock className="size-3.5 shrink-0" />
                    <span>{formattedTime}</span>
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
