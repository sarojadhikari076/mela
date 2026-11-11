import type { OptionGroupView } from '@mela/contracts';

import type { TicketLabelWords } from '../../lib/labels/ticket-labels';

/** One line under an option's name: how it is answered, when it is asked, and whether it must be. */
export function describeOption(
  { type, scope, isRequired }: OptionGroupView,
  t: TicketLabelWords,
): string {
  return [
    t(`optionTypeBadge.${type}`),
    t(`optionScopeBadge.${scope}`),
    isRequired ? t('required') : t('optional'),
  ].join(' · ');
}
