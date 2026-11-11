'use client';

import { ArrowDown, ArrowUp } from '@gravity-ui/icons';
import { useTranslations } from 'next-intl';

import { describeChange } from './describe-change';

export type TrendChipProps = {
  current: number;
  previous: number;
  /** How the screen reader's sentence ends, such as "the previous 30 days". */
  period: string;
};

/** Carries its direction in an arrow and in words, so colour isn't doing it alone. */
export function TrendChip({ current, previous, period }: TrendChipProps) {
  const t = useTranslations('charts');
  const change = describeChange(current, previous);

  if (!change) {
    return null;
  }

  const { isUp, percent } = change;
  const Icon = isUp ? ArrowUp : ArrowDown;

  return (
    <span
      aria-label={t('trend', { direction: isUp ? 'up' : 'down', percent, period })}
      className={`inline-flex items-center gap-0.5 text-sm font-medium tabular-nums ${isUp ? 'text-success' : 'text-danger'}`}
      role="img"
    >
      <Icon aria-hidden className="size-3.5" />
      {percent}
    </span>
  );
}
