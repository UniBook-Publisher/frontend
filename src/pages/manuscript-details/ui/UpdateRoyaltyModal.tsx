import { Loader2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

import {
  type ContractItem,
  useUpdateContractRoyaltyMutation,
} from '@/entities/contract/api/use-contracts';
import { Button } from '@/shared/ui/button';

type UpdateRoyaltyModalProps = {
  contract: ContractItem;
  onClose: () => void;
};

function getUpdateRoyaltyErrorMessage(error: unknown): string {
  if (error && typeof error === 'object') {
    const status = 'status' in error ? Number(error.status) : undefined;
    const detail =
      'detail' in error && typeof error.detail === 'string' && error.detail.trim()
        ? error.detail
        : undefined;

    if (status === 400) {
      return detail ?? 'Перевірте коректність введених значень роялті, авансу та причини.';
    }
    if (status === 403) {
      return detail ?? 'Змінювати умови договору може лише бухгалтер.';
    }
    if (status === 422) {
      return detail ?? 'Оновлювати умови можна лише для договору в статусі «Чернетка».';
    }
    if (detail) {
      return detail;
    }
  }

  return 'Не вдалося оновити умови договору. Спробуйте ще раз.';
}

export function UpdateRoyaltyModal({ contract, onClose }: UpdateRoyaltyModalProps) {
  const [royaltyPercent, setRoyaltyPercent] = useState(String(contract.royalty_percent ?? 0));
  const [advancePayment, setAdvancePayment] = useState(String(contract.advance_payment ?? 0));
  const [reason, setReason] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const updateMutation = useUpdateContractRoyaltyMutation();

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !updateMutation.isPending) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, updateMutation.isPending]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!contract.contract_id || updateMutation.isPending) return;

    const parsedRoyalty = Number(royaltyPercent.replace(',', '.'));
    const parsedAdvance = Number(advancePayment.replace(',', '.'));
    const trimmedReason = reason.trim();

    if (!Number.isFinite(parsedRoyalty) || parsedRoyalty < 0 || parsedRoyalty > 100) {
      setValidationError('Ставка роялті повинна бути числом від 0 до 100%.');
      return;
    }

    if (!Number.isFinite(parsedAdvance) || parsedAdvance < 0) {
      setValidationError('Авансовий платіж не може бути від’ємним.');
      return;
    }

    if (!trimmedReason) {
      setValidationError('Вкажіть причину зміни умов для фінансового журналу.');
      return;
    }

    setValidationError(null);

    try {
      await updateMutation.mutateAsync({
        contractId: contract.contract_id,
        data: {
          newRoyaltyPercent: parsedRoyalty,
          newAdvance: parsedAdvance,
          reason: trimmedReason,
        },
      });
      toast.success('Умови договору оновлено');
      onClose();
    } catch (error) {
      toast.error(getUpdateRoyaltyErrorMessage(error));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Закрити"
        disabled={updateMutation.isPending}
        onClick={onClose}
        className="fixed inset-0 cursor-default bg-black/45"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="update-royalty-modal-title"
        className="relative z-10 w-full max-w-lg rounded-2xl border border-border bg-background p-6 shadow-xl sm:p-8"
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 id="update-royalty-modal-title" className="text-xl font-bold text-primary">
              Змінити умови договору
            </h2>
            {contract.title && (
              <p className="mt-1 text-xs text-muted-foreground">{contract.title}</p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={updateMutation.isPending}
            aria-label="Закрити"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-foreground transition-colors hover:bg-muted disabled:opacity-50"
          >
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="contract-royalty-percent-input"
                className="block text-xs font-medium text-foreground"
              >
                Ставка роялті (%)
              </label>
              <input
                id="contract-royalty-percent-input"
                type="number"
                min={0}
                max={100}
                step="0.1"
                required
                disabled={updateMutation.isPending}
                value={royaltyPercent}
                onChange={(event) => setRoyaltyPercent(event.target.value)}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs text-foreground focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="contract-advance-input"
                className="block text-xs font-medium text-foreground"
              >
                Авансовий платіж (грн)
              </label>
              <input
                id="contract-advance-input"
                type="number"
                min={0}
                step="100"
                required
                disabled={updateMutation.isPending}
                value={advancePayment}
                onChange={(event) => setAdvancePayment(event.target.value)}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs text-foreground focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="contract-royalty-reason-input"
              className="block text-xs font-medium text-foreground"
            >
              Причина зміни умов
            </label>
            <textarea
              id="contract-royalty-reason-input"
              rows={3}
              required
              disabled={updateMutation.isPending}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Наприклад: Погоджено індивідуальну ставку роялті та аванс із автором"
              className="w-full rounded-md border border-input bg-background p-3 text-xs text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:outline-none"
            />
          </div>

          {contract.author_confirmed_at && (
            <p className="rounded-lg border border-amber-600/40 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-900">
              Увага: автор уже підтвердив поточну версію договору. Після збереження змін
              підтвердження буде скинуто.
            </p>
          )}

          {validationError && (
            <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3.5 py-2 text-xs text-destructive">
              {validationError}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={updateMutation.isPending}
              onClick={onClose}
              className="h-9 rounded-full px-5 text-xs"
            >
              Скасувати
            </Button>

            <Button
              type="submit"
              variant="accent"
              disabled={updateMutation.isPending}
              className="h-9 rounded-full px-6 text-xs font-semibold"
            >
              {updateMutation.isPending ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  <span>Збереження...</span>
                </>
              ) : (
                'Зберегти умови'
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
