import {
  DEFAULT_TIMEZONE,
  EVENT_SUMMARY_MAX_LENGTH,
  EVENT_TYPES,
  eventDetailsSchema,
  FEE_MODES,
  LINEUP_MAX,
  lineupEntrySchema,
  REFUND_POLICIES,
  type EventInput,
  type EventView,
} from '@mela/contracts';
import type { useTranslations } from 'next-intl';
import type { FieldErrors } from 'react-hook-form';
import { z } from 'zod';

import { instantToWallClock, wallClockToInstant } from '../../lib/event-times';
import { NO_SELECTION } from '../../shared/forms/form-select-field';

/** The `eventForm.errors` messages: what the form says itself, in the account's language. */
export type EventFormErrorWords = ReturnType<typeof useTranslations<'eventForm.errors'>>;

/**
 * The API's rules, with times as the organiser typed them, before the timezone applies. The rules
 * the API's schema writes are said in the account's language by `useResolver`.
 */
export const eventFormSchema = (t: EventFormErrorWords) =>
  eventDetailsSchema
    .extend({
      startsAt: z.string().min(1, t('startsRequired')),
      endsAt: z.string().min(1, t('endsRequired')),
      // Without their defaults, so the form's values and the schema's output are one type.
      eventType: z.enum(EVENT_TYPES),
      summary: z
        .string()
        .trim()
        .max(EVENT_SUMMARY_MAX_LENGTH, t('summaryLong', { max: EVENT_SUMMARY_MAX_LENGTH })),
      minimumAge: z.string().regex(/^([1-9][0-9]?)?$/, t('minimumAge')),
      refundPolicy: z.string(),
      refundPolicyDetails: z.string().trim(),
      feeMode: z.enum(FEE_MODES),
      isListed: z.boolean(),
      // A city as the select holds it, NO_SELECTION for none; the venue chosen, or null for one
      // typed; the lineup in billing order (decision 532).
      cityId: z.string(),
      venueId: z.string().nullable(),
      lineup: z.array(lineupEntrySchema).max(LINEUP_MAX),
    })
    .refine(
      ({ refundPolicy, refundPolicyDetails }) =>
        refundPolicy !== 'CUSTOM' || refundPolicyDetails.length > 0,
      { path: ['refundPolicyDetails'], message: t('refundDetails') },
    )
    .refine(({ startsAt, endsAt }) => !startsAt || !endsAt || endsAt > startsAt, {
      path: ['endsAt'],
      message: t('endAfterStart'),
    });

export type EventFormValues = z.infer<ReturnType<typeof eventFormSchema>>;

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
    cityId: event.cityId ?? NO_SELECTION,
    venueId: event.venueId,
    lineup: event.lineup.map(({ artistId, name }) => ({ artistId, name })),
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
    cityId: values.cityId === NO_SELECTION ? null : values.cityId,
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
  cityId: NO_SELECTION,
  venueId: null,
  lineup: [],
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
  cityId: 'schedule',
  venueId: 'schedule',
  lineup: 'details',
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
