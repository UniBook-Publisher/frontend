import { Bell } from 'lucide-react';
import { Link, NavLink } from 'react-router';

import { useUnreadNotificationsCountQuery } from '@/entities/notification/api/use-unread-count';
import { useCurrentUserQuery } from '@/entities/user/api/use-current-user';
import type { UserRole } from '@/entities/user/model/user-helpers';
import { UserAvatar } from '@/entities/user/ui/UserAvatar';
import { cn } from '@/shared/lib/utils';

type NavItem = {
  label: string;
  to: string;
};

const NAV_BY_ROLE: Record<UserRole, NavItem[]> = {
  AUTHOR: [{ label: 'Мої рукописи', to: '/manuscripts' }],
  EDITOR: [{ label: 'Призначені рукописи', to: '/manuscripts' }],
  DESIGNER: [
    { label: 'Призначені рукописи', to: '/manuscripts' },
    { label: 'AI-перевірка', to: '/covers/ai-analysis' },
  ],
  CHIEF_EDITOR: [
    { label: 'Рукописи', to: '/manuscripts' },
    { label: 'Команда', to: '/users' },
    { label: 'AI-перевірка', to: '/covers/ai-analysis' },
  ],
  ACCOUNTANT: [{ label: 'Договори', to: '/contracts' }],
  ADMIN: [
    { label: 'Рукописи', to: '/manuscripts' },
    { label: 'Договори', to: '/contracts' },
    { label: 'Користувачі', to: '/users' },
    { label: 'Жанри', to: '/genres' },
    { label: 'AI-перевірка', to: '/covers/ai-analysis' },
  ],
};

export function Header() {
  const { data: user } = useCurrentUserQuery();
  const { data: unreadCount = 0 } = useUnreadNotificationsCountQuery();

  const navItems = user?.role ? NAV_BY_ROLE[user.role] : NAV_BY_ROLE.AUTHOR;

  return (
    <header className="border-b border-border sticky top-0 z-30 bg-background/95 backdrop-blur-xs">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-8">
        {/* Ліва частина: логотип */}
        <Link
          to="/"
          className="flex items-center gap-2.5 text-primary transition-opacity hover:opacity-90"
        >
          <img
            src="/brand-icon-mini.svg"
            alt="UniBook"
            width={65}
            height={44}
            className="h-9 w-auto object-contain select-none"
          />
          <span className="text-xl font-bold tracking-tight">UniBook</span>
        </Link>

        {/* Центральна навігація */}
        <nav aria-label="Головна навігація" className="flex items-center gap-6">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  'text-sm font-medium transition-colors',
                  isActive ? 'font-semibold text-primary' : 'text-primary/80 hover:text-primary',
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Права частина: сповіщення та аватар профілю */}
        <div className="flex items-center gap-4">
          <Link
            to="/notifications"
            aria-label={unreadCount > 0 ? `Сповіщення (${unreadCount} непрочитаних)` : 'Сповіщення'}
            className="relative flex size-9 items-center justify-center rounded-full text-primary transition-colors hover:bg-muted"
          >
            <Bell className="size-5 stroke-[1.75]" />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] leading-none font-bold text-accent-foreground">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </Link>

          <Link
            to="/profile"
            aria-label="Мій профіль"
            className="rounded-full transition-transform hover:scale-105 focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:outline-none"
          >
            <UserAvatar
              userId={user?.user_id}
              displayName={user?.display_name}
              email={user?.email}
              avatarUrl={user?.avatar_url}
              size="sm"
            />
          </Link>
        </div>
      </div>
    </header>
  );
}
