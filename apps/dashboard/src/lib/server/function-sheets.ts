import {
  getApiClient,
  getFunctionSheet as fetchFunctionSheet,
  getFunctionSheetDay as fetchFunctionSheetDay,
} from '@mela/api-client';
import { functionSheetDaySchema, functionSheetSchema } from '@mela/contracts';

import { getCookie } from './request-cookie';

/** A day, or a run of days from `date` to `to`. */
type FunctionDaysArgs = { date?: string; to?: string };

/** A day's function sheets, or a run of days' (decisions 680, 826); null for a role that can't. */
export async function getFunctionSheetDay(organizationId: string, days: FunctionDaysArgs) {
  const day = await fetchFunctionSheetDay(getApiClient(), await getCookie(), organizationId, days);

  return day && functionSheetDaySchema.parse(day);
}

/** One booking's function sheet, or null when there is none for this reader. */
export async function getFunctionSheet(organizationId: string, bookingId: string) {
  const sheet = await fetchFunctionSheet(
    getApiClient(),
    await getCookie(),
    organizationId,
    bookingId,
  );

  return sheet && functionSheetSchema.parse(sheet);
}
