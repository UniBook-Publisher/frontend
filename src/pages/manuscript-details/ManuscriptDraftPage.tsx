import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from 'react-router';

import { useManuscriptQuery } from '@/entities/manuscript/api/use-manuscripts';
import { DocumentPreviewCard } from '@/shared/ui/DocumentPreviewCard';

export function ManuscriptDraftPage() {
  const { id } = useParams<{ id: string }>();

  const {
    data: manuscript,
    isLoading: isManuscriptLoading,
    isError: isManuscriptError,
  } = useManuscriptQuery(id);

  const manuscriptTitle = manuscript?.title || 'Без назви';
  const backHref = id ? `/manuscripts/${id}` : '/manuscripts';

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
      <DocumentPreviewCard
        fileUrl={manuscript.draft_file_url}
        headerTitle="Початковий файл"
        downloadBaseName={manuscript.title || 'manuscript'}
        emptyMessage="Початковий файл до цього рукопису відсутній."
        loadingMessage="Завантаження тексту рукопису..."
      />
    </div>
  );
}
