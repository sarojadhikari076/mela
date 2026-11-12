import { getApiClient, getEntertainmentTax as fetchEntertainmentTax } from '@mela/api-client';
import { entertainmentTaxReportSchema, type EntertainmentTaxQuery } from '@mela/contracts';

import { getCookie } from './request-cookie';

/** Null for a role that may not see tax figures (decision 469). */
export async function getEntertainmentTax(organizationId: string, query: EntertainmentTaxQuery) {
  const report = await fetchEntertainmentTax(
    getApiClient(),
    await getCookie(),
    organizationId,
    query,
  );

  return report && entertainmentTaxReportSchema.parse(report);
}
