import { cn } from '@/shared/lib/utils';

import {
  MANUSCRIPT_STATUS_LABELS,
  MANUSCRIPT_STATUS_STYLES,
  type ManuscriptStatus,
} from '../model/manuscript-helpers';

type ManuscriptStatusBadgeProps = {
  status?: ManuscriptStatus;
  className?: string;
};

export function ManuscriptStatusBadge({ status, className }: ManuscriptStatusBadgeProps) {
  if (!status) return null;

  return (
    <span
      className={cn(
        'inline-flex h-7 items-center justify-center rounded-full border px-4 text-xs font-semibold whitespace-nowrap',
        MANUSCRIPT_STATUS_STYLES[status],
        className,
      )}
    >
      {MANUSCRIPT_STATUS_LABELS[status]}
    </span>
  );
}
