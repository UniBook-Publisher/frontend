import { CheckCircle2, FileText, Loader2, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import {
  useConfirmContractMutation,
  useContractByManuscriptQuery,
  useDeleteContractMutation,
} from '@/entities/contract/api/use-contracts';
import {
  CONTRACT_STATUS_BADGE_CLASSES,
  CONTRACT_STATUS_LABELS,
  formatCurrencyUah,
  formatRoyaltyPercent,
} from '@/entities/contract/model/contract-helpers';
import type { ManuscriptItem } from '@/entities/manuscript/api/use-manuscripts';
import {
  formatManuscriptDate,
  formatManuscriptDateTime,
} from '@/entities/manuscript/model/manuscript-helpers';
import type { UserRole } from '@/entities/user/model/user-helpers';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';

import { PayoutSimulatorCard } from './PayoutSimulatorCard';
import { UpdateRoyaltyModal } from './UpdateRoyaltyModal';

type ManuscriptContractTabProps = {
  manuscript: ManuscriptItem;
  userRole?: UserRole;
  currentUserId?: string;
};

function getContractErrorMessage(error: unknown): string {
  if (error && typeof error === 'object') {
    const status = 'status' in error ? Number(error.status) : undefined;
    const detail =
      'detail' in error && typeof error.detail === 'string' && error.detail.trim()
        ? error.detail
        : undefined;

    if (status === 403) {
      return detail ?? 'У вас немає доступу до перегляду договору цього рукопису.';
    }
    if (detail) {
      return detail;
    }
  }

  return 'Не вдалося завантажити інформацію про договір. Спробуйте оновити сторінку.';
}

function getActionErrorMessage(error: unknown, fallback: string): string {
  if (error && typeof error === 'object' && 'detail' in error && typeof error.detail === 'string') {
    return error.detail || fallback;
  }
  return fallback;
}

export function ManuscriptContractTab({
  manuscript,
  userRole,
  currentUserId,
}: ManuscriptContractTabProps) {
  const manuscriptId = manuscript.manuscript_id ?? '';
  const [isRoyaltyModalOpen, setIsRoyaltyModalOpen] = useState(false);

  const {
    data: contract,
    isLoading,
    isError,
    error,
  } = useContractByManuscriptQuery(manuscriptId, Boolean(manuscriptId));

  const confirmMutation = useConfirmContractMutation();
  const deleteMutation = useDeleteContractMutation();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((item) => (
            <div
              key={item}
              className="h-22 animate-pulse rounded-xl border border-border bg-muted/60"
            />
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-xl border border-border bg-muted/60" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-xl border border-destructive/40 bg-muted p-6 text-sm text-destructive">
        {getContractErrorMessage(error)}
      </div>
    );
  }

  if (!contract) {
    return (
      <div className="rounded-xl border border-border/70 bg-background px-6 py-12 text-center">
        <FileText className="mx-auto mb-2.5 size-6 text-muted-foreground opacity-70" />
        <p className="text-sm font-medium text-primary">Договір ще не сформовано</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Авторський договір створюється автоматично після схвалення рукопису головним редактором.
        </p>
      </div>
    );
  }

  const status = contract.status ?? 'DRAFT';
  const isDraft = status === 'DRAFT';
  const isOwnerAuthor =
    userRole === 'AUTHOR' && Boolean(currentUserId && contract.author_id === currentUserId);
  const canConfirm = isOwnerAuthor && isDraft && !contract.author_confirmed_at;
  const canEditRoyalty = userRole === 'ACCOUNTANT' && isDraft;
  const canDelete = userRole === 'ADMIN' && status !== 'ACTIVE';

  const handleConfirmContract = async () => {
    if (!contract.contract_id || confirmMutation.isPending) return;

    try {
      await confirmMutation.mutateAsync(contract.contract_id);
      toast.success('Умови авторського договору підтверджено');
    } catch (err) {
      toast.error(getActionErrorMessage(err, 'Не вдалося підтвердити договір.'));
    }
  };

  const handleDeleteContract = async () => {
    if (!contract.contract_id || deleteMutation.isPending) return;
    if (!window.confirm('Видалити цей договір? Дію неможливо скасувати.')) return;

    try {
      await deleteMutation.mutateAsync(contract.contract_id);
      toast.success('Договір видалено');
    } catch (err) {
      toast.error(getActionErrorMessage(err, 'Не вдалося видалити договір.'));
    }
  };

  return (
    <div className="space-y-6">
      {/* Заголовок секції та статус договору */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-bold text-primary">Умови авторського договору</h2>

        <div className="flex flex-wrap items-center gap-2.5">
          {canEditRoyalty && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsRoyaltyModalOpen(true)}
              className="h-8 rounded-full px-4 text-xs"
            >
              <Pencil className="size-3.5" />
              <span>Змінити умови</span>
            </Button>
          )}

          {canDelete && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={deleteMutation.isPending}
              onClick={() => void handleDeleteContract()}
              className="h-8 rounded-full border-destructive/50 px-4 text-xs text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="size-3.5" />
              <span>Видалити</span>
            </Button>
          )}

          <span
            className={cn(
              'inline-flex h-7 items-center rounded-full border px-4 text-xs font-medium',
              CONTRACT_STATUS_BADGE_CLASSES[status],
            )}
          >
            {CONTRACT_STATUS_LABELS[status]}
          </span>
        </div>
      </div>

      {/* 4 картки ключових параметрів */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-border bg-muted/65 px-5 py-4">
          <p className="text-[11px] text-muted-foreground">Ставка роялті</p>
          <p className="mt-1.5 text-lg font-bold text-primary tabular-nums">
            {formatRoyaltyPercent(contract.royalty_percent)}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-muted/65 px-5 py-4">
          <p className="text-[11px] text-muted-foreground">Авансовий платіж</p>
          <p className="mt-1.5 text-lg font-bold text-primary tabular-nums">
            {formatCurrencyUah(contract.advance_payment)}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-muted/65 px-5 py-4">
          <p className="text-[11px] text-muted-foreground">Підтвердження автора</p>
          {contract.author_confirmed_at ? (
            <div className="mt-1.5 flex items-center gap-1.5 text-emerald-700">
              <CheckCircle2 className="size-4 shrink-0" />
              <span className="text-sm font-bold tabular-nums">
                {formatManuscriptDate(contract.author_confirmed_at)}
              </span>
            </div>
          ) : (
            <p className="mt-1.5 text-base font-bold text-accent">Не підтверджено</p>
          )}
        </div>

        <div className="rounded-xl border border-border bg-muted/65 px-5 py-4">
          <p className="text-[11px] text-muted-foreground">Створено</p>
          <p className="mt-1.5 text-lg font-bold text-primary tabular-nums">
            {formatManuscriptDate(contract.created_at) || '—'}
          </p>
        </div>
      </div>

      {/* Блок підтвердження умов договору для автора */}
      {canConfirm && (
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <p className="max-w-2xl text-[11px] leading-relaxed text-muted-foreground">
            Підтверджуючи контракт, Ви погоджуєтесь із поточною ставкою роялті та розміром авансу.
            Якщо бухгалтер згодом оновить умови, підтвердження скинеться і знадобиться повторне
            погодження.
          </p>

          <Button
            type="button"
            variant="accent"
            disabled={confirmMutation.isPending}
            onClick={() => void handleConfirmContract()}
            className="h-9 shrink-0 rounded-full px-6 text-xs font-semibold"
          >
            {confirmMutation.isPending ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                <span>Підтвердження...</span>
              </>
            ) : (
              'Підтвердити умови контракту'
            )}
          </Button>
        </div>
      )}

      {contract.author_confirmed_at && isDraft && (
        <p className="text-xs text-muted-foreground">
          Умови договору підтверджено автором{' '}
          <span className="font-medium text-primary">
            {formatManuscriptDateTime(contract.author_confirmed_at)}
          </span>
          . Договір набуде статусу «Активний» після публікації книги.
        </p>
      )}

      {/* Симулятор виплати роялті */}
      <PayoutSimulatorCard contract={contract} />

      {isRoyaltyModalOpen && (
        <UpdateRoyaltyModal contract={contract} onClose={() => setIsRoyaltyModalOpen(false)} />
      )}
    </div>
  );
}
