import { formatUserLocale, ROLE_LABELS } from '@/entities/user/model/user-helpers';
import { UserAvatar } from '@/entities/user/ui/UserAvatar';
import type { components } from '@/shared/api/schema';

type UserProfileCardProps = {
  user: components['schemas']['UserResponse'];
};

export function UserProfileCard({ user }: UserProfileCardProps) {
  return (
    <section className="rounded-2xl border border-input bg-transparent p-6 sm:p-8">
      {/* Аватар, ім'я, роль та локалізація */}
      <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-center">
        <UserAvatar
          userId={user.user_id}
          displayName={user.display_name}
          avatarUrl={user.avatar_url}
          size="lg"
          className="size-24 text-2xl sm:size-28 sm:text-3xl"
        />

        <div className="min-w-0 flex-1 space-y-4">
          <div className="flex min-h-8 flex-wrap items-center gap-2.5">
            <h2 className="min-w-0 text-xl leading-snug font-bold wrap-anywhere text-primary">
              {user.display_name || 'Користувач'}
            </h2>
            {user.role && (
              <span className="inline-flex h-6 shrink-0 items-center rounded-full border border-primary/20 bg-muted px-3 text-xs font-semibold text-primary">
                {ROLE_LABELS[user.role]}
              </span>
            )}
          </div>

          <div>
            <p className="text-xs leading-4 text-muted-foreground">Локалізація інтерфейсу</p>
            <p className="mt-1 text-sm leading-5 font-medium text-primary">
              {formatUserLocale(user.preferred_locale)}
            </p>
          </div>
        </div>
      </div>

      <hr className="my-6 border-input" />

      {/* Біографія */}
      <div>
        <h3 className="text-base leading-none font-bold text-primary">Про користувача</h3>
        <div className="mt-2.5">
          {user.bio ? (
            <p className="text-sm leading-relaxed wrap-anywhere whitespace-pre-line text-foreground">
              {user.bio}
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              Користувач ще не додав інформацію про себе.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
