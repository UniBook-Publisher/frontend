import {
  Calculator,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Pencil,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';

import {
  type ContractItem,
  useAllContractsQuery,
  useDeleteContractMutation,
} from '@/entities/contract/api/use-contracts';
import {
  CONTRACT_STATUS_BADGE_CLASSES,
  CONTRACT_STATUS_LABELS,
  type ContractStatus,
  formatCurrencyUah,
  formatRoyaltyPercent,
} from '@/entities/contract/model/contract-helpers';
import { formatManuscriptDate } from '@/entities/manuscript/model/manuscript-helpers';
import { useCurrentUserQuery } from '@/entities/user/api/use-current-user';
import { PayoutSimulatorCard } from '@/pages/manuscript-details/ui/PayoutSimulatorCard';
import { UpdateRoyaltyModal } from '@/pages/manuscript-details/ui/UpdateRoyaltyModal';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';

type StatusFilter = 'ALL' | ContractStatus;

const STATUS_FILTER_TABS: readonly { value: StatusFilter; label: string }[] = [
  { value: 'ALL', label: 'Усі' },
  { value: 'DRAFT', label: 'Чернетки' },
  { value: 'ACTIVE', label: 'Активні' },
  { value: 'TERMINATED', label: 'Розірвані' },
];

export function ContractsPage() {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingContract, setEditingContract] = useState<ContractItem | null>(null);
  const [simulatingContract, setSimulatingContract] = useState<ContractItem | null>(null);

  const { data: currentUser } = useCurrentUserQuery();
  const role = currentUser?.role;
  const isAccountant = role === 'ACCOUNTANT';
  const isAdmin = role === 'ADMIN';

  const { data: contracts = [], isLoading, isError } = useAllContractsQuery();
  const deleteMutation = useDeleteContractMutation();

  const normalizedSearch = searchQuery.trim().toLowerCase();

  const filteredContracts = contracts.filter((item) => {
    const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
    const matchesSearch =
      !normalizedSearch ||
      (item.title ?? '').toLowerCase().includes(normalizedSearch) ||
      (item.contract_id ?? '').toLowerCase().includes(normalizedSearch);

    return matchesStatus && matchesSearch;
  });

  const handleDeleteContract = async (contract: ContractItem) => {
    if (!contract.contract_id || deleteMutation.isPending) return;
    if (
      !window.confirm(
        `Видалити договір для рукопису «${contract.title || 'Без назви'}»? Дію неможливо скасувати.`,
      )
    ) {
      return;
    }

    try {
      await deleteMutation.mutateAsync(contract.contract_id);
      if (simulatingContract?.contract_id === contract.contract_id) {
        setSimulatingContract(null);
      }
      toast.success('Договір видалено');
    } catch (error) {
      const detail =
        error && typeof error === 'object' && 'detail' in error && typeof error.detail === 'string'
          ? error.detail
          : 'Не вдалося видалити договір.';
      toast.error(detail);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-8">
      <div className="mb-7 space-y-1.5">
        <h1 className="text-3xl font-bold tracking-tight text-primary">Авторські договори</h1>
        <p className="text-sm text-foreground">
          Керування умовами роялті, авансовими виплатами та розрахунком гонорарів авторів.
        </p>
      </div>

      {/* Панель фільтрів і пошуку */}
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-2">
          {STATUS_FILTER_TABS.map((tab) => {
            const isActive = statusFilter === tab.value;
            const count =
              tab.value === 'ALL'
                ? contracts.length
                : contracts.filter((c) => c.status === tab.value).length;

            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => setStatusFilter(tab.value)}
                className={cn(
                  'inline-flex h-8 items-center gap-1.5 rounded-full border px-4 text-xs font-medium transition-colors',
                  isActive
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-background text-foreground hover:border-primary/60',
                )}
              >
                <span>{tab.label}</span>
                <span
                  className={cn(
                    'text-[11px] tabular-nums',
                    isActive ? 'text-primary-foreground/80' : 'text-muted-foreground',
                  )}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Пошук за назвою рукопису..."
            className="h-9 w-full rounded-full border border-input bg-background pr-3.5 pl-8.5 text-xs text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:outline-none"
          />
        </div>
      </div>

      {/* Список договорів */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-24 animate-pulse rounded-xl border border-border bg-muted/60"
            />
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-destructive/40 bg-muted p-6 text-sm text-destructive">
          Не вдалося завантажити список договорів. Спробуйте оновити сторінку.
        </div>
      ) : filteredContracts.length === 0 ? (
        <div className="rounded-xl border border-border/70 bg-background px-6 py-12 text-center">
          <FileText className="mx-auto mb-2.5 size-6 text-muted-foreground opacity-70" />
          <p className="text-sm font-medium text-primary">Договорів не знайдено</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Спробуйте змінити фільтр статусу або пошуковий запит.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredContracts.map((contract, index) => {
            const status = contract.status ?? 'DRAFT';
            const canEditRoyalty = isAccountant && status === 'DRAFT';
            const canDelete = isAdmin && status !== 'ACTIVE';

            return (
              <article
                key={contract.contract_id ?? `contract-${index}`}
                className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-background p-5 transition-colors hover:border-primary/40 lg:flex-row lg:items-center"
              >
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    {contract.manuscript_id ? (
                      <Link
                        to={`/manuscripts/${contract.manuscript_id}?tab=contract`}
                        className="inline-flex items-center gap-1.5 text-base font-bold text-primary transition-colors hover:text-accent hover:underline"
                      >
                        <span>{contract.title || 'Без назви'}</span>
                        <ExternalLink className="size-3.5 shrink-0" />
                      </Link>
                    ) : (
                      <h2 className="text-base font-bold text-primary">
                        {contract.title || 'Без назви'}
                      </h2>
                    )}

                    <span
                      className={cn(
                        'inline-flex h-6 items-center rounded-full border px-3 text-[11px] font-medium',
                        CONTRACT_STATUS_BADGE_CLASSES[status],
                      )}
                    >
                      {CONTRACT_STATUS_LABELS[status]}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted-foreground">
                    <span>
                      Роялті:{' '}
                      <strong className="font-semibold text-primary tabular-nums">
                        {formatRoyaltyPercent(contract.royalty_percent)}
                      </strong>
                    </span>

                    <span>
                      Аванс:{' '}
                      <strong className="font-semibold text-primary tabular-nums">
                        {formatCurrencyUah(contract.advance_payment)}
                      </strong>
                    </span>

                    <span className="inline-flex items-center gap-1">
                      {contract.author_confirmed_at ? (
                        <>
                          <CheckCircle2 className="size-3.5 text-emerald-700" />
                          <span className="text-emerald-800">
                            Підтверджено {formatManuscriptDate(contract.author_confirmed_at)}
                          </span>
                        </>
                      ) : (
                        <>
                          <Clock className="size-3.5 text-accent" />
                          <span className="text-accent">Очікує підтвердження автора</span>
                        </>
                      )}
                    </span>

                    {contract.created_at && (
                      <span className="tabular-nums">
                        Створено: {formatManuscriptDate(contract.created_at)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Кнопки дій */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setSimulatingContract(contract)}
                    className="h-8 rounded-full px-4 text-xs"
                  >
                    <Calculator className="size-3.5" />
                    <span>Симулятор</span>
                  </Button>

                  {canEditRoyalty && (
                    <Button
                      type="button"
                      variant="accent"
                      size="sm"
                      onClick={() => setEditingContract(contract)}
                      className="h-8 rounded-full px-4 text-xs font-semibold"
                    >
                      <Pencil className="size-3.5" />
                      <span>Умови</span>
                    </Button>
                  )}

                  {canDelete && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={deleteMutation.isPending}
                      onClick={() => void handleDeleteContract(contract)}
                      aria-label="Видалити договір"
                      className="h-8 rounded-full border-destructive/50 px-3 text-xs text-destructive hover:bg-destructive/10"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Модальне вікно редагування роялті та авансу */}
      {editingContract && (
        <UpdateRoyaltyModal contract={editingContract} onClose={() => setEditingContract(null)} />
      )}

      {/* Модальне вікно симулятора виплат */}
      {simulatingContract && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Закрити"
            onClick={() => setSimulatingContract(null)}
            className="fixed inset-0 cursor-default bg-black/45"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Симулятор виплати роялті"
            className="relative z-10 max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-border bg-background p-4 shadow-xl sm:p-6"
          >
            <div className="mb-3 flex items-center justify-between gap-3 px-1">
              <p className="text-xs font-semibold text-primary">
                Договір: {simulatingContract.title || 'Без назви'}
              </p>

              <button
                type="button"
                onClick={() => setSimulatingContract(null)}
                aria-label="Закрити"
                className="inline-flex size-8 items-center justify-center rounded-md text-foreground transition-colors hover:bg-muted"
              >
                <X className="size-4" />
              </button>
            </div>

            <PayoutSimulatorCard contract={simulatingContract} />
          </div>
        </div>
      )}
    </div>
  );
}
