import type { OrganizationRole } from '@ticketpulse/contracts';

export const ROLE_LABELS: Record<OrganizationRole, string> = {
  owner: 'Owner',
  admin: 'Admin',
  event_manager: 'Event manager',
  finance: 'Finance',
  door_staff: 'Door staff',
};
