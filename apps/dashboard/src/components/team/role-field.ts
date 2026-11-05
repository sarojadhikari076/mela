import {
  canGrantRole,
  INVITABLE_ROLES,
  ORGANIZATION_ROLE_LABELS,
  type OrganizationRole,
} from '@ticketpulse/contracts';

const ROLE_HINTS = {
  admin: 'Everything, including the team',
  event_manager: 'Creates and edits events and tickets',
  finance: 'Reads events, and will handle money',
  door_staff: 'Reads events, and scans tickets',
} as const;

/** Only what this person may hand out, using the same rule the API applies. */
export function roleOptions(actor: OrganizationRole) {
  return INVITABLE_ROLES.filter((role) => canGrantRole(actor, role)).map((value) => ({
    value,
    label: `${ORGANIZATION_ROLE_LABELS[value]}: ${ROLE_HINTS[value]}`,
  }));
}
