import type { CurrencyCode, FeeSource, FeeOverrideState, TrustLevel } from '@mela/contracts';
import { money, type FeeSchedule } from '@mela/pricing';

import { formatMoney } from './format.js';

/** "1.5% + £0.35, at most £5.00 a ticket", as staff and organisers read a fee. */
export function describeFee(
  { percentBp, fixedMinor, capMinor }: FeeSchedule,
  currency: CurrencyCode,
): string {
  const amount = (minor: number) => formatMoney(money(minor, currency));
  const percent = `${String(percentBp / 100)}%`;
  const parts = fixedMinor > 0 ? `${percent} + ${amount(fixedMinor)}` : percent;

  return `${parts}, at most ${amount(capMinor)} a ticket`;
}

export const FEE_SOURCE_LABELS: Record<FeeSource, string> = {
  OVERRIDE: 'Override',
  PLATFORM: 'Platform setting',
  DEFAULT: 'Default',
};

export const FEE_OVERRIDE_STATE_LABELS: Record<FeeOverrideState, string> = {
  ACTIVE: 'In force',
  SCHEDULED: 'Scheduled',
  ENDED: 'Ended',
};

export const TRUST_LEVEL_LABELS: Record<TrustLevel, string> = {
  NEW: 'New',
  STANDARD: 'Standard',
  TRUSTED: 'Trusted',
};

/** What each level means, where staff choose one. */
export const TRUST_LEVEL_HINTS: Record<TrustLevel, string> = {
  NEW: 'Lower limits, and money held until a week after each event ends',
  STANDARD: 'Standard limits, and money held two days after payment',
  TRUSTED: 'Standard limits, and may be advanced money against sales',
};

/** The digits of a percentage, such as `1.25`, as basis points, or null. */
export function parsePercent(text: string): number | null {
  const match = /^(\d{1,3})(?:\.(\d{1,2}))?$/.exec(text.trim());

  if (!match) {
    return null;
  }

  const [, whole = '', fraction = ''] = match;
  const basisPoints = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));

  return basisPoints <= 10_000 ? basisPoints : null;
}

/** Basis points back to the percentage a field shows: 2500 is "25", 1250 is "12.5". */
export const percentFieldText = (basisPoints: number) => String(basisPoints / 100);
