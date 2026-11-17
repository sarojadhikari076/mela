import {
  getApiClient,
  getFunctionSheet as fetchFunctionSheet,
  getFunctionSheetDay as fetchFunctionSheetDay,
} from '@mela/api-client';
import { functionSheetDaySchema, functionSheetSchema } from '@mela/contracts';

import { getCookie } from './request-cookie';

/** A day's function sheets (decision 680), or null for a role that may not read them. */
export async function getFunctionSheetDay(organizationId: string, date?: string) {
  const day = await fetchFunctionSheetDay(getApiClient(), await getCookie(), organizationId, date);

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
