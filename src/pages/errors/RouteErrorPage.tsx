import { Home, RefreshCw } from 'lucide-react';
import { isRouteErrorResponse, useRouteError } from 'react-router';

import { Button } from '@/shared/ui/button';

export function RouteErrorPage() {
  const error = useRouteError();

  const badgeText = isRouteErrorResponse(error) ? `Помилка ${error.status}` : 'Системна помилка';
  const message = isRouteErrorResponse(error)
    ? error.statusText || 'Помилка обробки маршруту'
    : error instanceof Error
      ? error.message
      : 'Невідома помилка';

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12 text-center">
      <div className="w-full max-w-md space-y-6">
        <a href="/" className="inline-flex justify-center">
          <img
            src="/brand-icon-mini.svg"
            alt="UniBook Publisher"
            width={65}
            height={44}
            className="h-11 w-auto object-contain select-none"
          />
        </a>

        <div className="space-y-3">
          <span className="inline-flex items-center rounded-full border border-border bg-muted px-3.5 py-1 text-xs font-semibold tracking-wider text-accent uppercase">
            {badgeText}
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-primary sm:text-3xl">
            Щось пішло не так
          </h1>
          <p className="text-sm leading-relaxed text-foreground">
            Під час завантаження сторінки виникла непередбачена помилка. Спробуйте оновити її або
            повернутися на головну.
          </p>
        </div>

        {message && (
          <div className="rounded-xl border border-border bg-muted px-4 py-2.5 text-xs wrap-anywhere text-muted-foreground">
            {message}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <Button
            type="button"
            variant="accent"
            onClick={() => window.location.reload()}
            className="h-9 rounded-full px-6 text-xs font-medium"
          >
            <RefreshCw className="size-3.5" />
            <span>Оновити сторінку</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={() => window.location.assign('/')}
            className="h-9 rounded-full border-input bg-transparent px-6 text-xs font-medium text-foreground hover:bg-muted"
          >
            <Home className="size-3.5" />
            <span>На головну</span>
          </Button>
        </div>
      </div>
    </main>
  );
}
