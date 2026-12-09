import { useQuery } from '@tanstack/react-query';
import DOMPurify from 'dompurify';
import { ArrowUp, Download, Loader2 } from 'lucide-react';
import mammoth from 'mammoth';
import { useEffect, useMemo, useState } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';

import {
  downloadStorageFile,
  extractFileNameFromPath,
  fetchStorageFileBlob,
} from '@/shared/api/storage';
import { cn } from '@/shared/lib/utils';

type DocumentPreviewContent =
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
  const safeTitle = (title || 'document').trim().replace(/[\\/:*?"<>|]+/g, '_');
  return extension ? `${safeTitle}.${extension}` : safeTitle;
}

type DocumentPreviewCardProps = {
  fileUrl?: string | null;
  headerTitle: string;
  headerSubtitle?: string;
  downloadBaseName?: string;
  emptyMessage?: string;
  loadingMessage?: string;
};

export function DocumentPreviewCard({
  fileUrl,
  headerTitle,
  headerSubtitle,
  downloadBaseName,
  emptyMessage = 'Файл відсутній.',
  loadingMessage = 'Завантаження тексту...',
}: DocumentPreviewCardProps) {
  const [isDownloading, setIsDownloading] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);

  const extension = useMemo(() => getFileExtension(fileUrl), [fileUrl]);

  const {
    data: preview,
    isLoading: isFileLoading,
    isError: isFileError,
    error: fileError,
  } = useQuery<DocumentPreviewContent>({
    queryKey: ['storage', 'document-preview', fileUrl ?? ''],
    enabled: Boolean(fileUrl),
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      if (!fileUrl) {
        throw new Error(emptyMessage);
      }

      if (
        extension !== 'txt' &&
        extension !== 'md' &&
        extension !== 'docx' &&
        extension !== 'pdf'
      ) {
        return { kind: 'unsupported', extension };
      }

      const blob = await fetchStorageFileBlob(fileUrl);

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

  const handleDownload = async () => {
    if (!fileUrl || isDownloading) return;

    setIsDownloading(true);
    try {
      const downloadName = buildDownloadFileName(downloadBaseName, extension);
      await downloadStorageFile(fileUrl, downloadName);
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <>
      <section className="overflow-hidden rounded-xl border border-border bg-card">
        {/* Верхня смуга картки */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-6 py-4 sm:px-14">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-bold tracking-wide text-foreground">{headerTitle}</span>
            {extension && (
              <span className="rounded border border-border bg-background px-1.5 py-0.5 text-[10px] font-semibold uppercase text-muted-foreground">
                {extension}
              </span>
            )}
            {headerSubtitle && <span className="text-muted-foreground">· {headerSubtitle}</span>}
          </div>

          {fileUrl && (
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
        {!fileUrl ? (
          <div className="px-6 py-14 text-center text-sm text-muted-foreground sm:px-14">
            {emptyMessage}
          </div>
        ) : isFileLoading ? (
          <div className="flex items-center justify-center gap-2.5 px-6 py-20 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin text-primary" />
            <span>{loadingMessage}</span>
          </div>
        ) : isFileError ? (
          <div className="px-6 py-12 text-center text-sm text-destructive sm:px-14">
            {fileError instanceof Error ? fileError.message : 'Не вдалося відкрити файл.'}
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
            title={headerTitle}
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
    </>
  );
}
