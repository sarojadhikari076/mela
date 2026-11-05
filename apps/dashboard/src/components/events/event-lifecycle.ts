import {
  attempt,
  eventLifecycleControllerArchive,
  eventLifecycleControllerCancel,
  eventLifecycleControllerClearSchedule,
  eventLifecycleControllerPublish,
  eventLifecycleControllerUnpublish,
} from '@ticketpulse/api-client';
import type { EventAction, EventView } from '@ticketpulse/contracts';

import { browserApi } from '../../lib/browser/browser-api';

const REQUESTS = {
  PUBLISH: eventLifecycleControllerPublish,
  UNPUBLISH: eventLifecycleControllerUnpublish,
  CANCEL: eventLifecycleControllerCancel,
  ARCHIVE: eventLifecycleControllerArchive,
} as const;

const CONFLICT = 'This event has changed. Reload the page and try again.';

/** Resolves to what went wrong, in words, or null when the schedule was cleared. */
export async function clearPublishSchedule(
  organizationId: string,
  event: EventView,
): Promise<string | null> {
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

  return result.status === 409 ? CONFLICT : result.message;
}

/** Resolves to what went wrong, in words, or null when the action worked. */
export async function runEventAction(
  organizationId: string,
  event: EventView,
  action: EventAction,
): Promise<string | null> {
  const result = await attempt(() =>
    REQUESTS[action]({
      client: browserApi,
      path: { orgId: organizationId, eventId: event.id },
      headers: { 'If-Match': String(event.version) },
    }),
  );

  return result.ok ? null : result.message;
}
