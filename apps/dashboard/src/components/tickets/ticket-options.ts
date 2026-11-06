import type { OptionGroupView } from '@ticketpulse/contracts';

import { OPTION_SCOPE_BADGES, OPTION_TYPE_BADGES } from '../../lib/labels/ticket-labels';

/** One line under an option's name: how it is answered, when it is asked, and whether it must be. */
export function describeOption({ type, scope, isRequired }: OptionGroupView): string {
  return [
    OPTION_TYPE_BADGES[type],
    OPTION_SCOPE_BADGES[scope],
    isRequired ? 'Required' : 'Optional',
  ].join(' · ');
}
