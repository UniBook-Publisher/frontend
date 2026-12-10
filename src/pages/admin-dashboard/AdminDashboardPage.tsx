import {
  BookOpen,
  CheckCircle2,
  Clock,
  FileText,
  Layers,
  MessageSquare,
  Tags,
  Users,
  Wallet,
} from 'lucide-react';
import { Link } from 'react-router';

import {
  CONTRACT_STATUS_BADGE_CLASSES,
  CONTRACT_STATUS_LABELS,
  formatCurrencyUah,
  formatRoyaltyPercent,
} from '@/entities/contract/model/contract-helpers';
import {
  formatManuscriptDate,
  type ManuscriptStatus,
} from '@/entities/manuscript/model/manuscript-helpers';
import { ManuscriptStatusBadge } from '@/entities/manuscript/ui/ManuscriptStatusBadge';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';

import { useAdminDashboard } from './api/use-admin-dashboard';

const PIPELINE_STATUSES: ManuscriptStatus[] = [
  'SUBMITTED',
  'POSTPONED',
  'IN_PROGRESS',
  'TEXT_APPROVED',
  'IN_DESIGN',
  'PUBLISHED',
  'REJECTED',
];

export function AdminDashboardPage() {
  const { data, isLoading, isError } = useAdminDashboard();

  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-8">
        <div className="mb-7 space-y-2">
          <div className="bg-muted h-9 w-64 animate-pulse rounded-lg" />
          <div className="bg-muted h-4 w-96 animate-pulse rounded" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="border-border bg-muted h-28 animate-pulse rounded-xl border" />
          ))}
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-8">
        <div className="border-destructive/30 bg-destructive/5 text-destructive rounded-xl border p-6 text-sm">
          Не вдалося завантажити статистику дашборду. Спробуйте оновити сторінку.
        </div>
      </div>
    );
  }

  const production = data.production;
  const finance = data.finance;
  const users = data.users;

  const statusCountMap: Record<ManuscriptStatus, number> = {
    SUBMITTED: production?.submitted ?? 0,
    POSTPONED: production?.postponed ?? 0,
    IN_PROGRESS: production?.inProgress ?? 0,
    TEXT_APPROVED: production?.textApproved ?? 0,
    IN_DESIGN: production?.inDesign ?? 0,
    PUBLISHED: production?.published ?? 0,
    REJECTED: production?.rejected ?? 0,
  };

  const totalManuscripts = production?.totalManuscripts ?? 0;
  const maxGenreCount = Math.max(...(production?.topGenres?.map((g) => g.count ?? 0) ?? [0]), 1);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-8">
      {/* Заголовок та швидка навігація */}
      <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight text-primary">Панель адміністратора</h1>
          <p className="text-xs text-muted-foreground">
            Зведена аналітика редакційного виробництва, фінансових договорів та команди видавництва
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            asChild
            variant="accent"
            size="sm"
            className="h-9 rounded-full px-5 text-xs font-medium"
          >
            <Link to="/manuscripts">Рукописи</Link>
          </Button>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-9 rounded-full px-4 text-xs font-medium"
          >
            <Link to="/contracts">Контракти</Link>
          </Button>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-9 rounded-full px-4 text-xs font-medium"
          >
            <Link to="/users">Користувачі</Link>
          </Button>
        </div>
      </div>

      {/* Ключові метрики */}
      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Рукописи"
          value={totalManuscripts}
          subtitle={`${production?.inProgress ?? 0} у роботі · ${production?.published ?? 0} опубліковано`}
          icon={<BookOpen className="size-4 text-primary" />}
        />
        <KpiCard
          title="Редактура"
          value={`${production?.totalChapters ?? 0} розд.`}
          subtitle={`${production?.totalRevisions ?? 0} ревізій · ${production?.openThreads ?? 0} відкр. тредів`}
          icon={<MessageSquare className="size-4 text-amber-600" />}
        />
        <KpiCard
          title="Авансовий фонд"
          value={formatCurrencyUah(finance?.totalAdvancePayments)}
          subtitle={`${finance?.activeContracts ?? 0} активних · сер. ${formatRoyaltyPercent(finance?.averageRoyaltyPercent)}`}
          icon={<Wallet className="size-4 text-emerald-600" />}
        />
        <KpiCard
          title="Користувачі"
          value={users?.totalUsers ?? 0}
          subtitle={`${users?.authors ?? 0} авторів · ${(users?.totalUsers ?? 0) - (users?.authors ?? 0)} персоналу`}
          icon={<Users className="size-4 text-indigo-600" />}
        />
      </div>

      {/* Воронка статусів + Топ жанрів / Команда */}
      <div className="mb-8 grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <section className="rounded-xl border border-border bg-muted px-5 py-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers className="size-4 text-primary" />
              <h2 className="text-sm font-semibold text-primary">Воронка виробництва</h2>
            </div>
            <span className="text-xs text-muted-foreground">Усього: {totalManuscripts}</span>
          </div>

          <div className="space-y-3">
            {PIPELINE_STATUSES.map((status) => {
              const count = statusCountMap[status];
              const percent =
                totalManuscripts > 0 ? Math.round((count / totalManuscripts) * 100) : 0;

              return (
                <div key={status} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <ManuscriptStatusBadge status={status} />
                    <span className="text-xs font-medium text-foreground">
                      {count}{' '}
                      <span className="text-muted-foreground font-normal">({percent}%)</span>
                    </span>
                  </div>
                  <div className="bg-background h-1.5 w-full overflow-hidden rounded-full">
                    <div
                      className="bg-primary/75 h-full rounded-full transition-all"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <div className="space-y-6">
          <section className="rounded-xl border border-border bg-muted px-5 py-5">
            <div className="mb-4 flex items-center gap-2">
              <Tags className="size-4 text-primary" />
              <h2 className="text-sm font-semibold text-primary">Топ жанрів</h2>
            </div>

            {production?.topGenres && production.topGenres.length > 0 ? (
              <div className="space-y-3">
                {production.topGenres.map((genre) => {
                  const count = genre.count ?? 0;
                  const width = Math.round((count / maxGenreCount) * 100);
                  return (
                    <div key={genre.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-foreground">{genre.name}</span>
                        <span className="text-muted-foreground">{count}</span>
                      </div>
                      <div className="bg-background h-1.5 w-full overflow-hidden rounded-full">
                        <div
                          className="bg-accent h-full rounded-full"
                          style={{ width: `${width}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">Ще немає рукописів із жанрами.</p>
            )}
          </section>

          <section className="rounded-xl border border-border bg-muted px-5 py-5">
            <div className="mb-3 flex items-center gap-2">
              <Users className="size-4 text-primary" />
              <h2 className="text-sm font-semibold text-primary">Склад платформи</h2>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <RoleStat label="Автори" count={users?.authors ?? 0} />
              <RoleStat label="Редактори" count={users?.editors ?? 0} />
              <RoleStat label="Гол. редактори" count={users?.chiefEditors ?? 0} />
              <RoleStat label="Дизайнери" count={users?.designers ?? 0} />
              <RoleStat label="Бухгалтери" count={users?.accountants ?? 0} />
              <RoleStat label="Адміністратори" count={users?.admins ?? 0} />
            </div>
          </section>
        </div>
      </div>

      {/* Останні рукописи та контракти */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-primary">Останні подані рукописи</h2>
            <Link to="/manuscripts" className="text-xs text-muted-foreground hover:text-primary">
              Усі рукописи →
            </Link>
          </div>

          {production?.recentManuscripts && production.recentManuscripts.length > 0 ? (
            <div className="space-y-2.5">
              {production.recentManuscripts.map((item) => (
                <Link
                  key={item.manuscriptId}
                  to={`/manuscripts/${item.manuscriptId}`}
                  className="group flex items-center justify-between gap-3 rounded-xl border border-border bg-muted px-4 py-3 transition-colors hover:border-primary/50 hover:bg-card/80"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="truncate text-sm font-medium text-foreground group-hover:text-primary">
                      {item.title || 'Без назви'}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Подано: {formatManuscriptDate(item.submittedAt)}
                    </p>
                  </div>
                  <ManuscriptStatusBadge status={item.status} />
                </Link>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-border bg-muted px-4 py-6 text-center text-xs text-muted-foreground">
              Поки що немає поданих рукописів.
            </div>
          )}
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileText className="size-4 text-primary" />
              <h2 className="text-sm font-semibold text-primary">Останні договори</h2>
            </div>
            <Link to="/contracts" className="text-xs text-muted-foreground hover:text-primary">
              Усі договори →
            </Link>
          </div>

          {finance?.recentContracts && finance.recentContracts.length > 0 ? (
            <div className="space-y-2.5">
              {finance.recentContracts.map((contract) => {
                const status = contract.status ?? 'DRAFT';
                return (
                  <Link
                    key={contract.contractId}
                    to={`/manuscripts/${contract.manuscriptId}`}
                    className="group flex items-center justify-between gap-3 rounded-xl border border-border bg-muted px-4 py-3 transition-colors hover:border-primary/50 hover:bg-card/80"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="truncate text-sm font-medium text-foreground group-hover:text-primary">
                        {contract.title || 'Без назви'}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <span>{formatRoyaltyPercent(contract.royaltyPercent)}</span>
                        <span>·</span>
                        <span>Аванс {formatCurrencyUah(contract.advancePayment)}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          {contract.authorConfirmed ? (
                            <>
                              <CheckCircle2 className="size-3 text-emerald-600" />
                              Підтверджено
                            </>
                          ) : (
                            <>
                              <Clock className="size-3 text-amber-600" />
                              Очікує автора
                            </>
                          )}
                        </span>
                      </div>
                    </div>
                    <span
                      className={cn(
                        'shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium',
                        CONTRACT_STATUS_BADGE_CLASSES[status],
                      )}
                    >
                      {CONTRACT_STATUS_LABELS[status]}
                    </span>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl border border-border bg-muted px-4 py-6 text-center text-xs text-muted-foreground">
              Поки що немає укладених договорів.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function KpiCard({
  title,
  value,
  subtitle,
  icon,
}: {
  title: string;
  value: string | number;
  subtitle: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-border bg-muted px-5 py-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">{title}</span>
        {icon}
      </div>
      <div className="mt-2 text-2xl font-bold tracking-tight text-primary">{value}</div>
      <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>
    </div>
  );
}

function RoleStat({ label, count }: { label: string; count: number }) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-border bg-background px-3 py-1.5">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-semibold text-foreground">{count}</span>
    </div>
  );
}
