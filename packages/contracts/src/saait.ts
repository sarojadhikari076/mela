import { z } from 'zod';

/**
 * Saait dates: the days the patro names as auspicious, which palaces sell first (doc 22, decision
 * 665). They are Mela's reference data, one list a year entered by staff from the published patro,
 * and every venue reads the same list (decision 676).
 */

/** What a day is auspicious for, as the patro lists them. */
export const SAAIT_KINDS = ['MARRIAGE', 'BRATABANDHA', 'PASNI'] as const;

export const saaitKindSchema = z.enum(SAAIT_KINDS);

export type SaaitKind = z.infer<typeof saaitKindSchema>;

/** The year Mela's palaces start in, and the last year the calendar library's table holds. */
export const SAAIT_FIRST_YEAR = 2082;
export const SAAIT_LAST_YEAR = 2090;

/** The longest Bikram Sambat month has 32 days. Whether this month has the day, the server checks. */
const MAX_DAY_IN_MONTH = 32;

const yearSchema = z.int().min(SAAIT_FIRST_YEAR).max(SAAIT_LAST_YEAR);
const monthSchema = z.int().min(1).max(12);
const daySchema = z.int().min(1).max(MAX_DAY_IN_MONTH);

/** One month's days of one kind, as a patro prints them: "Mangsir: 9, 10, 16, 17". */
export const addSaaitDatesSchema = z.strictObject({
  kind: saaitKindSchema,
  year: yearSchema,
  month: monthSchema,
  days: z
    .array(daySchema)
    .min(1, 'Name at least one day')
    .max(MAX_DAY_IN_MONTH)
    .refine((days) => new Set(days).size === days.length, 'Name each day once'),
});

export type AddSaaitDates = z.infer<typeof addSaaitDatesSchema>;

export const saaitDatesAddedSchema = z.strictObject({
  /** The days that were new. A day already on the list for that kind is left as it was. */
  added: z.int().min(0),
});

export type SaaitDatesAdded = z.infer<typeof saaitDatesAddedSchema>;

export const saaitDateSchema = z.strictObject({
  id: z.uuid(),
  kind: saaitKindSchema,
  year: yearSchema,
  month: monthSchema,
  day: daySchema,
  /** The AD day it falls on, `YYYY-MM-DD`, which a booking's date is matched against. */
  date: z.iso.date(),
});

export type SaaitDate = z.infer<typeof saaitDateSchema>;

/** One Bikram Sambat year's list, in date order, and every year that has one. */
export const saaitYearSchema = z.strictObject({
  year: yearSchema,
  dates: z.array(saaitDateSchema),
  years: z.array(yearSchema),
});

export type SaaitYear = z.infer<typeof saaitYearSchema>;

export const saaitYearQuerySchema = z.strictObject({
  year: z.coerce.number().pipe(yearSchema),
});
