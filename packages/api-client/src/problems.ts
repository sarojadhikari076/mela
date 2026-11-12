import { fieldProblemsOf, type FieldProblem } from '@mela/contracts';

import type { Reply } from './client.js';

const UNREACHABLE = "We couldn't reach the server. Nothing has changed.";

export type Attempt<Data> =
  | { ok: true; data: Data | undefined }
  | {
      ok: false;
      message: string;
      code: string | null;
      status: number | null;
      /** The problem's own detail, such as which limit refused it (decision 496). */
      meta: unknown;
      /** The fields a validation failure named, so a form can show each against its own field. */
      fields: FieldProblem[];
    };

/** The API's own words for a refused request, or the fallback when it gave none. */
export function problemMessage(problem: unknown, fallback: string = UNREACHABLE): string {
  const { detail, title } = (problem ?? {}) as { detail?: string; title?: string };

  return detail ?? title ?? fallback;
}

/**
 * What a query's thrown error means, in the shape `attempt` gives a form. The generated query
 * functions use `throwOnError`, so what reaches a hook is the API's problem body itself.
 */
export function problemOf(
  error: unknown,
  unreachable: string = UNREACHABLE,
): { message: string; code: string | null; status: number | null; meta: unknown } {
  const { code, status, meta } = (error ?? {}) as {
    code?: string;
    status?: number;
    meta?: unknown;
  };

  return {
    message: problemMessage(error, unreachable),
    code: code ?? null,
    status: typeof status === 'number' ? status : null,
    meta: meta ?? null,
  };
}

/**
 * Runs one browser request and says how it went, so a form only handles the two outcomes. A
 * refusal carries the API's words and code. Anything else becomes `unreachable`.
 */
export async function attempt<Data>(
  request: () => Promise<Reply<Data> & { error?: unknown }>,
  unreachable: string = UNREACHABLE,
): Promise<Attempt<Data>> {
  try {
    const { data, error, response } = await request();

    if (response?.ok) {
      return { ok: true, data };
    }

    // `meta` is the problem's own detail, such as which limit refused it (decision 496).
    const { code, meta } = (error ?? {}) as { code?: string; meta?: unknown };

    return {
      ok: false,
      message: problemMessage(error, unreachable),
      code: code ?? null,
      status: response?.status ?? null,
      meta: meta ?? null,
      fields: fieldProblemsOf(error),
    };
  } catch {
    return { ok: false, message: unreachable, code: null, status: null, meta: null, fields: [] };
  }
}
