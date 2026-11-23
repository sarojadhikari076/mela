import {
  platformComplaintsControllerResolve,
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
import type { CurrencyCode } from '@mela/contracts';

import { api } from '../../shared/session';

import type { ConsoleAction } from './console-actions';

type Reply = Promise<{ response?: Response; error?: unknown; data?: unknown }>;

/**
 * A door fee is owed by one organisation in one currency, so its payment names both: the
 * organisation's id and the currency, as one key a link can carry.
 */
export const doorFeeKey = (organizationId: string, currency: CurrencyCode) =>
  `${organizationId}:${currency}`;

function doorFeeOf(key: string): { id: string; currency: CurrencyCode } {
  const [id = '', currency = ''] = key.split(':');

  return { id, currency: currency as CurrencyCode };
}

/** Each console action's call to the API, with its reason or reference (decision 1029). */
export const CALLS: Record<ConsoleAction, (id: string, reason: string) => Reply> = {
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
  doorFeePaid: (key, reference) => {
    const { id, currency } = doorFeeOf(key);

    return platformDoorFeesControllerPaid({
      client: api,
      path: { id },
      body: { currency, reference },
    });
  },
};
