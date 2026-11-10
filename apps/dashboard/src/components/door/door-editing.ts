import type { EventScopedRole, EventStaffView, GateView } from '@mela/contracts';

import type { MultiSelectOption } from '../../shared/forms/form-multi-select-field';

/** Anyone on the event's team, when all that matters is which role they hold. */
export type RoleHolder = { role: EventScopedRole };

export type Editing =
  | { kind: 'gate'; gate: GateView | null }
  | { kind: 'staff'; person: EventStaffView | null }
  | { kind: 'close-gate'; gate: GateView }
  | { kind: 'remove-staff'; person: EventStaffView }
  | null;

export function namesOf(
  ids: readonly string[],
  options: readonly MultiSelectOption[],
  none: string,
) {
  const names = options.filter(({ value }) => ids.includes(value)).map(({ label }) => label);

  return names.length === 0 ? none : names.join(', ');
}
