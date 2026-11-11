import { z } from 'zod';

/**
 * The null half of `orNull`. Its title is never published: nestjs-zod's OpenAPI 3.0 downgrade
 * drops this branch and keeps the other one with `nullable: true`. It is here only because an
 * `anyOf` is what Zod emits when a branch carries metadata, and `anyOf` is the spelling that
 * survives the downgrade.
 */
const NULL_BRANCH = z.null().meta({ title: 'null' });

/**
 * `Inner | null`, written so the published API document can say so.
 *
 * Not `inner.nullable()`. Zod collapses a nullable value whose inner type carries no constraint
 * and no metadata into `type: ['string', 'null']`, which is JSON Schema 2020-12. nestjs-zod
 * 5.5.0's 3.0 downgrade translates only the `anyOf` spelling, so the array form would reach
 * `@nestjs/swagger` untouched and come out as `type: 'array', items: { type: 'string' }`: a field
 * that is a string or null, published and generated into every client as an array of strings.
 * Doc 14, decision 297.
 *
 * `inner.nullable()` stays correct for an inner type that already has a format, a pattern or a
 * bound, because Zod writes those as `anyOf` already. `nullable-spelling.spec.ts` is what notices
 * if one slips back.
 */
export function orNull<Inner extends z.ZodType>(inner: Inner) {
  return z.union([inner, NULL_BRANCH]);
}
