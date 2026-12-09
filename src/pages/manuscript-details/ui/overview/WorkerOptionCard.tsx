import { ArrowUpRight, Check } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';

import { type WorkerWorkloadItem } from '@/entities/manuscript/api/use-manuscripts.ts';
import { cn } from '@/shared/lib/utils.ts';

const PROJECT_STATUS_LABELS: Record<string, string> = {
  SUBMITTED: 'Подано',
  POSTPONED: 'Відкладено',
  IN_PROGRESS: 'На редагуванні',
  TEXT_APPROVED: 'Текст схвалено',
  IN_DESIGN: 'Дизайн обкладинки',
  PUBLISHED: 'Опубліковано',
  REJECTED: 'Відхилено',
};

const MAX_VISIBLE_PROJECTS = 2;

function formatActiveProjectsCount(count = 0): string {
  const mod10 = count % 10;
  const mod100 = count % 100;

  if (mod10 === 1 && mod100 !== 11) {
    return `${count} активний проєкт`;
  }
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${count} активні проєкти`;
  }
  return `${count} активних проєктів`;
}

type WorkerOptionCardProps = {
  worker: WorkerWorkloadItem;
  isSelected: boolean;
  onSelect: (userId: string) => void;
};

export function WorkerOptionCard({ worker, isSelected, onSelect }: WorkerOptionCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const workerId = worker.user_id ?? '';
  const activeCount = worker.active_projects_count ?? 0;
  const activeProjects = worker.active_projects ?? [];
  const visibleProjects = isExpanded
    ? activeProjects
    : activeProjects.slice(0, MAX_VISIBLE_PROJECTS);
  const hiddenCount = activeProjects.length - visibleProjects.length;

  const handleSelect = () => {
    if (workerId) {
      onSelect(workerId);
    }
  };

  return (
    <div
      role="button"
      tabIndex={workerId ? 0 : -1}
      aria-pressed={isSelected}
      aria-disabled={!workerId}
      onClick={handleSelect}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if ((event.key === 'Enter' || event.key === ' ') && workerId) {
          event.preventDefault();
          handleSelect();
        }
      }}
      className={cn(
        'flex w-full cursor-pointer items-start justify-between gap-3 rounded-xl border p-3.5 text-left transition-colors focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:outline-none',
        !workerId && 'pointer-events-none opacity-60',
        isSelected
          ? 'border-primary bg-primary/5'
          : 'border-border bg-card/50 hover:border-primary/50 hover:bg-muted/60',
      )}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="truncate text-sm font-semibold text-primary">
            {worker.display_name || 'Без імені'}
          </span>

          {workerId && (
            <Link
              to={`/users/${workerId}`}
              onClick={(event) => event.stopPropagation()}
              className="inline-flex items-center gap-0.5 text-xs font-medium text-muted-foreground transition-colors hover:text-accent hover:underline"
            >
              <span>Профіль</span>
              <ArrowUpRight className="size-3" />
            </Link>
          )}
        </div>

        {activeProjects.length > 0 ? (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {visibleProjects.map((project, index) => {
              const statusLabel = project.status
                ? PROJECT_STATUS_LABELS[project.status]
                : undefined;
              const projectTitle = project.title || 'Без назви';

              const chipContent = (
                <>
                  <span className="truncate font-medium">{projectTitle}</span>
                  {statusLabel && (
                    <span className="shrink-0 text-muted-foreground">· {statusLabel}</span>
                  )}
                  {project.manuscript_id && (
                    <ArrowUpRight className="size-3 shrink-0 text-muted-foreground transition-colors group-hover/project:text-accent" />
                  )}
                </>
              );

              if (project.manuscript_id) {
                return (
                  <Link
                    key={project.manuscript_id}
                    to={`/manuscripts/${project.manuscript_id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={
                      statusLabel
                        ? `${projectTitle} (${statusLabel}) — відкрити у новій вкладці`
                        : `${projectTitle} — відкрити у новій вкладці`
                    }
                    onClick={(event) => event.stopPropagation()}
                    className="group/project inline-flex max-w-full items-center gap-1 rounded-md border border-border/80 bg-background px-2 py-0.5 text-[11px] text-foreground transition-colors hover:border-primary/60 hover:bg-muted"
                  >
                    {chipContent}
                  </Link>
                );
              }

              return (
                <span
                  key={`project-${index}`}
                  title={statusLabel ? `${projectTitle} (${statusLabel})` : projectTitle}
                  className="inline-flex max-w-full items-center gap-1 rounded-md border border-border/80 bg-background px-2 py-0.5 text-[11px] text-foreground"
                >
                  {chipContent}
                </span>
              );
            })}

            {hiddenCount > 0 && (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  setIsExpanded(true);
                }}
                className="inline-flex items-center rounded-md border border-border bg-muted px-2 py-0.5 text-[11px] font-medium text-primary transition-colors hover:border-primary"
              >
                + ще {hiddenCount}
              </button>
            )}

            {isExpanded && activeProjects.length > MAX_VISIBLE_PROJECTS && (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  setIsExpanded(false);
                }}
                className="inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] text-muted-foreground hover:text-primary"
              >
                Згорнути
              </button>
            )}
          </div>
        ) : (
          <p className="mt-1 text-xs text-muted-foreground">Вільний для нового рукопису</p>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <span
          className={cn(
            'inline-flex h-6 items-center rounded-full border px-2.5 text-[11px] font-medium',
            activeCount === 0
              ? 'border-emerald-600/40 bg-emerald-500/10 text-emerald-700'
              : 'border-border bg-background text-muted-foreground',
          )}
        >
          {formatActiveProjectsCount(activeCount)}
        </span>

        <span
          className={cn(
            'flex size-5 items-center justify-center rounded-full border transition-colors',
            isSelected
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-border bg-background',
          )}
        >
          {isSelected && <Check className="size-3" />}
        </span>
      </div>
    </div>
  );
}
