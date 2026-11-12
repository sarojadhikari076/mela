import { signedIn, unlessForbidden, type ApiClient } from '../client.js';
import { taxReportControllerReport } from '../generated/sdk.gen.js';
import type {
  EntertainmentTaxReportDtoOutput,
  TaxReportControllerReportData,
} from '../generated/types.gen.js';

/** The entertainment-tax report (decision 469). Null for a role that can't see tax figures. */
export async function getEntertainmentTax(
  client: ApiClient,
  cookie: string,
  orgId: string,
  query: TaxReportControllerReportData['query'],
): Promise<EntertainmentTaxReportDtoOutput | null> {
  return unlessForbidden(
    'the entertainment-tax report',
    await taxReportControllerReport({ ...signedIn(client, cookie), path: { orgId }, query }),
  );
}
