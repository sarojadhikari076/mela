import {
  getApiClient,
  getLedgerStatement as fetchLedgerStatement,
  getLedgerSummary as fetchLedgerSummary,
  getOrganizerCheck as fetchOrganizerCheck,
  getPayouts as fetchPayouts,
} from '@mela/api-client';
import {
  bankPayoutListSchema,
  ledgerStatementSchema,
  ledgerSummarySchema,
  organizerCheckSchema,
  type LedgerStatementQuery,
  type ListPayoutsQuery,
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

/** Null for a role that may not read the organisation's payout details (decision 464). */
export async function getOrganizerCheck(organizationId: string) {
  const check = await fetchOrganizerCheck(getApiClient(), await getCookie(), organizationId);

  return check && organizerCheckSchema.parse(check);
}

/** Payouts to the bank, newest first (decision 466). Null for a role that may not read payouts. */
export async function getPayouts(organizationId: string, query: ListPayoutsQuery) {
  const payouts = await fetchPayouts(getApiClient(), await getCookie(), organizationId, query);

  return payouts && bankPayoutListSchema.parse(payouts);
}
