'use client';

import { Button, Form, Spinner, toast } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { eventsControllerCreate, eventsControllerUpdate } from '@ticketpulse/api-client';
import {
  DEFAULT_TIMEZONE,
  eventDetailsSchema,
  type EventInput,
  type EventView,
} from '@ticketpulse/contracts';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../lib/browser-api';
import { instantToWallClock, wallClockToInstant } from '../lib/event-times';
import { DateTimeField } from './date-time-field';
import { FormError } from './form-error';
import { FormTextField } from './form-text-field';
import { TimezoneField } from './timezone-field';

const UNREACHABLE = "We couldn't reach the server. Your changes haven't been saved.";
const CONFLICT = 'Someone else changed this event. Reload the page to see their changes.';

/** The API's rules, with times as the organiser typed them, before the timezone applies. */
const eventFormSchema = eventDetailsSchema
  .extend({
    startsAt: z.string().min(1, 'Choose when the event starts'),
    endsAt: z.string().min(1, 'Choose when the event ends'),
  })
  .refine(({ startsAt, endsAt }) => !startsAt || !endsAt || endsAt > startsAt, {
    path: ['endsAt'],
    message: 'End the event after it starts',
  });

type EventFormValues = z.infer<typeof eventFormSchema>;

function toFormValues(event: EventView): EventFormValues {
  const { name, description, venueName, venueAddress, city, timezone } = event;

  return {
    name,
    description,
    venueName,
    venueAddress,
    city,
    timezone,
    startsAt: instantToWallClock(event.startsAt, timezone),
    endsAt: instantToWallClock(event.endsAt, timezone),
  };
}

function toInput(values: EventFormValues): EventInput {
  return {
    ...values,
    startsAt: wallClockToInstant(values.startsAt, values.timezone),
    endsAt: wallClockToInstant(values.endsAt, values.timezone),
  };
}

const EMPTY_VALUES: EventFormValues = {
  name: '',
  description: '',
  venueName: '',
  venueAddress: '',
  city: '',
  timezone: DEFAULT_TIMEZONE,
  startsAt: '',
  endsAt: '',
};

export function EventForm({
  organizationId,
  event,
  canEdit = true,
  isInDrawer = false,
  onSaved,
}: {
  organizationId: string;
  event?: EventView;
  canEdit?: boolean;
  isInDrawer?: boolean;
  onSaved?: () => void;
}) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const [version, setVersion] = useState(event?.version);
  const { control, handleSubmit, formState, reset } = useForm<EventFormValues>({
    resolver: zodResolver(eventFormSchema),
    defaultValues: event ? toFormValues(event) : EMPTY_VALUES,
    mode: 'onTouched',
  });
  const isDisabled = !canEdit;

  async function create(input: EventInput) {
    const { data } = await eventsControllerCreate({
      client: browserApi,
      path: { orgId: organizationId },
      body: input,
    });

    if (!data) {
      setFormError(UNREACHABLE);
      return;
    }

    onSaved?.();
    // The list behind the drawer and the sidebar both need to know about it.
    router.push(`/events/${data.id}`);
    router.refresh();
  }

  async function update(eventId: string, input: EventInput) {
    const { data, response } = await eventsControllerUpdate({
      client: browserApi,
      path: { orgId: organizationId, eventId },
      headers: { 'If-Match': String(version) },
      body: input,
    });

    if (response?.status === 409) {
      setFormError(CONFLICT);
      return;
    }

    if (!data) {
      setFormError(UNREACHABLE);
      return;
    }

    setVersion(data.version);
    reset(toFormValues(data));
    toast.success('Event saved');
    onSaved?.();
    router.refresh();
  }

  async function save(values: EventFormValues) {
    setFormError(null);

    try {
      await (event ? update(event.id, toInput(values)) : create(toInput(values)));
    } catch {
      setFormError(UNREACHABLE);
    }
  }

  return (
    <Form
      className={isInDrawer ? 'flex flex-col gap-4 p-1' : 'grid gap-x-8 gap-y-4 lg:grid-cols-2'}
      validationBehavior="aria"
      onSubmit={(submitEvent) => void handleSubmit(save)(submitEvent)}
    >
      {formError && (
        <div className="lg:col-span-2">
          <FormError message={formError} />
        </div>
      )}

      <div className="flex flex-col gap-4">
        <FormTextField control={control} name="name" label="Event name" isDisabled={isDisabled} />
        <FormTextField
          multiline
          control={control}
          name="description"
          label="Description"
          isDisabled={isDisabled}
          isRequired={false}
        />
      </div>

      <div className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <DateTimeField control={control} name="startsAt" label="Starts" isDisabled={isDisabled} />
          <DateTimeField control={control} name="endsAt" label="Ends" isDisabled={isDisabled} />
        </div>
        <TimezoneField control={control} name="timezone" isDisabled={isDisabled} />

        <FormTextField control={control} name="venueName" label="Venue" isDisabled={isDisabled} />
        <FormTextField
          control={control}
          name="venueAddress"
          label="Address"
          autoComplete="street-address"
          isDisabled={isDisabled}
        />
        <FormTextField
          control={control}
          name="city"
          label="City"
          autoComplete="address-level2"
          isDisabled={isDisabled}
        />
      </div>

      {canEdit && (
        <Button
          className={isInDrawer ? 'w-full' : 'justify-self-start lg:col-span-2'}
          type="submit"
          isPending={formState.isSubmitting}
        >
          {({ isPending }) => (
            <>
              {isPending && <Spinner color="current" size="sm" />}
              {event ? 'Save changes' : 'Create event'}
            </>
          )}
        </Button>
      )}
    </Form>
  );
}
