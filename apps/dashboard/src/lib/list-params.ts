import type { z } from 'zod';

type RawParams = Record<string, string | string[] | undefined>;

/** Repeating a parameter in an address makes an array, and only the first one counts. */
const single = (params: RawParams) =>
  Object.fromEntries(
    Object.entries(params).map(([key, value]) => [key, Array.isArray(value) ? value[0] : value]),
  );

/**
 * Reads a list's address against its API schema. A hand-edited or out-of-date value is dropped, so
 * the page falls back to its default for that one setting instead of an error.
 */
export function readListParams<Schema extends z.ZodType<object>>(
  schema: Schema,
  params: RawParams,
): z.output<Schema> {
  const values = single(params);
  const parsed = schema.safeParse(values);

  if (parsed.success) {
    return parsed.data;
  }

  const refused = new Set(parsed.error.issues.map(({ path }) => path[0]));

  return schema.parse(
    Object.fromEntries(Object.entries(values).filter(([key]) => !refused.has(key))),
  );
}
