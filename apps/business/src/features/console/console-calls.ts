import {
  platformAnnouncementsControllerEnd,
  platformControllerRetryQueue,
  platformSaaitControllerRemove,
  platformComplaintsControllerResolve,
  platformOrganizationPolicyControllerEndFeeOverride,
  platformOrganizationsControllerReinstate,
  platformOrganizationsControllerSuspend,
  platformUsersControllerDisable,
  platformUsersControllerEnable,
  platformUsersControllerResetTwoFactor,
  platformUsersControllerSetRole,
  platformUsersControllerSignOut,
  platformDoorFeesControllerPaid,
  platformEventsControllerDecide,
  platformEventsControllerRestore,
  platformEventsControllerTakeDown,
  platformPayoutsControllerApprove,
  platformPayoutsControllerCancel,
  platformPayoutsControllerFailed,
  platformOrganizerChecksControllerDecide,
  platformPayoutsControllerPaid,
  platformRefundsControllerFailed,
  platformRefundsControllerSent,
} from '@mela/api-client';
import { platformRoleSchema, type CurrencyCode } from '@mela/contracts';

import { api } from '../../shared/session';

import type { ConsoleAction } from './console-actions';

type Reply = Promise<{ response?: Response; error?: unknown; data?: unknown }>;

/** Each console action's call to the API, with its reason or reference (decision 1029). */
export const CALLS: Record<ConsoleAction, (id: string, reason: string, value: string) => Reply> = {
  list: (id) =>
    platformEventsControllerDecide({
      client: api,
      path: { id },
      body: { decision: 'APPROVED' },
    }),
  unlist: (id, reason) =>
    platformEventsControllerDecide({
      client: api,
      path: { id },
      body: { decision: 'REJECTED', reason },
    }),
  takeDown: (id, reason) =>
    platformEventsControllerTakeDown({ client: api, path: { id }, body: { reason } }),
  restore: (id) => platformEventsControllerRestore({ client: api, path: { id } }),
  refundSent: (id, reference) =>
    platformRefundsControllerSent({ client: api, path: { id }, body: { reference } }),
  refundFailed: (id, reason) =>
    platformRefundsControllerFailed({ client: api, path: { id }, body: { reason } }),
  payoutApprove: (id) => platformPayoutsControllerApprove({ client: api, path: { id } }),
  payoutPaid: (id, reference) =>
    platformPayoutsControllerPaid({ client: api, path: { id }, body: { reference } }),
  payoutFailed: (id, reason) =>
    platformPayoutsControllerFailed({ client: api, path: { id }, body: { reason } }),
  payoutCancel: (id, reason) =>
    platformPayoutsControllerCancel({ client: api, path: { id }, body: { reason } }),
  checkApprove: (id) =>
    platformOrganizerChecksControllerDecide({
      client: api,
      path: { id },
      body: { decision: 'APPROVE', note: '' },
    }),
  checkChanges: (id, note) =>
    platformOrganizerChecksControllerDecide({
      client: api,
      path: { id },
      body: { decision: 'REQUEST_CHANGES', note },
    }),
  checkReject: (id, note) =>
    platformOrganizerChecksControllerDecide({
      client: api,
      path: { id },
      body: { decision: 'REJECT', note },
    }),
  complaintResolve: (id, reason) =>
    platformComplaintsControllerResolve({ client: api, path: { id }, body: { reason } }),
  // A door fee is owed by one organisation in one currency, so its payment names both.
  doorFeePaid: (id, reference, currency) =>
    platformDoorFeesControllerPaid({
      client: api,
      path: { id },
      body: { currency: currency as CurrencyCode, reference },
    }),
  orgSuspend: (id, reason) =>
    platformOrganizationsControllerSuspend({ client: api, path: { id }, body: { reason } }),
  orgReinstate: (id) => platformOrganizationsControllerReinstate({ client: api, path: { id } }),
  // The organisation's id, and which of its overrides.
  feeOverrideEnd: (id, reason, overrideId) =>
    platformOrganizationPolicyControllerEndFeeOverride({
      client: api,
      path: { id, overrideId },
      body: { reason },
    }),
  userSignOut: (id) => platformUsersControllerSignOut({ client: api, path: { id } }),
  // The role chosen from the menu, or `NONE` to take Mela access away (decision 1063).
  userRole: (id, reason, value) =>
    platformUsersControllerSetRole({
      client: api,
      path: { id },
      body: { role: value === 'NONE' ? null : platformRoleSchema.parse(value), reason },
    }),
  userDisable: (id, reason) =>
    platformUsersControllerDisable({ client: api, path: { id }, body: { reason } }),
  userEnable: (id) => platformUsersControllerEnable({ client: api, path: { id } }),
  userResetTwoStep: (id, reason) =>
    platformUsersControllerResetTwoFactor({ client: api, path: { id }, body: { reason } }),
  noticeEnd: (id, reason) =>
    platformAnnouncementsControllerEnd({ client: api, path: { id }, body: { reason } }),
  saaitRemove: (id, reason) =>
    platformSaaitControllerRemove({ client: api, path: { id }, body: { reason } }),
  // A queue is named, not numbered.
  queueRetry: (name) => platformControllerRetryQueue({ client: api, path: { name } }),
};
