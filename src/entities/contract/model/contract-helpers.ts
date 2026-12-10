export type ContractStatus = 'DRAFT' | 'ACTIVE' | 'TERMINATED';
export type RoyaltyStrategyType = 'FLAT_RATE' | 'TIERED_VOLUME' | 'ADVANCE_RECOUPMENT';

export const CONTRACT_STATUS_LABELS: Record<ContractStatus, string> = {
  DRAFT: 'Чернетка',
  ACTIVE: 'Активний',
  TERMINATED: 'Розірваний',
};

export const CONTRACT_STATUS_BADGE_CLASSES: Record<ContractStatus, string> = {
  DRAFT: 'border-[#c48b63] bg-background text-[#9f5c2f]',
  ACTIVE: 'border-emerald-600/60 bg-emerald-500/10 text-emerald-800',
  TERMINATED: 'border-destructive/60 bg-destructive/10 text-destructive',
};

export type RoyaltyStrategyOption = {
  value: RoyaltyStrategyType;
  title: string;
  getDescription: (royaltyPercent: number) => string;
};

export const ROYALTY_STRATEGY_OPTIONS: readonly RoyaltyStrategyOption[] = [
  {
    value: 'FLAT_RATE',
    title: 'Фіксована ставка',
    getDescription: (royaltyPercent) =>
      `Фіксований відсоток роялті за договором (${formatRoyaltyPercent(royaltyPercent)}) від суми продажів.`,
  },
  {
    value: 'ADVANCE_RECOUPMENT',
    title: 'З урахуванням покриття авансу',
    getDescription: () => 'Від нарахованого роялті відніметься вже виплачений аванс.',
  },
  {
    value: 'TIERED_VOLUME',
    title: 'Прогресивна шкала за обсягом',
    getDescription: () => '5% до 1000 грн, 7% від 1000 до 5000 грн, 10% понад 5000 грн.',
  },
];

export function formatRoyaltyPercent(value?: number): string {
  const numeric = typeof value === 'number' && !Number.isNaN(value) ? value : 0;
  return `${numeric.toFixed(1)}%`;
}

export function formatMoneyAmount(value?: number): string {
  const numeric = typeof value === 'number' && !Number.isNaN(value) ? value : 0;
  const [integerPart = '0', decimalPart = '00'] = numeric.toFixed(2).split('.');
  const formattedInteger = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${formattedInteger}.${decimalPart}`;
}

export function formatCurrencyUah(value?: number): string {
  return `${formatMoneyAmount(value)} грн`;
}
