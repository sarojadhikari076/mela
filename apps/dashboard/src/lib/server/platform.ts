import {
  getApiClient,
  problemOf,
  platformControllerAuditLog,
  platformControllerDescribeSystem,
  platformControllerOrders,
  platformControllerOverview,
  platformDiscoveryControllerOverview,
  platformEventsControllerList,
  platformAnnouncementsControllerList,
  platformComplaintsControllerFind,
  platformComplaintsControllerList,
  platformOrganizationPolicyControllerPolicy,
  platformSaaitControllerYear,
  platformSettingsControllerList,
  platformOrganizationsControllerFind,
  platformOrganizationsControllerList,
  platformUsersControllerFind,
  platformUsersControllerList,
  platformVendorInterestControllerList,
} from '@mela/api-client';
import {
  safeReturnPath,
  platformAuditListSchema,
  platformDiscoverySchema,
  platformEventListSchema,
  platformOrderListSchema,
  platformOrganizationDetailSchema,
  platformOrganizationListSchema,
  platformAnnouncementListSchema,
  platformComplaintDetailSchema,
  platformComplaintListSchema,
  type ListPlatformComplaintsQuery,
  platformOrganizationPolicySchema,
  saaitYearSchema,
  platformSettingListSchema,
  platformOverviewSchema,
  platformSystemSchema,
  platformUserDetailSchema,
  platformUserListSchema,
  platformVendorInterestListSchema,
  type ListPlatformAuditQuery,
  type ListPlatformEventsQuery,
  type ListPlatformOrdersQuery,
  type ListPlatformOrganizationsQuery,
  type ListPlatformUsersQuery,
  type ListPlatformVendorInterestQuery,
  type CurrencyCode,
} from '@mela/contracts';
import type { Route } from 'next';
import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import type { z } from 'zod';

import { nextQuery } from '../auth-params';
import { stepUpOf } from '../step-up-kind';

import { RETURN_PATH_HEADER } from './return-path';

const REQUEST_TIMEOUT_MS = 10_000;

export async function signedIn() {
  return {
    client: getApiClient(),
    cache: 'no-store' as const,
    headers: { cookie: (await headers()).get('cookie') ?? '' },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  };
}

/**
 * Where staff whose session hasn't passed two-step pass it (ADR 0015), coming back to the page
 * that was refused once it has.
 */
async function twoStepReturningHere(): Promise<Route> {
  const here =
    safeReturnPath((await headers()).get(RETURN_PATH_HEADER) ?? undefined) ?? '/platform';

  return `/platform/two-step${nextQuery(here)}` as Route;
}

/**
 * Parsed with the shared schema, which also gives nullable strings back their type. A 404 is a
 * missing record, or someone who isn't staff, and both show Not found. A refusal for want of a
 * second step goes to the page that says so (decision 907): the console's pages render beside its
 * layout, not inside it, so this is the one place every read meets. Anything else is an error.
 */
export async function read<Schema extends z.ZodType>(
  schema: Schema,
  what: string,
  request: Promise<{ data?: unknown; error?: unknown; response?: Response }>,
): Promise<z.output<Schema>> {
  const { data, error, response } = await request;

  if (response?.status === 404) {
    notFound();
  }

  if (stepUpOf(response?.status, problemOf(error).code)) {
    redirect(await twoStepReturningHere());
  }

  if (!response?.ok || data === undefined) {
    throw new Error(`Could not load ${what}: ${String(response?.status ?? 'no response')}`);
  }

  return schema.parse(data);
}

/** The Discovery page: the featured shelf, what could join it, and the cities (decision 533). */
export async function getPlatformDiscovery() {
  return read(
    platformDiscoverySchema,
    'discovery',
    platformDiscoveryControllerOverview(await signedIn()),
  );
}

/** In one currency at a time; left out, the one with the most orders (decision 431). */
export async function getPlatformOverview(currency?: CurrencyCode) {
  return read(
    platformOverviewSchema,
    'the platform overview',
    platformControllerOverview({
      ...(await signedIn()),
      ...(currency !== undefined && { query: { currency } }),
    }),
  );
}

export async function getPlatformOrganizations(query: ListPlatformOrganizationsQuery) {
  return read(
    platformOrganizationListSchema,
    'organisations',
    platformOrganizationsControllerList({ ...(await signedIn()), query }),
  );
}

export async function getPlatformOrganization(id: string) {
  return read(
    platformOrganizationDetailSchema,
    'the organisation',
    platformOrganizationsControllerFind({ ...(await signedIn()), path: { id } }),
  );
}

/** Its policy, its fees now, and its fee overrides, for the Policy panel. */
export async function getPlatformOrganizationPolicy(id: string) {
  return read(
    platformOrganizationPolicySchema,
    'the organisation’s terms',
    platformOrganizationPolicyControllerPolicy({ ...(await signedIn()), path: { id } }),
  );
}

export async function getPlatformEvents(query: ListPlatformEventsQuery) {
  return read(
    platformEventListSchema,
    'events',
    platformEventsControllerList({ ...(await signedIn()), query }),
  );
}

export async function getPlatformUsers(query: ListPlatformUsersQuery) {
  return read(
    platformUserListSchema,
    'people',
    platformUsersControllerList({ ...(await signedIn()), query }),
  );
}

export async function getPlatformUser(id: string) {
  return read(
    platformUserDetailSchema,
    'the person',
    platformUsersControllerFind({ ...(await signedIn()), path: { id } }),
  );
}

export async function getPlatformOrders(query: ListPlatformOrdersQuery) {
  return read(
    platformOrderListSchema,
    'orders',
    platformControllerOrders({ ...(await signedIn()), query }),
  );
}

export async function getPlatformAuditLog(query: ListPlatformAuditQuery) {
  return read(
    platformAuditListSchema,
    'the platform log',
    platformControllerAuditLog({ ...(await signedIn()), query }),
  );
}

export async function getPlatformSystem() {
  return read(
    platformSystemSchema,
    'the system report',
    platformControllerDescribeSystem(await signedIn()),
  );
}

export async function getPlatformSettings() {
  return read(
    platformSettingListSchema,
    'the settings',
    platformSettingsControllerList(await signedIn()),
  );
}

export async function getPlatformAnnouncements() {
  return read(
    platformAnnouncementListSchema,
    'the notices',
    platformAnnouncementsControllerList(await signedIn()),
  );
}

export async function getPlatformComplaints(query: ListPlatformComplaintsQuery) {
  return read(
    platformComplaintListSchema,
    'complaints',
    platformComplaintsControllerList({ ...(await signedIn()), query }),
  );
}

/** The vendor waitlist, newest first, with how many offer each service where (decision 1104). */
export async function getPlatformVendorInterest(query: ListPlatformVendorInterestQuery) {
  return read(
    platformVendorInterestListSchema,
    'vendor waitlist',
    platformVendorInterestControllerList({ ...(await signedIn()), query }),
  );
}

export async function getPlatformComplaint(id: string) {
  return read(
    platformComplaintDetailSchema,
    'the complaint',
    platformComplaintsControllerFind({ ...(await signedIn()), path: { id } }),
  );
}

/** One Bikram Sambat year's saait dates, and every year that has any (decision 676). */
export async function getSaaitYear(year: number) {
  return read(
    saaitYearSchema,
    'the saait dates',
    platformSaaitControllerYear({ ...(await signedIn()), query: { year } }),
  );
}
