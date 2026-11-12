import { signedIn, unlessForbidden, type ApiClient } from '../client.js';
import {
  ledgerControllerStatement,
  ledgerControllerSummary,
  organizerCheckControllerGet,
} from '../generated/sdk.gen.js';
import type {
  LedgerControllerStatementData,
  LedgerStatementDtoOutput,
  LedgerSummaryDtoOutput,
  OrganizerCheckDtoOutput,
} from '../generated/types.gen.js';

/** What Mela owes the organisation, per currency (decision 463). Null for a role that can't see it. */
export async function getLedgerSummary(
  client: ApiClient,
  cookie: string,
  orgId: string,
): Promise<LedgerSummaryDtoOutput | null> {
  return unlessForbidden(
    'payouts',
    await ledgerControllerSummary({ ...signedIn(client, cookie), path: { orgId } }),
  );
}

export async function getLedgerStatement(
  client: ApiClient,
  cookie: string,
  orgId: string,
  query: LedgerControllerStatementData['query'],
): Promise<LedgerStatementDtoOutput | null> {
  return unlessForbidden(
    'payouts',
    await ledgerControllerStatement({ ...signedIn(client, cookie), path: { orgId }, query }),
  );
}

/** The organisation's identity check (decision 464). Null for a role that can't see it. */
export async function getOrganizerCheck(
  client: ApiClient,
  cookie: string,
  orgId: string,
): Promise<OrganizerCheckDtoOutput | null> {
  return unlessForbidden(
    'the identity check',
    await organizerCheckControllerGet({ ...signedIn(client, cookie), path: { orgId } }),
  );
}
