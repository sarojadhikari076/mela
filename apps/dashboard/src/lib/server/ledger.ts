import {
  getApiClient,
  getLedgerStatement as fetchLedgerStatement,
  getLedgerSummary as fetchLedgerSummary,
} from '@mela/api-client';
import {
  ledgerStatementSchema,
  ledgerSummarySchema,
  type LedgerStatementQuery,
} from '@mela/contracts';

import { getCookie } from './request-cookie';

/** Null for a role that may not read payouts (decision 463). */
export async function getLedgerSummary(organizationId: string) {
  const summary = await fetchLedgerSummary(getApiClient(), await getCookie(), organizationId);

  return summary && ledgerSummarySchema.parse(summary);
}

export async function getLedgerStatement(organizationId: string, query: LedgerStatementQuery) {
  const statement = await fetchLedgerStatement(
    getApiClient(),
    await getCookie(),
    organizationId,
    query,
  );

  // The generated client types a plain nullable string as unknown.
  return statement && ledgerStatementSchema.parse(statement);
}
