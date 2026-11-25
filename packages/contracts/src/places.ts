import { z } from 'zod';

/**
 * Nepal's places (doc 24, decision 1107): 7 provinces, 77 districts and 753 local levels with
 * their 6,743 wards, as MoFAGA lists them since 2017. Reference data, the same for everyone,
 * checked in once with its source and served whole, since a picker needs all of it and it changes
 * only when the constitution's map does.
 */

/** A local level's kind, which its name ends with on every sign: "Lalitpur Metropolitan City". */
export const LOCAL_LEVEL_KINDS = [
  'METROPOLITAN',
  'SUB_METROPOLITAN',
  'MUNICIPALITY',
  'RURAL_MUNICIPALITY',
] as const;

export type LocalLevelKind = (typeof LOCAL_LEVEL_KINDS)[number];

/** The counts the checked-in list must hold, which a test reads back from the database. */
export const NEPAL_PLACE_COUNTS = {
  provinces: 7,
  districts: 77,
  localLevels: 753,
  wards: 6743,
} as const;

/** Pokhara has the most wards of any local level. */
export const MAX_WARD = 33;

const placeIdSchema = z.int().positive();

export const wardSchema = z.int().min(1).max(MAX_WARD);

/** A name in each language, as the signs and MoFAGA's list write it. */
const names = { nameEn: z.string(), nameNe: z.string() };

export const provinceSchema = z.object({ id: placeIdSchema, ...names });

export type Province = z.infer<typeof provinceSchema>;

export const districtSchema = z.object({ id: placeIdSchema, provinceId: placeIdSchema, ...names });

export type District = z.infer<typeof districtSchema>;

/** A local level without its kind in the name: "Lalitpur", with `kind` saying which it is. */
export const localLevelSchema = z.object({
  id: placeIdSchema,
  districtId: placeIdSchema,
  kind: z.enum(LOCAL_LEVEL_KINDS),
  ...names,
  /** Its wards are numbered from 1 to this. */
  wards: z.int().min(1).max(MAX_WARD),
});

export type LocalLevel = z.infer<typeof localLevelSchema>;

/** The whole list, for a picker: by province, then district, then local level. */
export const placesSchema = z.object({
  provinces: z.array(provinceSchema),
  districts: z.array(districtSchema),
  localLevels: z.array(localLevelSchema),
});

export type Places = z.infer<typeof placesSchema>;

/** Where a function is: a local level, and its ward when the family gives one. */
export const placeSchema = z.strictObject({
  localLevelId: placeIdSchema,
  ward: wardSchema.nullable(),
});

export type Place = z.infer<typeof placeSchema>;

/** The three districts of the Kathmandu Valley, where the marketplace opens (decision 1090). */
export const VALLEY_DISTRICT_IDS: readonly number[] = [23, 27, 29];
