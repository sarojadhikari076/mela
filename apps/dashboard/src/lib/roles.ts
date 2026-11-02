import {
  ORDER_REFUND_ROLES,
  SENSITIVE_ANSWER_ROLES,
  type OrganizationRole,
} from '@ticketpulse/contracts';

export const ROLE_LABELS: Record<OrganizationRole, string> = {
  owner: 'Owner',
  admin: 'Admin',
  event_manager: 'Event manager',
  finance: 'Finance',
  door_staff: 'Door staff',
};

/** Only decides whether to ask. The API refuses everyone else regardless. */
export const canReadHealthAnswers = (role: OrganizationRole) =>
  SENSITIVE_ANSWER_ROLES.some((allowed) => allowed === role);

export const canRefundOrders = (role: OrganizationRole) =>
  ORDER_REFUND_ROLES.some((allowed) => allowed === role);
