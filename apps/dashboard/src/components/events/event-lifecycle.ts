import {
  eventLifecycleControllerArchive,
  eventLifecycleControllerCancel,
  eventLifecycleControllerClearSchedule,
  eventLifecycleControllerPublish,
  eventLifecycleControllerUnpublish,
} from '@ticketpulse/api-client';
import type { EventAction, EventView } from '@ticketpulse/contracts';

import { browserApi } from '../../lib/browser-api';

const REQUESTS = {
  PUBLISH: eventLifecycleControllerPublish,
  UNPUBLISH: eventLifecycleControllerUnpublish,
  CANCEL: eventLifecycleControllerCancel,
  ARCHIVE: eventLifecycleControllerArchive,
} as const;

const UNREACHABLE = "We couldn't reach the server. Nothing has changed.";
const CONFLICT = 'This event has changed. Reload the page and try again.';

/** Resolves to what went wrong, in words, or null when the schedule was cleared. */
export async function clearPublishSchedule(
  organizationId: string,
  event: EventView,
): Promise<string | null> {
  try {
    const { data, response } = await eventLifecycleControllerClearSchedule({
      client: browserApi,
      path: { orgId: organizationId, eventId: event.id },
      headers: { 'If-Match': String(event.version) },
    });

    if (data) {
      return null;
    }

    return response?.status === 409 ? CONFLICT : UNREACHABLE;
  } catch {
    return UNREACHABLE;
  }
}

/** Resolves to what went wrong, in words, or null when the action worked. */
export async function runEventAction(
  organizationId: string,
  event: EventView,
  action: EventAction,
): Promise<string | null> {
  try {
    const { data, error, response } = await REQUESTS[action]({
      client: browserApi,
      path: { orgId: organizationId, eventId: event.id },
      headers: { 'If-Match': String(event.version) },
    });

    if (data) {
      return null;
    }

    return response?.status === 409
      ? ((error as { title?: string } | undefined)?.title ?? CONFLICT)
      : UNREACHABLE;
  } catch {
    return UNREACHABLE;
  }
}
