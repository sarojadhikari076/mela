'use client';

import { toast } from '@heroui/react';
import { attempt, eventsControllerCreate, eventsControllerUpdate } from '@mela/api-client';
import type { EventInput, EventView } from '@mela/contracts';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { UseFormReset } from 'react-hook-form';

import { browserApi } from '../../lib/browser/browser-api';

import { toFormValues, toInput, type EventFormValues } from './event-form-values';

const CONFLICT = 'Someone else changed this event. Reload the page to see their changes.';

export type UseEventSaveArgs = {
  organizationId: string;
  event?: EventView;
  onSaved?: () => void;
  reset: UseFormReset<EventFormValues>;
};

/** Creates the event, or saves it against the version it was read at. */
export function useEventSave({ organizationId, event, onSaved, reset }: UseEventSaveArgs) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const [version, setVersion] = useState(event?.version);

  async function create(input: EventInput) {
    const result = await attempt(() =>
      eventsControllerCreate({
        client: browserApi,
        path: { orgId: organizationId },
        body: input,
      }),
    );

    if (!result.ok || !result.data) {
      setFormError(result.ok ? null : result.message);
      return;
    }

    onSaved?.();
    // The list behind the drawer and the sidebar both need to know about it.
    router.push(`/events/${result.data.slug}`);
    router.refresh();
  }

  async function update(eventId: string, input: EventInput) {
    const result = await attempt(() =>
      eventsControllerUpdate({
        client: browserApi,
        path: { orgId: organizationId, eventId },
        headers: { 'If-Match': String(version) },
        body: input,
      }),
    );

    if (!result.ok || !result.data) {
      setFormError(
        !result.ok && result.status === 409 ? CONFLICT : result.ok ? null : result.message,
      );
      return;
    }

    setVersion(result.data.version);
    reset(toFormValues(result.data));
    toast.success('Event saved');
    onSaved?.();
    router.refresh();
  }

  async function save(values: EventFormValues) {
    setFormError(null);
    await (event ? update(event.id, toInput(values)) : create(toInput(values)));
  }

  return { formError, save };
}
