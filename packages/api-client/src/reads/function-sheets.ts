import { required, signedIn, unlessForbidden, type ApiClient } from '../client.js';
import { functionSheetsControllerDay, functionSheetsControllerOne } from '../generated/sdk.gen.js';
import type { FunctionSheetDayDtoOutput, FunctionSheetDtoOutput } from '../generated/types.gen.js';

/** What leaves a page with nothing to show rather than an error: no sheet, or none for this role. */
const NOTHING_TO_SHOW = new Set([403, 404, 409]);

/**
 * A day's functions, each as its sheet (doc 22, P1h; decision 680). Null for a role that can't
 * read them, and for an organisation that offers no venue.
 */
export async function getFunctionSheetDay(
  client: ApiClient,
  cookie: string,
  orgId: string,
  date?: string,
): Promise<FunctionSheetDayDtoOutput | null> {
  return unlessForbidden(
    'the day’s functions',
    await functionSheetsControllerDay({
      ...signedIn(client, cookie),
      path: { orgId },
      query: date ? { date } : {},
    }),
  );
}

/** One booking's sheet, or null when it isn't this venue's, has none, or this role can't read it. */
export async function getFunctionSheet(
  client: ApiClient,
  cookie: string,
  orgId: string,
  bookingId: string,
): Promise<FunctionSheetDtoOutput | null> {
  const reply = await functionSheetsControllerOne({
    ...signedIn(client, cookie),
    path: { orgId, bookingId },
  });

  return NOTHING_TO_SHOW.has(reply.response?.status ?? 0) ? null : required('the sheet', reply);
}
