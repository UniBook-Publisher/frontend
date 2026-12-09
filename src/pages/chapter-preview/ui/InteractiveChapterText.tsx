import { MessageSquarePlus } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';

import type { ThreadItem } from '@/entities/chapter/api/use-threads';
import { cn } from '@/shared/lib/utils';

import type { TextQuoteSelection } from './CreateThreadModal';

type FloatingSelectionState = TextQuoteSelection & {
  top: number;
  left: number;
};

type TextSegment =
  | { kind: 'plain'; text: string; key: string }
  | { kind: 'quote'; text: string; thread: ThreadItem; key: string };

function getUtf16Offset(container: HTMLElement, targetNode: Node, targetOffset: number): number {
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  let total = 0;
  let current = walker.nextNode();

  while (current) {
    if (current === targetNode) {
      return total + targetOffset;
    }
    total += current.textContent?.length ?? 0;
    current = walker.nextNode();
  }

  return total;
}

function buildTextSegments(
  content: string,
  threads: ThreadItem[],
  revisionId?: string,
): TextSegment[] {
  if (!content) return [];

  const anchoredThreads = threads
    .filter(
      (thread): thread is ThreadItem & { position_from: number; position_to: number } =>
        thread.status === 'OPEN' &&
        Boolean(revisionId && thread.target_revision_id === revisionId) &&
        typeof thread.position_from === 'number' &&
        typeof thread.position_to === 'number' &&
        thread.position_from >= 0 &&
        thread.position_to > thread.position_from &&
        thread.position_to <= content.length,
    )
    .sort((a, b) => a.position_from - b.position_from);

  if (anchoredThreads.length === 0) {
    return [{ kind: 'plain', text: content, key: 'plain-full' }];
  }

  const segments: TextSegment[] = [];
  let cursor = 0;

  for (const thread of anchoredThreads) {
    // Пропускаємо перетини, якщо два треди перекривають один і той самий відрізок
    if (thread.position_from < cursor) continue;

    if (thread.position_from > cursor) {
      segments.push({
        kind: 'plain',
        text: content.slice(cursor, thread.position_from),
        key: `plain-${cursor}-${thread.position_from}`,
      });
    }

    segments.push({
      kind: 'quote',
      text: content.slice(thread.position_from, thread.position_to),
      thread,
      key: `quote-${thread.id ?? thread.position_from}-${thread.position_to}`,
    });

    cursor = thread.position_to;
  }

  if (cursor < content.length) {
    segments.push({
      kind: 'plain',
      text: content.slice(cursor),
      key: `plain-${cursor}-${content.length}`,
    });
  }

  return segments;
}

type InteractiveChapterTextProps = {
  content: string;
  manuscriptId: string;
  revisionId?: string;
  threads: ThreadItem[];
  canSelectQuotes: boolean;
  onSelectQuote: (selection: TextQuoteSelection) => void;
};

export function InteractiveChapterText({
  content,
  manuscriptId,
  revisionId,
  threads,
  canSelectQuotes,
  onSelectQuote,
}: InteractiveChapterTextProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const textContainerRef = useRef<HTMLDivElement>(null);
  const [floatingSelection, setFloatingSelection] = useState<FloatingSelectionState | null>(null);

  const segments = useMemo(
    () => buildTextSegments(content, threads, revisionId),
    [content, threads, revisionId],
  );

  const readCurrentSelection = useCallback(() => {
    if (!canSelectQuotes) {
      setFloatingSelection(null);
      return;
    }

    const selection = window.getSelection();
    const textEl = textContainerRef.current;
    const wrapperEl = wrapperRef.current;

    if (
      !selection ||
      selection.isCollapsed ||
      selection.rangeCount === 0 ||
      !textEl ||
      !wrapperEl
    ) {
      setFloatingSelection(null);
      return;
    }

    const range = selection.getRangeAt(0);
    if (!textEl.contains(range.startContainer) || !textEl.contains(range.endContainer)) {
      setFloatingSelection(null);
      return;
    }

    const rawStart = getUtf16Offset(textEl, range.startContainer, range.startOffset);
    const rawEnd = getUtf16Offset(textEl, range.endContainer, range.endOffset);
    const positionFrom = Math.min(rawStart, rawEnd);
    const positionTo = Math.max(rawStart, rawEnd);

    if (positionTo <= positionFrom) {
      setFloatingSelection(null);
      return;
    }

    const quotedText = content.slice(positionFrom, positionTo);
    if (!quotedText.trim()) {
      setFloatingSelection(null);
      return;
    }

    const rangeRect = range.getBoundingClientRect();
    const wrapperRect = wrapperEl.getBoundingClientRect();

    const centerX = rangeRect.left - wrapperRect.left + rangeRect.width / 2;
    const clampedLeft = Math.max(96, Math.min(wrapperRect.width - 96, centerX));
    const top = Math.max(8, rangeRect.top - wrapperRect.top - 42);

    setFloatingSelection({
      quotedText,
      positionFrom,
      positionTo,
      top,
      left: clampedLeft,
    });
  }, [canSelectQuotes, content]);

  useEffect(() => {
    const handleDocumentMouseDown = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setFloatingSelection(null);
      }
    };

    document.addEventListener('mousedown', handleDocumentMouseDown);
    document.addEventListener('mouseup', readCurrentSelection);
    document.addEventListener('keyup', readCurrentSelection);

    return () => {
      document.removeEventListener('mousedown', handleDocumentMouseDown);
      document.removeEventListener('mouseup', readCurrentSelection);
      document.removeEventListener('keyup', readCurrentSelection);
    };
  }, [readCurrentSelection]);

  const handleOpenQuoteModal = () => {
    if (!floatingSelection) return;

    const { quotedText, positionFrom, positionTo } = floatingSelection;
    setFloatingSelection(null);
    window.getSelection()?.removeAllRanges();
    onSelectQuote({ quotedText, positionFrom, positionTo });
  };

  if (!content.trim()) {
    return <p className="text-sm text-muted-foreground">Текст цієї версії порожній.</p>;
  }

  return (
    <div ref={wrapperRef} className="relative">
      {floatingSelection && (
        <button
          type="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={handleOpenQuoteModal}
          style={{
            top: `${floatingSelection.top}px`,
            left: `${floatingSelection.left}px`,
          }}
          className="absolute z-20 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-accent px-3.5 py-1.5 text-xs font-medium text-accent-foreground shadow-md transition-transform hover:scale-[1.02]"
        >
          <MessageSquarePlus className="size-3.5" />
          <span>Обговорити фрагмент</span>
        </button>
      )}

      <div
        ref={textContainerRef}
        className="mx-auto max-w-2xl text-sm leading-7 whitespace-pre-wrap text-foreground selection:bg-accent/25"
      >
        {segments.map((segment) => {
          if (segment.kind === 'plain') {
            return <span key={segment.key}>{segment.text}</span>;
          }

          const threadHref = segment.thread.id
            ? `/manuscripts/${manuscriptId}?tab=discussions&threadId=${segment.thread.id}`
            : `/manuscripts/${manuscriptId}?tab=discussions`;

          return (
            <Link
              key={segment.key}
              to={threadHref}
              title={
                segment.thread.is_suggestion
                  ? 'Відкрити пропозицію правки до цього фрагмента'
                  : 'Відкрити обговорення цього фрагмента'
              }
              className={cn(
                'rounded-xs px-0.5 transition-colors',
                segment.thread.is_suggestion
                  ? 'border-b border-accent bg-accent/15 hover:bg-accent/25'
                  : 'border-b border-primary/50 bg-primary/10 hover:bg-primary/20',
              )}
            >
              {segment.text}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
