'use client';

import { toast } from '@heroui/react';
import { attempt, eventsControllerCreate, eventsControllerUpdate } from '@mela/api-client';
import type { EventInput, EventView } from '@mela/contracts';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import type { UseFormReset } from 'react-hook-form';

import { browserApi } from '../../lib/browser/browser-api';
import { useStaleProblem } from '../../lib/browser/use-stale-problem';

import { toFormValues, toInput, type EventFormValues } from './event-form-values';

export type UseEventSaveArgs = {
  organizationId: string;
  event?: EventView;
  onSaved?: () => void;
  reset: UseFormReset<EventFormValues>;
  /** Where a new event opens, such as its page with the first-ticket sheet up. */
  createdHref?: (slug: string) => Route;
};

/** Creates the event, or saves it against the version it was read at. */
export function useEventSave({
  organizationId,
  event,
  onSaved,
  reset,
  createdHref = (slug) => `/events/${slug}` as Route,
}: UseEventSaveArgs) {
  const router = useRouter();
  const t = useTranslations('eventForm');
  // Only an update sends a version, so only an update can find the event changed.
  const sayFailure = useStaleProblem(t('conflict'));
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
      setFormError(result.ok ? null : sayFailure(result));
      return;
    }

    onSaved?.();
    // The list behind the drawer and the sidebar both need to know about it.
    router.push(createdHref(result.data.slug));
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
      setFormError(result.ok ? null : sayFailure(result));
      return;
    }

    setVersion(result.data.version);
    reset(toFormValues(result.data));
    toast.success(t('saved'));
    onSaved?.();
    router.refresh();
  }

  async function save(values: EventFormValues) {
    setFormError(null);
    await (event ? update(event.id, toInput(values)) : create(toInput(values)));
  }

  return { formError, save };
}
