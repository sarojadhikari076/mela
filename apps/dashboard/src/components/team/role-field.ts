import { INVITABLE_ROLES, canGrantRole, type OrganizationRole } from '@ticketpulse/contracts';

import { ROLE_LABELS } from '../../lib/roles';

const ROLE_HINTS = {
  admin: 'Everything, including the team',
  event_manager: 'Creates and edits events and tickets',
  finance: 'Reads events, and will handle money',
  door_staff: 'Reads events, and will scan tickets',
} as const;

/** Only what this person may hand out, using the same rule the API applies. */
export function roleOptions(actor: OrganizationRole) {
  return INVITABLE_ROLES.filter((role) => canGrantRole(actor, role)).map((value) => ({
    value,
    label: `${ROLE_LABELS[value]}: ${ROLE_HINTS[value]}`,
  }));
}
