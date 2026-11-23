import {
  platformEventsControllerDecide,
  platformEventsControllerRestore,
  platformEventsControllerTakeDown,
  platformPayoutsControllerApprove,
  platformPayoutsControllerCancel,
  platformPayoutsControllerFailed,
  platformPayoutsControllerPaid,
  platformRefundsControllerFailed,
  platformRefundsControllerSent,
} from '@mela/api-client';

import { api } from '../../shared/session';

import type { ConsoleAction } from './console-actions';

type Reply = Promise<{ response?: Response; error?: unknown; data?: unknown }>;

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
};
