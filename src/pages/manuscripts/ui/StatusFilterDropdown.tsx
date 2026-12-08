import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import {
  MANUSCRIPT_STATUS_LABELS,
  MANUSCRIPT_STATUSES,
  type ManuscriptStatus,
} from '@/entities/manuscript/model/manuscript-helpers';
import { cn } from '@/shared/lib/utils';

type StatusFilterDropdownProps = {
  selectedStatuses: ManuscriptStatus[];
  onChange: (next: ManuscriptStatus[]) => void;
};

export function StatusFilterDropdown({ selectedStatuses, onChange }: StatusFilterDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const toggleStatus = (status: ManuscriptStatus) => {
    if (selectedStatuses.includes(status)) {
      onChange(selectedStatuses.filter((item) => item !== status));
    } else {
      onChange([...selectedStatuses, status]);
    }
  };

  return (
    <div ref={containerRef} className="relative w-full sm:w-64">
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className={cn(
          'flex h-9 w-full items-center justify-between gap-2 rounded-md border border-input bg-background px-3.5 text-sm text-foreground transition-colors hover:border-primary/60 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:outline-none',
          isOpen && 'rounded-b-none border-primary/60',
        )}
      >
        <span className="flex min-w-0 items-center gap-2 truncate">
          <span className="truncate">Фільтр за статусом:</span>
          {selectedStatuses.length > 0 && (
            <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
              {selectedStatuses.length}
            </span>
          )}
        </span>
        <ChevronDown
          className={cn(
            'size-4 shrink-0 text-muted-foreground transition-transform',
            isOpen && 'rotate-180 text-primary',
          )}
        />
      </button>

      {isOpen && (
        <div className="absolute right-0 left-0 z-30 rounded-b-md border border-t-0 border-primary/60 bg-background py-1.5 shadow-md">
          {MANUSCRIPT_STATUSES.map((status) => {
            const isChecked = selectedStatuses.includes(status);

            return (
              <label
                key={status}
                className="flex w-full cursor-pointer items-center gap-2.5 px-3.5 py-2 text-sm text-foreground transition-colors select-none hover:bg-muted"
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => toggleStatus(status)}
                  className="peer sr-only"
                />
                <span
                  aria-hidden="true"
                  className={cn(
                    'flex size-4 shrink-0 items-center justify-center rounded-[2px] border-[1.5px] transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-primary/30',
                    isChecked
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-primary/70 bg-background',
                  )}
                >
                  {isChecked && <Check className="size-3 stroke-[3]" />}
                </span>
                <span className={cn(isChecked && 'font-medium text-primary')}>
                  {MANUSCRIPT_STATUS_LABELS[status]}
                </span>
              </label>
            );
          })}

          {selectedStatuses.length > 0 && (
            <div className="mt-1 border-t border-border px-3.5 pt-1.5 pb-1">
              <button
                type="button"
                onClick={() => onChange([])}
                className="text-xs font-medium text-muted-foreground transition-colors hover:text-primary"
              >
                Скинути фільтр
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
