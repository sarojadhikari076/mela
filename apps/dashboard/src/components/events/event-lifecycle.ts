import {
  attempt,
  eventLifecycleControllerArchive,
  eventLifecycleControllerCancel,
  eventLifecycleControllerClearSchedule,
  eventLifecycleControllerPublish,
  eventLifecycleControllerUnpublish,
} from '@mela/api-client';
import type { EventAction, EventView } from '@mela/contracts';

import { browserApi } from '../../lib/browser/browser-api';
import type { Failure } from '../../lib/browser/use-problem';

const REQUESTS = {
  PUBLISH: eventLifecycleControllerPublish,
  UNPUBLISH: eventLifecycleControllerUnpublish,
  CANCEL: eventLifecycleControllerCancel,
  ARCHIVE: eventLifecycleControllerArchive,
} as const;

/** Resolves to what went wrong, for `useProblem` to say, or null when the schedule was cleared. */
export async function clearPublishSchedule(
  organizationId: string,
  event: EventView,
): Promise<Failure | null> {
  const result = await attempt(() =>
    eventLifecycleControllerClearSchedule({
      client: browserApi,
      path: { orgId: organizationId, eventId: event.id },
      headers: { 'If-Match': String(event.version) },
    }),
  );

  if (result.ok) {
    return null;
  }

  return result;
}

/** Resolves to what went wrong, for `useProblem` to say, or null when the action worked. */
export async function runEventAction(
  organizationId: string,
  event: EventView,
  action: EventAction,
): Promise<Failure | null> {
  const result = await attempt(() =>
    REQUESTS[action]({
      client: browserApi,
      path: { orgId: organizationId, eventId: event.id },
      headers: { 'If-Match': String(event.version) },
    }),
  );

  return result.ok ? null : result;
}
