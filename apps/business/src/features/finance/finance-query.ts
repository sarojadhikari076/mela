import {
  ledgerControllerStatement,
  ledgerControllerSummary,
  ordersControllerSales,
  organizerCheckControllerGet,
  payoutsControllerList,
  taxReportControllerReport,
} from '@mela/api-client';
import {
  bankPayoutListSchema,
  entertainmentTaxReportSchema,
  ledgerStatementSchema,
  ledgerSummarySchema,
  organizerCheckSchema,
  salesSummarySchema,
  type CurrencyCode,
} from '@mela/contracts';
import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';

import { nextPage, PAGE_SIZE } from '../../shared/paging';
import { api } from '../../shared/session';

/** Everything read about an organisation's money, which a payout asked for or taken back changes. */
export const financeKey = (organizationId: string) => ['finance', organizationId] as const;

/** The latest payouts, enough to see where each one is; older ones are on the statement. */
const RECENT_PAYOUTS = 10;

/** What buyers paid in one currency, all time: the organisation's own unless another is asked for. */
export const salesQuery = (organizationId: string, currency: CurrencyCode | null) =>
  queryOptions({
    queryKey: [...financeKey(organizationId), 'sales', currency] as const,
    queryFn: async () => {
      const reply = await ordersControllerSales({
        client: api,
        path: { orgId: organizationId },
        query: { currency: currency ?? undefined },
        throwOnError: true,
      });

      return salesSummarySchema.parse(reply.data);
    },
  });

/** What Mela owes the organisation, or is owed, in each currency, and how proceeds are held. */
export const ledgerQuery = (organizationId: string) =>
  queryOptions({
    queryKey: [...financeKey(organizationId), 'ledger'] as const,
    queryFn: async () => {
      const reply = await ledgerControllerSummary({
        client: api,
        path: { orgId: organizationId },
        throwOnError: true,
      });

      return ledgerSummarySchema.parse(reply.data);
    },
  });

/** Every movement in one currency, the latest first, a page at a time. */
export const statementQuery = (organizationId: string, currency: CurrencyCode) =>
  infiniteQueryOptions({
    queryKey: [...financeKey(organizationId), 'statement', currency] as const,
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const reply = await ledgerControllerStatement({
        client: api,
        path: { orgId: organizationId },
        query: { currency, page: pageParam, pageSize: PAGE_SIZE },
        throwOnError: true,
      });

      return ledgerStatementSchema.parse(reply.data);
    },
    getNextPageParam: nextPage,
  });

/** Payouts to the organisation's bank, the latest first. */
export const payoutsQuery = (organizationId: string) =>
  queryOptions({
    queryKey: [...financeKey(organizationId), 'payouts'] as const,
    queryFn: async () => {
      const reply = await payoutsControllerList({
        client: api,
        path: { orgId: organizationId },
        query: { page: 1, pageSize: RECENT_PAYOUTS },
        throwOnError: true,
      });

      return bankPayoutListSchema.parse(reply.data).items;
    },
  });

/** Mela's check of the owner and the bank account, which a payout waits on (decision 466). */
export const payoutCheckQuery = (organizationId: string) =>
  queryOptions({
    queryKey: [...financeKey(organizationId), 'check'] as const,
    queryFn: async () => {
      const reply = await organizerCheckControllerGet({
        client: api,
        path: { orgId: organizationId },
        throwOnError: true,
      });

      return organizerCheckSchema.parse(reply.data);
    },
  });

/** A period's entertainment tax, as days in the organisation's country and a rate. */
export type TaxQuery = { from: string; to: string; rateBp: number | undefined };

/** What admissions in the period owe the municipality, event by event (decision 469). */
export const entertainmentTaxQuery = (organizationId: string, { from, to, rateBp }: TaxQuery) =>
  queryOptions({
    queryKey: [...financeKey(organizationId), 'tax', from, to, rateBp] as const,
    queryFn: async () => {
      const reply = await taxReportControllerReport({
        client: api,
        path: { orgId: organizationId },
        query: { from, to, rateBp },
        throwOnError: true,
      });

      return entertainmentTaxReportSchema.parse(reply.data);
    },
  });
