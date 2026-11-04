import {
  getCurrentUser as fetchCurrentUser,
  listAuditLog,
  getEventReadiness as fetchEventReadiness,
  listInvitations,
  getEvent as fetchEvent,
  listAttention,
  listCategories,
  listEvents,
  listMembers,
  listMemberships,
  listOptionGroups,
  listPools,
  listPromoBatches,
  listPromoCodes,
  listGuests,
  listIssues,
  getIssueCounts as fetchIssueCounts,
  listTicketTypes,
  getEventSales as fetchEventSales,
  getEventTrend as fetchEventTrend,
  getOrganizationSales as fetchOrganizationSales,
  getOrganizationTrend as fetchOrganizationTrend,
  getPayoutAccount,
  getSalesByEvent as fetchSalesByEvent,
  listAttendees,
  listAudience,
  listOrders,
  listOrganizationOrders,
  getVatSettings,
  getCheckinStats as fetchCheckinStats,
  listEventStaff,
  listGates,
} from '@ticketpulse/api-client';
import {
  attendeeListSchema,
  attentionListSchema,
  audienceListSchema,
  auditListSchema,
  eventListSchema,
  orderListSchema,
  promoCodeListSchema,
  guestListSchema,
  issueCountsSchema,
  issueListSchema,
  salesTrendSchema,
  vatSettingsSchema,
} from '@ticketpulse/contracts';
import type {
  ListAttendeesQuery,
  ListAudienceQuery,
  ListAuditQuery,
  ListEventsQuery,
  ListMembersQuery,
  ListOrdersQuery,
  ListOrganizationOrdersQuery,
  ListPromoCodesQuery,
  ListGuestsQuery,
  ListIssuesQuery,
} from '@ticketpulse/contracts';
import { formatLongDate } from '@ticketpulse/i18n';
import { headers } from 'next/headers';
import { cache } from 'react';

import { getApiClient } from './api';
import type { SidebarEvent } from './sidebar-event';

async function getCookie(): Promise<string> {
  return (await headers()).get('cookie') ?? '';
}

/** Asks the API, so a revoked session stops working straight away. Cached per request. */
export const getCurrentUser = cache(async () =>
  fetchCurrentUser(getApiClient(), await getCookie()),
);

export const getMemberships = cache(async () => listMemberships(getApiClient(), await getCookie()));

/** The session's choice, or the first organization if that's unset or no longer valid. */
export const getActiveMembership = cache(async () => {
  const [user, memberships] = await Promise.all([getCurrentUser(), getMemberships()]);

  return memberships.find(({ id }) => id === user?.activeOrganizationId) ?? memberships[0] ?? null;
});

export async function getMembers(organizationId: string, query: ListMembersQuery) {
  return listMembers(getApiClient(), await getCookie(), organizationId, query);
}

export async function getAuditLog(organizationId: string, query: ListAuditQuery) {
  const log = await listAuditLog(getApiClient(), await getCookie(), organizationId, query);

  // The generated client types a plain nullable string as unknown.
  return log && auditListSchema.parse(log);
}

export async function getAttendees(
  organizationId: string,
  eventId: string,
  query: ListAttendeesQuery,
) {
  const attendees = await listAttendees(
    getApiClient(),
    await getCookie(),
    organizationId,
    eventId,
    query,
  );

  return attendees && attendeeListSchema.parse(attendees);
}

export async function getOrders(organizationId: string, eventId: string, query: ListOrdersQuery) {
  const orders = await listOrders(
    getApiClient(),
    await getCookie(),
    organizationId,
    eventId,
    query,
  );

  // The generated client types a plain nullable string as unknown.
  return orders && orderListSchema.parse(orders);
}

export async function getOrganizationOrders(
  organizationId: string,
  query: ListOrganizationOrdersQuery,
) {
  const orders = await listOrganizationOrders(
    getApiClient(),
    await getCookie(),
    organizationId,
    query,
  );

  return orders && orderListSchema.parse(orders);
}

export async function getAudience(organizationId: string, query: ListAudienceQuery) {
  const audience = await listAudience(getApiClient(), await getCookie(), organizationId, query);

  return audience && audienceListSchema.parse(audience);
}

export async function getEventSales(organizationId: string, eventId: string) {
  return fetchEventSales(getApiClient(), await getCookie(), organizationId, eventId);
}

export async function getOrganizationSales(organizationId: string) {
  return fetchOrganizationSales(getApiClient(), await getCookie(), organizationId);
}

export async function getEventTrend(organizationId: string, eventId: string, days?: number) {
  const trend = await fetchEventTrend(
    getApiClient(),
    await getCookie(),
    organizationId,
    eventId,
    days,
  );

  return trend && salesTrendSchema.parse(trend);
}

export async function getOrganizationTrend(organizationId: string, days?: number) {
  const trend = await fetchOrganizationTrend(
    getApiClient(),
    await getCookie(),
    organizationId,
    days,
  );

  return trend && salesTrendSchema.parse(trend);
}

export async function getSalesByEvent(organizationId: string) {
  return fetchSalesByEvent(getApiClient(), await getCookie(), organizationId);
}

export async function getOrganizationPayouts(organizationId: string) {
  return getPayoutAccount(getApiClient(), await getCookie(), organizationId);
}

export async function getOrganizationVat(organizationId: string) {
  const settings = await getVatSettings(getApiClient(), await getCookie(), organizationId);

  // The generated client types a plain nullable string as unknown.
  return settings && vatSettingsSchema.parse(settings);
}

export async function getInvitations(organizationId: string) {
  return listInvitations(getApiClient(), await getCookie(), organizationId);
}

export async function getEvents(organizationId: string, query: ListEventsQuery) {
  const events = await listEvents(getApiClient(), await getCookie(), organizationId, query);

  return eventListSchema.parse(events);
}

const SIDEBAR_EVENT_LIMIT = 100;

/** Enough for the sidebar's picker. Formatted here, because browsers name timezones differently. */
export async function getSidebarEvents(organizationId: string): Promise<SidebarEvent[]> {
  const { items } = await getEvents(organizationId, {
    page: 1,
    pageSize: SIDEBAR_EVENT_LIMIT,
    sort: 'startsAt',
    dir: 'asc',
  });

  return items.map(({ id, slug, name, status, startsAt, timezone, coverImageUrl }) => ({
    id,
    slug,
    name,
    status,
    startsAt,
    startsLabel: formatLongDate(startsAt, { timeZone: timezone }),
    coverImageUrl,
  }));
}

/** Cached, because the layout and the page both need it. */
export const getEvent = cache(async (organizationId: string, eventId: string) =>
  fetchEvent(getApiClient(), await getCookie(), organizationId, eventId),
);

/** Cached, because the layout and the page both need it. */
export const getEventReadiness = cache(async (organizationId: string, eventId: string) =>
  fetchEventReadiness(getApiClient(), await getCookie(), organizationId, eventId),
);

export async function getPromoBatches(organizationId: string, eventId: string) {
  const batches = await listPromoBatches(
    getApiClient(),
    await getCookie(),
    organizationId,
    eventId,
  );

  return batches?.items ?? [];
}

export async function getPromoCodes(
  organizationId: string,
  eventId: string,
  query: ListPromoCodesQuery,
) {
  const codes = await listPromoCodes(
    getApiClient(),
    await getCookie(),
    organizationId,
    eventId,
    query,
  );

  // The generated client types a plain nullable value as unknown.
  return codes && promoCodeListSchema.parse(codes);
}

/** Null for a role that doesn't work reports (doc 14, decision 267). */
export async function getIssues(organizationId: string, query: ListIssuesQuery) {
  const { needsReply, ...rest } = query;
  const issues = await listIssues(getApiClient(), await getCookie(), organizationId, {
    ...rest,
    // The address carries it as text, as the API reads it.
    ...(needsReply !== undefined && { needsReply: needsReply ? 'true' : 'false' }),
  });

  return issues && issueListSchema.parse(issues);
}

export async function getIssueCounts(organizationId: string, eventId?: string) {
  const counts = await fetchIssueCounts(getApiClient(), await getCookie(), organizationId, eventId);

  return counts && issueCountsSchema.parse(counts);
}

export async function getGuests(organizationId: string, eventId: string, query: ListGuestsQuery) {
  const guests = await listGuests(
    getApiClient(),
    await getCookie(),
    organizationId,
    eventId,
    query,
  );

  return guests && guestListSchema.parse(guests);
}

export async function getPools(organizationId: string, eventId: string) {
  return listPools(getApiClient(), await getCookie(), organizationId, eventId);
}

export async function getOptionGroups(organizationId: string, eventId: string) {
  return listOptionGroups(getApiClient(), await getCookie(), organizationId, eventId);
}

export async function getAttention(organizationId: string) {
  const items = await listAttention(getApiClient(), await getCookie(), organizationId);

  // The generated client types a plain nullable string as unknown.
  return attentionListSchema.parse({ items }).items;
}

export async function getCategories(organizationId: string, eventId: string) {
  return listCategories(getApiClient(), await getCookie(), organizationId, eventId);
}

export async function getTicketTypes(organizationId: string, eventId: string) {
  return listTicketTypes(getApiClient(), await getCookie(), organizationId, eventId);
}

/** Null when the role can't see gates, which only finance can't. */
export async function getGates(organizationId: string, eventId: string) {
  return (
    (await listGates(getApiClient(), await getCookie(), organizationId, eventId))?.items ?? null
  );
}

/** Null when the role can't decide who works the door. */
export async function getEventStaff(organizationId: string, eventId: string) {
  return listEventStaff(getApiClient(), await getCookie(), organizationId, eventId);
}

export async function getCheckinStats(organizationId: string, eventId: string) {
  return fetchCheckinStats(getApiClient(), await getCookie(), organizationId, eventId);
}
