import { ArrowLeft, Home } from 'lucide-react';
import { Link, useNavigate } from 'react-router';

import { Button } from '@/shared/ui/button';

export function ForbiddenPage() {
  const navigate = useNavigate();

  const handleBack = () => {
    if (window.history.length > 1) void navigate(-1);
    else void navigate('/');
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12 text-center">
      <div className="w-full max-w-md space-y-6">
        <Link to="/" className="inline-flex justify-center">
          <img
            src="/brand-icon-mini.svg"
            alt="UniBook Publisher"
            width={65}
            height={44}
            className="h-11 w-auto object-contain select-none"
          />
        </Link>

        <div className="space-y-3">
          <span className="inline-flex items-center rounded-full border border-border bg-muted px-3.5 py-1 text-xs font-semibold tracking-wider text-accent uppercase">
            Помилка 403
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-primary sm:text-3xl">
            Доступ обмежено
          </h1>
          <p className="text-sm leading-relaxed text-foreground">
            У вашого облікового запису недостатньо прав для перегляду цієї сторінки. Якщо це
            помилка, зверніться до адміністратора видавництва.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <Button asChild variant="accent" className="h-9 rounded-full px-6 text-xs font-medium">
            <Link to="/">
              <Home className="size-3.5" />
              <span>На головну</span>
            </Link>
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={handleBack}
            className="h-9 rounded-full border-input bg-transparent px-6 text-xs font-medium text-foreground hover:bg-muted"
          >
            <ArrowLeft className="size-3.5" />
            <span>Повернутися назад</span>
          </Button>
        </div>
      </div>
    </main>
  );
}
