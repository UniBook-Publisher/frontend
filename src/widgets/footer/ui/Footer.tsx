import { Link } from 'react-router';

export function Footer() {
  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-8">
        <Link to="/" className="text-lg font-bold tracking-tight text-primary">
          UniBook
        </Link>
        <p className="text-xs font-medium text-primary">@Заліковий проєкт 2026</p>
      </div>
    </footer>
  );
}
