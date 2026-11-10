import {
  DEFAULT_TIMEZONE,
  EVENT_SUMMARY_MAX_LENGTH,
  EVENT_TYPES,
  eventDetailsSchema,
  FEE_MODES,
  REFUND_POLICIES,
  type EventInput,
  type EventView,
} from '@mela/contracts';
import type { FieldErrors } from 'react-hook-form';
import { z } from 'zod';

import { instantToWallClock, wallClockToInstant } from '../../lib/event-times';
import { NO_SELECTION } from '../../shared/forms/form-select-field';

/** The API's rules, with times as the organiser typed them, before the timezone applies. */
export const eventFormSchema = eventDetailsSchema
  .extend({
    startsAt: z.string().min(1, 'Choose when the event starts'),
    endsAt: z.string().min(1, 'Choose when the event ends'),
    // Without their defaults, so the form's values and the schema's output are one type.
    eventType: z.enum(EVENT_TYPES),
    summary: z
      .string()
      .trim()
      .max(EVENT_SUMMARY_MAX_LENGTH, `Use ${String(EVENT_SUMMARY_MAX_LENGTH)} characters or fewer`),
    minimumAge: z
      .string()
      .regex(/^([1-9][0-9]?)?$/, 'Enter an age from 1 to 99, or leave it empty'),
    refundPolicy: z.string(),
    refundPolicyDetails: z.string().trim(),
    feeMode: z.enum(FEE_MODES),
    isListed: z.boolean(),
  })
  .refine(
    ({ refundPolicy, refundPolicyDetails }) =>
      refundPolicy !== 'CUSTOM' || refundPolicyDetails.length > 0,
    { path: ['refundPolicyDetails'], message: 'Describe your refund policy' },
  )
  .refine(({ startsAt, endsAt }) => !startsAt || !endsAt || endsAt > startsAt, {
    path: ['endsAt'],
    message: 'End the event after it starts',
  });

export type EventFormValues = z.infer<typeof eventFormSchema>;

export function toFormValues(event: EventView): EventFormValues {
  const { name, eventType, summary, description, venueName, venueAddress, city, timezone } = event;

  return {
    name,
    eventType,
    summary,
    description,
    venueName,
    venueAddress,
    city,
    timezone,
    minimumAge: event.minimumAge === null ? '' : String(event.minimumAge),
    refundPolicy: event.refundPolicy ?? NO_SELECTION,
    refundPolicyDetails: event.refundPolicyDetails,
    feeMode: event.feeMode,
    isListed: event.isListed,
    startsAt: instantToWallClock(event.startsAt, timezone),
    endsAt: instantToWallClock(event.endsAt, timezone),
  };
}

export function toInput(values: EventFormValues): EventInput {
  const refundPolicy = REFUND_POLICIES.find((policy) => policy === values.refundPolicy) ?? null;

  return {
    ...values,
    minimumAge: values.minimumAge === '' ? null : Number(values.minimumAge),
    refundPolicy,
    refundPolicyDetails: refundPolicy === 'CUSTOM' ? values.refundPolicyDetails : '',
    startsAt: wallClockToInstant(values.startsAt, values.timezone),
    endsAt: wallClockToInstant(values.endsAt, values.timezone),
  };
}

export const EMPTY_VALUES: EventFormValues = {
  name: '',
  eventType: 'OTHER',
  summary: '',
  description: '',
  venueName: '',
  venueAddress: '',
  city: '',
  timezone: DEFAULT_TIMEZONE,
  minimumAge: '',
  refundPolicy: NO_SELECTION,
  refundPolicyDetails: '',
  feeMode: 'PASS_ON',
  isListed: false,
  startsAt: '',
  endsAt: '',
};

export const NO_FORM_TAB = 'images';

/** A failed save opens the first tab with a problem, because the others are out of sight. */
export const FIELD_TABS: Record<keyof EventFormValues, string> = {
  name: 'details',
  eventType: 'details',
  summary: 'details',
  description: 'details',
  startsAt: 'schedule',
  endsAt: 'schedule',
  timezone: 'schedule',
  venueName: 'schedule',
  venueAddress: 'schedule',
  city: 'schedule',
  minimumAge: 'rules',
  refundPolicy: 'rules',
  refundPolicyDetails: 'rules',
  feeMode: 'rules',
  isListed: 'rules',
};

export function firstProblem(
  errors: FieldErrors<EventFormValues>,
): keyof EventFormValues | undefined {
  return (Object.keys(FIELD_TABS) as (keyof EventFormValues)[]).find((field) => field in errors);
}

/** A step's own fields, read from the map the tabs already use, so the two can never disagree. */
export function fieldsIn(step: string): (keyof EventFormValues)[] {
  return (Object.keys(FIELD_TABS) as (keyof EventFormValues)[]).filter(
    (field) => FIELD_TABS[field] === step,
  );
}
