import type { SlotState } from '@mela/contracts';
import type { IconName } from '@mela/native/ui/icon';
import type { TileTone } from '@mela/native/ui/icon-tile';
import { useTranslations } from 'use-intl';

/** The word a slot says, a key of `calendar`, as on the dashboard (decision 820). */
const WORDS = {
  FREE: 'free',
  HELD: 'held',
  CONFIRMED: 'booked',
  COMPLETED: 'done',
  BLOCKED: 'taken',
} as const satisfies Record<SlotState, string>;

/**
 * A slot's mark leading its row (decision 1015): a hold amber and a booking green, as their chips
 * read on the dashboard; free, done and taken quiet, since only those two ask anything of anyone.
 */
export const SLOT_LOOKS = {
  FREE: { icon: 'calendar', tone: 'neutral' },
  HELD: { icon: 'hold', tone: 'warning' },
  CONFIRMED: { icon: 'checkCircle', tone: 'success' },
  COMPLETED: { icon: 'check', tone: 'neutral' },
  BLOCKED: { icon: 'lock', tone: 'neutral' },
} as const satisfies Record<SlotState, { icon: IconName; tone: TileTone }>;

/** A slot's state in the account's language. */
export function useSlotWord(): (state: SlotState) => string {
  const t = useTranslations('calendar');

  return (state) => t(WORDS[state]);
}
