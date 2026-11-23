import {
  EVENT_SUMMARY_MAX_LENGTH,
  EVENT_TYPES,
  eventDetailsSchema,
  FEE_MODES,
  REFUND_POLICIES,
  type EventInput,
  type EventView,
} from '@mela/contracts';
import type { useTranslations } from 'use-intl';
import { z } from 'zod';

/** The `eventForm.errors` words, which the form says itself in the account's language. */
type ErrorWords = ReturnType<typeof useTranslations<'eventForm.errors'>>;

/** An evening's length: the end follows the start until someone sets it (as on the web). */
export const DEFAULT_LENGTH_MS = 3 * 3_600_000;

/**
 * The API's own rules (`eventDetailsSchema`), with the start and end as instants the phone's pickers
 * chose in the event's zone. The city and venue Mela lists it under, and the lineup, are left out:
 * an edit sent without them keeps what's set, and they're chosen on the web (decision 1023).
 */
export const eventFormSchema = (t: ErrorWords) =>
  eventDetailsSchema
    .omit({ cityId: true, venueId: true, lineup: true })
    .extend({
      startsAt: z.string({ error: t('startsRequired') }).min(1, t('startsRequired')),
      endsAt: z.string({ error: t('endsRequired') }).min(1, t('endsRequired')),
      eventType: z.enum(EVENT_TYPES),
      summary: z
        .string()
        .trim()
        .max(EVENT_SUMMARY_MAX_LENGTH, t('summaryLong', { max: EVENT_SUMMARY_MAX_LENGTH })),
      minimumAge: z.string().regex(/^([1-9][0-9]?)?$/, t('minimumAge')),
      refundPolicy: z.enum(REFUND_POLICIES).nullable(),
      refundPolicyDetails: z.string().trim(),
      feeMode: z.enum(FEE_MODES),
      isListed: z.boolean(),
    })
    .refine(
      ({ refundPolicy, refundPolicyDetails }) =>
        refundPolicy !== 'CUSTOM' || refundPolicyDetails.length > 0,
      { path: ['refundPolicyDetails'], message: t('refundDetails') },
    )
    .refine(
      ({ startsAt, endsAt }) => !startsAt || !endsAt || Date.parse(endsAt) > Date.parse(startsAt),
      { path: ['endsAt'], message: t('endAfterStart') },
    );

export type EventValues = z.input<ReturnType<typeof eventFormSchema>>;

export type EventOutput = z.output<ReturnType<typeof eventFormSchema>>;

/** What a new event starts on: the organisation's zone, and its last refund policy. */
export function newEventValues(timeZone: string, isListed: boolean): EventValues {
  return {
    name: '',
    eventType: 'OTHER',
    summary: '',
    description: '',
    venueName: '',
    venueAddress: '',
    city: '',
    timezone: timeZone,
    minimumAge: '',
    refundPolicy: 'UP_TO_7_DAYS',
    refundPolicyDetails: '',
    feeMode: 'PASS_ON',
    isListed,
    startsAt: '',
    endsAt: '',
  };
}

/** An event's own values, for its settings. */
export function eventValuesOf(event: EventView): EventValues {
  return {
    name: event.name,
    eventType: event.eventType,
    summary: event.summary,
    description: event.description,
    venueName: event.venueName,
    venueAddress: event.venueAddress,
    city: event.city,
    timezone: event.timezone,
    minimumAge: event.minimumAge === null ? '' : String(event.minimumAge),
    refundPolicy: event.refundPolicy,
    refundPolicyDetails: event.refundPolicyDetails,
    feeMode: event.feeMode,
    isListed: event.isListed,
    startsAt: event.startsAt,
    endsAt: event.endsAt,
  };
}

/** What the API is sent: an age as a number, and the details only for a policy of one's own. */
export function eventInputOf(values: EventOutput): EventInput {
  return {
    ...values,
    minimumAge: values.minimumAge === '' ? null : Number(values.minimumAge),
    refundPolicyDetails: values.refundPolicy === 'CUSTOM' ? values.refundPolicyDetails : '',
  };
}
