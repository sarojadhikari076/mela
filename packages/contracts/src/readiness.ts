import { z } from 'zod';

import { orNull } from './nullable.js';

/**
 * The steps from a new organisation to a first sale or booking (decision 765), in the order the
 * home card lists them. One source for the home card and an event's checklist, so the two can't
 * disagree about whether money can reach the organiser (UX-4).
 */
export const READINESS_STEPS = [
  'account',
  'organisation',
  'event',
  'ticket',
  'publish',
  'payments',
  'identity',
  'halls',
  'prices',
  'terms',
  'profile',
  'team',
  'twoStep',
] as const;

export type ReadinessStepId = (typeof READINESS_STEPS)[number];

/** `comingSoon` is neither done nor to do: nothing the organiser can do will finish it yet. */
export const READINESS_STATUSES = ['done', 'todo', 'comingSoon'] as const;

export const readinessStepSchema = z.object({
  id: z.enum(READINESS_STEPS),
  status: z.enum(READINESS_STATUSES),
  /** Counted towards "3 of 5". Optional steps are listed under their own heading. */
  required: z.boolean(),
  /** Where the step is done, or null when there's nothing to press. */
  href: orNull(z.string()),
});

export const organizationReadinessSchema = z.object({
  steps: z.array(readinessStepSchema),
  /**
   * True once every required step is done, once the first order or booking exists, or once this
   * member hid it. The home card shows nothing then; an event's checklist still reads the steps.
   */
  isHidden: z.boolean(),
  /** When this member hid it, so Settings can offer to show it again. */
  hiddenAt: orNull(z.iso.datetime()),
});

export const readinessVisibilitySchema = z.strictObject({ hidden: z.boolean() });

export type ReadinessStep = z.infer<typeof readinessStepSchema>;
export type OrganizationReadiness = z.infer<typeof organizationReadinessSchema>;
export type ReadinessVisibility = z.infer<typeof readinessVisibilitySchema>;
