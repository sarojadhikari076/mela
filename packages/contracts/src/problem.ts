import { z } from 'zod';

/** An RFC 9457 error response. `code` is stable, so clients can branch on it. */
export const problemSchema = z.object({
  type: z.url(),
  title: z.string(),
  status: z.number().int(),
  code: z.string(),
  detail: z.string().optional(),
  requestId: z.string().optional(),
  meta: z.record(z.string(), z.unknown()).optional(),
});

export type Problem = z.infer<typeof problemSchema>;

/** One field the API refused, as a `VALIDATION_FAILED` problem lists it in `meta.fields`. */
export const fieldProblemSchema = z.object({ path: z.string(), message: z.string() });

export type FieldProblem = z.infer<typeof fieldProblemSchema>;

/**
 * The fields a refused request named, or none. Read loosely, because it runs on whatever the
 * server answered, including a proxy's error page, and must never throw in a form's failure path.
 */
export function fieldProblemsOf(problem: unknown): FieldProblem[] {
  const meta = (problem as { meta?: { fields?: unknown } } | null | undefined)?.meta;
  const parsed = z.array(fieldProblemSchema).safeParse(meta?.fields);

  return parsed.success ? parsed.data : [];
}
