import type { z } from 'zod';

/**
 * A page's query string as Next.js hands it over. A repeated parameter arrives as an array, which
 * is why nothing reads one of these directly: `readListParams` narrows it against the API's schema.
 */
export type ListQuery = Record<string, string | string[] | undefined>;

/** Repeating a parameter in an address makes an array, and only the first one counts. */
const single = (params: ListQuery) =>
  Object.fromEntries(
    Object.entries(params).map(([key, value]) => [key, Array.isArray(value) ? value[0] : value]),
  );

/**
 * Reads a list's address against its API schema. A hand-edited or out-of-date value, and any
 * parameter the schema doesn't know, is dropped, so the page falls back to its default for that one
 * setting instead of an error.
 */
export function readListParams<Schema extends z.ZodType<object>>(
  schema: Schema,
  params: ListQuery,
): z.output<Schema> {
  const values = single(params);
  const parsed = schema.safeParse(values);

  if (parsed.success) {
    return parsed.data;
  }

  // The query schemas are strict (decision 551), so an address with a parameter they don't know,
  // such as `?order=` on a link to an order, is refused as a whole. Here it is only dropped.
  const refused = new Set(
    parsed.error.issues.flatMap((issue) =>
      issue.code === 'unrecognized_keys' ? issue.keys : [issue.path[0]],
    ),
  );

  return schema.parse(
    Object.fromEntries(Object.entries(values).filter(([key]) => !refused.has(key))),
  );
}
