import { z } from 'zod';

import { calendarDateSchema } from './bookings.js';
import { orNull } from './nullable.js';
import type { OccasionKind } from './occasions.js';
import { singleLine } from './text.js';

/**
 * The plan (K1.5, doc 24): a checklist from the kind's template, each task timed from the
 * function's day ("book the photographer three to six months before"), assigned to a member, and
 * ticked off. Every task is the family's to change, and they add their own.
 */

/** The tasks a template suggests, by a key the screens word in each language. */
export const PLAN_TASK_KEYS = [
  'FIX_DAY',
  'BOOK_PANDIT',
  'BOOK_VENUE',
  'BOOK_PHOTO',
  'BOOK_MAKEUP',
  'BOOK_DECOR',
  'BOOK_CATERING',
  'BOOK_MUSIC',
  'BUY_CLOTHES',
  'BUY_PUJA_ITEMS',
  'PRINT_CARDS',
  'INVITE_GUESTS',
  'CONFIRM_COUNT',
  'PAY_BALANCES',
] as const;

export type PlanTaskKey = (typeof PLAN_TASK_KEYS)[number];

export const MAX_PLAN_TASKS = 60;
export const PLAN_TASK_TITLE_MAX_LENGTH = 100;

/** A suggested task, and how many days before the function's day it is due. */
export type PlanTemplateTask = { key: PlanTaskKey; daysBefore: number };

const WEDDING: readonly PlanTemplateTask[] = [
  { key: 'FIX_DAY', daysBefore: 270 },
  { key: 'BOOK_VENUE', daysBefore: 240 },
  { key: 'BOOK_PHOTO', daysBefore: 180 },
  { key: 'BOOK_CATERING', daysBefore: 150 },
  { key: 'BOOK_MAKEUP', daysBefore: 120 },
  { key: 'BOOK_DECOR', daysBefore: 90 },
  { key: 'BOOK_MUSIC', daysBefore: 90 },
  { key: 'BUY_CLOTHES', daysBefore: 75 },
  { key: 'BOOK_PANDIT', daysBefore: 60 },
  { key: 'PRINT_CARDS', daysBefore: 45 },
  { key: 'INVITE_GUESTS', daysBefore: 30 },
  { key: 'CONFIRM_COUNT', daysBefore: 7 },
  { key: 'PAY_BALANCES', daysBefore: 2 },
];

const RITE: readonly PlanTemplateTask[] = [
  { key: 'FIX_DAY', daysBefore: 120 },
  { key: 'BOOK_PANDIT', daysBefore: 90 },
  { key: 'BOOK_VENUE', daysBefore: 75 },
  { key: 'BOOK_CATERING', daysBefore: 60 },
  { key: 'BOOK_PHOTO', daysBefore: 45 },
  { key: 'BUY_PUJA_ITEMS', daysBefore: 21 },
  { key: 'INVITE_GUESTS', daysBefore: 21 },
  { key: 'CONFIRM_COUNT', daysBefore: 5 },
  { key: 'PAY_BALANCES', daysBefore: 1 },
];

const GATHERING: readonly PlanTemplateTask[] = [
  { key: 'BOOK_VENUE', daysBefore: 45 },
  { key: 'BOOK_CATERING', daysBefore: 30 },
  { key: 'INVITE_GUESTS', daysBefore: 21 },
  { key: 'CONFIRM_COUNT', daysBefore: 5 },
  { key: 'PAY_BALANCES', daysBefore: 1 },
];

/**
 * What each kind starts with: a wedding's year of booking; a bratabandha's, pasni's or puja's
 * pandit, samagri and feast; a birthday's or an office party's few things.
 */
export const PLAN_TEMPLATES: Readonly<Record<OccasionKind, readonly PlanTemplateTask[]>> = {
  WEDDING: WEDDING,
  ENGAGEMENT: GATHERING,
  BRATABANDHA: RITE,
  PASNI: RITE,
  BIRTHDAY: GATHERING,
  PUJA: [
    { key: 'BOOK_PANDIT', daysBefore: 30 },
    { key: 'BUY_PUJA_ITEMS', daysBefore: 7 },
    { key: 'INVITE_GUESTS', daysBefore: 14 },
    { key: 'BOOK_CATERING', daysBefore: 14 },
  ],
  MEMORIAL: [
    { key: 'BOOK_PANDIT', daysBefore: 7 },
    { key: 'BUY_PUJA_ITEMS', daysBefore: 3 },
    { key: 'BOOK_CATERING', daysBefore: 3 },
  ],
  CORPORATE: GATHERING,
  COLLEGE: GATHERING,
  OTHER: GATHERING,
};

const titleSchema = singleLine(PLAN_TASK_TITLE_MAX_LENGTH);

/** A task the family adds: what, and if they like, by when and who. */
export const newPlanTaskSchema = z.strictObject({
  title: titleSchema.min(1, 'Say what to do'),
  dueOn: calendarDateSchema.nullable().default(null),
  assigneeId: z.uuid().nullable().default(null),
});

export type NewPlanTask = z.input<typeof newPlanTaskSchema>;

/**
 * A change to a task. A member without `PLAN` may only tick off, or untick, a task assigned to
 * them. A date given replaces the one the template timed from the day.
 */
export const planTaskChangeSchema = z
  .strictObject({
    title: titleSchema.min(1, 'Say what to do').optional(),
    dueOn: calendarDateSchema.nullable().optional(),
    assigneeId: z.uuid().nullable().optional(),
    isDone: z.boolean().optional(),
  })
  .refine((change) => Object.keys(change).length > 0, 'Change something');

export type PlanTaskChange = z.infer<typeof planTaskChangeSchema>;

export const planTaskSchema = z.object({
  id: z.uuid(),
  /** The template's task, worded by the screens; null for one the family wrote. */
  key: orNull(z.enum(PLAN_TASK_KEYS)),
  /** The family's own words, or empty for a template's task they haven't renamed. */
  title: z.string(),
  /** When it is due: a date the family set, else the template's days before the function's day. */
  due: orNull(calendarDateSchema),
  /** The template's timing, for "three months before" while the day isn't fixed. */
  daysBefore: orNull(z.int().min(0)),
  assignee: orNull(z.object({ id: z.uuid(), name: z.string(), role: z.enum(['HOST', 'COHOST']) })),
  doneAt: orNull(z.iso.datetime()),
});

export type PlanTask = z.infer<typeof planTaskSchema>;

const personSchema = z.object({ id: z.uuid(), name: z.string(), role: z.enum(['HOST', 'COHOST']) });

/**
 * Undone first, the soonest due first and undated after; then done, most recent first. With the
 * people a task can be given to, by name, so a co-host with `PLAN` can choose without the numbers.
 */
export const occasionPlanSchema = z.object({
  tasks: z.array(planTaskSchema),
  people: z.array(personSchema),
});

export type OccasionPlan = z.infer<typeof occasionPlanSchema>;
