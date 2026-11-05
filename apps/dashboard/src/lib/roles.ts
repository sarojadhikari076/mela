import {
  ORDER_REFUND_ROLES,
  SENSITIVE_ANSWER_ROLES,
  type OrganizationRole,
} from '@ticketpulse/contracts';

/** Only decides whether to ask. The API refuses everyone else regardless. */
export const canReadHealthAnswers = (role: OrganizationRole) =>
  SENSITIVE_ANSWER_ROLES.some((allowed) => allowed === role);

export const canRefundOrders = (role: OrganizationRole) =>
  ORDER_REFUND_ROLES.some((allowed) => allowed === role);
