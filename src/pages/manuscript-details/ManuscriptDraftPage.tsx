import { useQuery } from '@tanstack/react-query';
import DOMPurify from 'dompurify';
import { ArrowLeft, ArrowUp, Download, Loader2 } from 'lucide-react';
import mammoth from 'mammoth';
import { useEffect, useMemo, useState } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import { Link, useParams } from 'react-router';
import remarkGfm from 'remark-gfm';

import { useManuscriptQuery } from '@/entities/manuscript/api/use-manuscripts';
import {
  downloadStorageFile,
  extractFileNameFromPath,
  fetchStorageFileBlob,
} from '@/shared/api/storage';
import { cn } from '@/shared/lib/utils';

type DraftPreviewContent =
  | { kind: 'text'; text: string }
  | { kind: 'markdown'; markdown: string }
  | { kind: 'html'; html: string }
  | { kind: 'pdf'; blob: Blob }
  | { kind: 'unsupported'; extension: string };

const MARKDOWN_COMPONENTS: Components = {
  h1: ({ children }) => (
    <h1 className="mb-3 text-2xl font-bold tracking-tight text-primary first:mt-0">{children}</h1>
  ),
  h2: ({ children }) => (
    <h2 className="mt-6 mb-2.5 border-b border-border pb-1.5 text-xl font-bold text-primary">
      {children}
    </h2>
  ),
  h3: ({ children }) => <h3 className="mt-5 mb-2 text-base font-bold text-primary">{children}</h3>,
  h4: ({ children }) => <h4 className="mt-4 mb-1.5 text-sm font-bold text-primary">{children}</h4>,
  p: ({ children }) => (
    <p className="my-3 text-sm leading-7 text-foreground first:mt-0 last:mb-0">{children}</p>
  ),
  ul: ({ children }) => (
    <ul className="my-3 list-disc space-y-1.5 pl-6 text-sm leading-7 text-foreground">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="my-3 list-decimal space-y-1.5 pl-6 text-sm leading-7 text-foreground">
      {children}
    </ol>
  ),
  li: ({ children }) => <li className="pl-1">{children}</li>,
  blockquote: ({ children }) => (
    <blockquote className="my-4 border-l-2 border-accent bg-muted/60 py-1.5 pr-3 pl-4 text-sm italic text-muted-foreground">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="my-6 border-border" />,
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="font-medium text-primary underline underline-offset-2 transition-colors hover:text-accent"
    >
      {children}
    </a>
  ),
  pre: ({ children }) => (
    <pre className="my-4 overflow-x-auto rounded-lg border border-border bg-muted p-4 font-mono text-xs leading-6 text-foreground">
      {children}
    </pre>
  ),
  code: ({ children }) => (
    <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-primary">
      {children}
    </code>
  ),
  table: ({ children }) => (
    <div className="my-4 overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">{children}</table>
    </div>
  ),
  th: ({ children }) => (
    <th className="border border-border bg-muted px-3 py-2 font-semibold text-primary">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="border border-border px-3 py-2 text-foreground">{children}</td>
  ),
  img: ({ src, alt }) => (
    <img
      src={src}
      alt={alt ?? ''}
      loading="lazy"
      className="my-4 max-w-full rounded-lg border border-border"
    />
  ),
};

function getFileExtension(pathOrUrl?: string | null): string {
  const fileName = extractFileNameFromPath(pathOrUrl, '');
  const dotIndex = fileName.lastIndexOf('.');
  return dotIndex !== -1 ? fileName.slice(dotIndex + 1).toLowerCase() : '';
}

function sanitizeDocxHtml(rawHtml: string): string {
  return DOMPurify.sanitize(rawHtml, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['style', 'form', 'input', 'button', 'iframe', 'object', 'embed'],
    FORBID_ATTR: ['style'],
  });
}

function buildDownloadFileName(title?: string, extension?: string): string {
  const safeTitle = (title || 'manuscript').trim().replace(/[\\/:*?"<>|]+/g, '_');
  return extension ? `${safeTitle}.${extension}` : safeTitle;
}

export function ManuscriptDraftPage() {
  const { id } = useParams<{ id: string }>();
  const [isDownloading, setIsDownloading] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);

  const {
    data: manuscript,
    isLoading: isManuscriptLoading,
    isError: isManuscriptError,
  } = useManuscriptQuery(id);

  const draftUrl = manuscript?.draft_file_url;
  const extension = useMemo(() => getFileExtension(draftUrl), [draftUrl]);

  const {
    data: preview,
    isLoading: isFileLoading,
    isError: isFileError,
    error: fileError,
  } = useQuery<DraftPreviewContent>({
    queryKey: ['storage', 'manuscript-draft-page', draftUrl ?? ''],
    enabled: Boolean(draftUrl),
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      if (!draftUrl) {
        throw new Error('Початковий файл відсутній.');
      }

      if (
        extension !== 'txt' &&
        extension !== 'md' &&
        extension !== 'docx' &&
        extension !== 'pdf'
      ) {
        return { kind: 'unsupported', extension };
      }

      const blob = await fetchStorageFileBlob(draftUrl);

      if (extension === 'pdf') {
        return {
          kind: 'pdf',
          blob: new Blob([blob], { type: 'application/pdf' }),
        };
      }

      if (extension === 'docx') {
        const arrayBuffer = await blob.arrayBuffer();
        const { value } = await mammoth.convertToHtml({ arrayBuffer });
        return {
          kind: 'html',
          html: sanitizeDocxHtml(value),
        };
      }

      const text = await blob.text();
      if (extension === 'md') {
        return { kind: 'markdown', markdown: text };
      }

      return { kind: 'text', text };
    },
  });

  const pdfObjectUrl = useMemo(() => {
    if (preview?.kind !== 'pdf') return null;
    return URL.createObjectURL(preview.blob);
  }, [preview]);

  useEffect(() => {
    return () => {
      if (pdfObjectUrl) {
        URL.revokeObjectURL(pdfObjectUrl);
      }
    };
  }, [pdfObjectUrl]);

  useEffect(() => {
    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 400);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleScrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const manuscriptTitle = manuscript?.title || 'Без назви';
  const backHref = id ? `/manuscripts/${id}` : '/manuscripts';

  const handleDownload = async () => {
    if (!draftUrl || isDownloading) return;

    setIsDownloading(true);
    try {
      const downloadName = buildDownloadFileName(manuscript?.title, extension);
      await downloadStorageFile(draftUrl, downloadName);
    } finally {
      setIsDownloading(false);
    }
  };

  if (isManuscriptLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-8">
        <div className="mb-3 h-4 w-44 animate-pulse rounded bg-muted" />
        <div className="mb-7 h-9 w-80 animate-pulse rounded bg-muted" />
        <div className="h-96 animate-pulse rounded-xl border border-border bg-card" />
      </div>
    );
  }

  if (isManuscriptError || !manuscript) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-8">
        <Link
          to="/manuscripts"
          className="mb-5 inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
        >
          <ArrowLeft className="size-3.5" />
          <span>До списку рукописів</span>
        </Link>

        <div className="rounded-xl border border-destructive/40 bg-muted p-6 text-sm text-destructive">
          Не вдалося завантажити рукопис. Спробуйте оновити сторінку.
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-8">
      {/* Посилання повернення до сторінки рукопису */}
      <Link
        to={backHref}
        className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
      >
        <ArrowLeft className="size-3.5" />
        <span>{manuscriptTitle}</span>
      </Link>

      {/* Заголовок сторінки — назва рукопису */}
      <h1 className="mb-7 text-3xl font-bold tracking-tight text-primary">{manuscriptTitle}</h1>

      {/* Картка з вмістом початкового файлу */}
      <section className="overflow-hidden rounded-xl border border-border bg-card">
        {/* Верхня смуга картки */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-6 py-4 sm:px-14">
          <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-foreground">
            <span>Початковий файл</span>
            {extension && (
              <span className="rounded border border-border bg-background px-1.5 py-0.5 text-[10px] font-semibold uppercase text-muted-foreground">
                {extension}
              </span>
            )}
          </div>

          {draftUrl && (
            <button
              type="button"
              onClick={handleDownload}
              disabled={isDownloading}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-primary transition-colors hover:border-primary hover:bg-muted disabled:opacity-60"
            >
              {isDownloading ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Download className="size-3.5" />
              )}
              <span>Завантажити</span>
            </button>
          )}
        </div>

        {/* Тіло документа */}
        {!draftUrl ? (
          <div className="px-6 py-14 text-center text-sm text-muted-foreground sm:px-14">
            Початковий файл до цього рукопису відсутній.
          </div>
        ) : isFileLoading ? (
          <div className="flex items-center justify-center gap-2.5 px-6 py-20 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin text-primary" />
            <span>Завантаження тексту рукопису...</span>
          </div>
        ) : isFileError ? (
          <div className="px-6 py-12 text-center text-sm text-destructive sm:px-14">
            {fileError instanceof Error ? fileError.message : 'Не вдалося відкрити файл рукопису.'}
          </div>
        ) : preview?.kind === 'markdown' ? (
          <div className="px-6 py-8 sm:px-16 sm:py-12">
            <div className="mx-auto max-w-2xl">
              {preview.markdown.trim() ? (
                <ReactMarkdown remarkPlugins={[remarkGfm]} components={MARKDOWN_COMPONENTS}>
                  {preview.markdown}
                </ReactMarkdown>
              ) : (
                <p className="text-sm text-muted-foreground">Файл порожній.</p>
              )}
            </div>
          </div>
        ) : preview?.kind === 'text' ? (
          <div className="px-6 py-8 sm:px-16 sm:py-12">
            <div className="mx-auto max-w-2xl text-sm leading-7 whitespace-pre-wrap text-foreground">
              {preview.text || 'Файл порожній.'}
            </div>
          </div>
        ) : preview?.kind === 'html' ? (
          <div className="px-6 py-8 sm:px-16 sm:py-12">
            <div
              className="mx-auto max-w-2xl space-y-4 text-sm leading-7 text-foreground [&_blockquote]:border-l-2
              [&_blockquote]:border-border [&_blockquote]:pl-4 [&_blockquote]:italic [&_h1]:mt-6 [&_h1]:font-bold
               [&_ol]:list-decimal [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:px-3 [&_td]:py-1.5
                [&_th]:bg-muted [&_th]:text-left"
              dangerouslySetInnerHTML={{
                __html: preview.html || '<p>Документ порожній.</p>',
              }}
            />
          </div>
        ) : preview?.kind === 'pdf' && pdfObjectUrl ? (
          <iframe
            src={pdfObjectUrl}
            title={manuscriptTitle}
            className="h-[80vh] w-full border-0 bg-background"
          />
        ) : (
          <div className="px-6 py-14 text-center sm:px-14">
            <p className="text-sm font-medium text-foreground">
              Перегляд цього формату у браузері не підтримується.
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Скористайтеся кнопкою «Завантажити» у правому верхньому куті картки.
            </p>
          </div>
        )}
      </section>

      {/* Кнопка швидкого повернення нагору */}
      <button
        type="button"
        onClick={handleScrollToTop}
        aria-label="Повернутися нагору"
        title="Нагору"
        className={cn(
          'fixed right-6 bottom-6 z-40 inline-flex size-10 items-center justify-center rounded-full border border-border bg-background text-primary shadow-md transition-all duration-200 hover:border-primary hover:bg-muted hover:text-accent focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:outline-none sm:right-8 sm:bottom-8',
          showScrollTop
            ? 'translate-y-0 opacity-100'
            : 'pointer-events-none translate-y-3 opacity-0',
        )}
      >
        <ArrowUp className="size-4" />
      </button>
    </div>
  );
}
