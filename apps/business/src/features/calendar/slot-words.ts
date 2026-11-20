import type { SlotState } from '@mela/contracts';
import { useTranslations } from 'use-intl';

/** The word a slot says, a key of `calendar`, as on the dashboard (decision 820). */
const WORDS = {
  FREE: 'free',
  HELD: 'held',
  CONFIRMED: 'booked',
  COMPLETED: 'done',
  BLOCKED: 'taken',
} as const satisfies Record<SlotState, string>;

/** A slot's colour in HeroUI Native's: free is said plainly, with no colour of its own. */
export const SLOT_COLORS = {
  FREE: 'default',
  HELD: 'warning',
  CONFIRMED: 'success',
  COMPLETED: 'default',
  BLOCKED: 'default',
} as const satisfies Record<SlotState, string>;

/** A slot's state in the account's language. */
export function useSlotWord(): (state: SlotState) => string {
  const t = useTranslations('calendar');

  return (state) => t(WORDS[state]);
}
