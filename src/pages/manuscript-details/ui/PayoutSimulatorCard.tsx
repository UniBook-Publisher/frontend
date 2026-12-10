import { useEffect, useState } from 'react';

import { type ContractItem, usePayoutSimulationQuery } from '@/entities/contract/api/use-contracts';
import {
  formatMoneyAmount,
  ROYALTY_STRATEGY_OPTIONS,
  type RoyaltyStrategyType,
} from '@/entities/contract/model/contract-helpers';
import { cn } from '@/shared/lib/utils';

type PayoutSimulatorCardProps = {
  contract: ContractItem;
};

const DEFAULT_SALES_AMOUNT = 25000;

export function PayoutSimulatorCard({ contract }: PayoutSimulatorCardProps) {
  const [salesInput, setSalesInput] = useState('');
  const [debouncedSales, setDebouncedSales] = useState<number>(DEFAULT_SALES_AMOUNT);
  const [strategy, setStrategy] = useState<RoyaltyStrategyType>('FLAT_RATE');

  const trimmedInput = salesInput.trim();
  const parsedInput = trimmedInput
    ? Number(trimmedInput.replace(/\s+/g, '').replace(',', '.'))
    : Number.NaN;
  const targetSalesAmount =
    trimmedInput === ''
      ? DEFAULT_SALES_AMOUNT
      : Number.isFinite(parsedInput) && parsedInput > 0
        ? parsedInput
        : 0;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSales(targetSalesAmount);
    }, 250);

    return () => window.clearTimeout(timer);
  }, [targetSalesAmount]);

  const {
    data: simulation,
    isFetching,
    isError,
  } = usePayoutSimulationQuery(
    contract.contract_id,
    debouncedSales,
    strategy,
    Boolean(contract.contract_id) && debouncedSales > 0,
  );

  const royaltyPercent = contract.royalty_percent ?? 0;
  const advancePayment = contract.advance_payment ?? 0;

  const displayedSales = simulation?.sales_amount ?? debouncedSales;
  const displayedRoyalty =
    debouncedSales > 0
      ? (simulation?.calculated_royalty ?? (displayedSales * royaltyPercent) / 100)
      : 0;
  const displayedAdvance = simulation?.advance_payment ?? advancePayment;
  const displayedTotal =
    debouncedSales > 0 ? (simulation?.total_payout ?? displayedRoyalty + displayedAdvance) : 0;

  const radioGroupName = `royalty-strategy-${contract.contract_id ?? 'default'}`;

  return (
    <section className="rounded-xl border border-border bg-background p-6">
      <div className="mb-5 space-y-1">
        <h3 className="text-base font-bold text-primary">Симулятор виплати роялті</h3>
        <p className="text-xs text-muted-foreground">
          Попередній розрахунок очікуваного доходу за умовами договору.
        </p>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        {/* Ліва колонка: сума продажів та стратегія */}
        <div className="space-y-4">
          <div className="space-y-1.5">
            <div className="relative flex items-center">
              <input
                id="royalty-simulator-sales-input"
                type="number"
                min={0}
                step="100"
                inputMode="decimal"
                value={salesInput}
                onChange={(event) => setSalesInput(event.target.value)}
                placeholder="Введіть очікувану суму продажів"
                aria-label="Очікувана сума продажів"
                className="h-10 w-full rounded-md border border-input bg-background pr-12 pl-3.5 text-xs text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:outline-none"
              />
              <span className="pointer-events-none absolute right-3.5 text-xs font-medium text-foreground">
                грн
              </span>
            </div>

            <p className="text-[11px] text-muted-foreground">Очікувана сума продажів</p>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-primary">Стратегія розрахунку</p>

            <div role="radiogroup" aria-label="Стратегія розрахунку роялті" className="space-y-2.5">
              {ROYALTY_STRATEGY_OPTIONS.map((option) => {
                const isSelected = strategy === option.value;
                const optionId = `${radioGroupName}-${option.value}`;

                return (
                  <label
                    key={option.value}
                    htmlFor={optionId}
                    className={cn(
                      'grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-0.5 rounded-xl border px-4 py-3 transition-colors',
                      isSelected
                        ? 'border-primary/50 bg-muted'
                        : 'border-border bg-muted/55 hover:border-primary/40',
                    )}
                  >
                    <span className="col-start-1 row-start-1 text-xs font-semibold text-primary">
                      {option.title}
                    </span>
                    <span className="col-start-1 row-start-2 text-[11px] leading-relaxed text-muted-foreground">
                      {option.getDescription(royaltyPercent)}
                    </span>

                    <input
                      id={optionId}
                      type="radio"
                      name={radioGroupName}
                      value={option.value}
                      checked={isSelected}
                      onChange={() => setStrategy(option.value)}
                      className="col-start-2 row-span-2 mt-1 size-4 shrink-0 accent-primary"
                    />
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        {/* Права колонка: підсумкова таблиця виплати */}
        <div
          className={cn(
            'rounded-xl border border-border bg-background p-5 transition-opacity',
            isFetching && 'opacity-75',
          )}
        >
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-[minmax(0,1fr)_auto_2.25rem] items-baseline gap-3">
              <span className="text-foreground">Сума продажів</span>
              <span className="font-medium text-primary tabular-nums">
                {formatMoneyAmount(displayedSales)}
              </span>
              <span className="text-right text-primary">грн</span>
            </div>

            <div className="grid grid-cols-[minmax(0,1fr)_auto_2.25rem] items-baseline gap-3">
              <span className="text-foreground">Нараховане роялті</span>
              <span className="font-medium text-primary tabular-nums">
                {formatMoneyAmount(displayedRoyalty)}
              </span>
              <span className="text-right text-primary">грн</span>
            </div>

            <div className="grid grid-cols-[minmax(0,1fr)_auto_2.25rem] items-baseline gap-3">
              <span className="text-foreground">Авансовий платіж</span>
              <span className="font-medium text-primary tabular-nums">
                {formatMoneyAmount(displayedAdvance)}
              </span>
              <span className="text-right text-primary">грн</span>
            </div>

            <div className="border-t border-border pt-3.5">
              <div className="grid grid-cols-[minmax(0,1fr)_auto_2.25rem] items-baseline gap-3">
                <span className="text-sm font-bold text-primary">Загальна виплата</span>
                <span className="text-lg font-bold text-primary tabular-nums">
                  {formatMoneyAmount(displayedTotal)} грн
                </span>
                <span className="text-right font-semibold text-primary">грн</span>
              </div>
            </div>
          </div>

          {isError && (
            <p className="mt-3 text-[11px] text-destructive">
              Не вдалося оновити розрахунок із сервера.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
