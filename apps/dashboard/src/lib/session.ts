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
  listPromoCodes,
  listTicketTypes,
  getEventSales as fetchEventSales,
  getOrder as fetchOrder,
  getOrganizationSales as fetchOrganizationSales,
  getPayoutAccount,
  listOrders,
  getVatSettings,
} from '@ticketpulse/api-client';
import {
  attentionListSchema,
  auditListSchema,
  orderDetailSchema,
  orderListSchema,
  promoCodeListSchema,
  vatSettingsSchema,
  type AuditCategory,
} from '@ticketpulse/contracts';
import { headers } from 'next/headers';
import { cache } from 'react';

import { getApiClient } from './api';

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

export async function getMembers(organizationId: string) {
  return listMembers(getApiClient(), await getCookie(), organizationId);
}

export async function getAuditLog(
  organizationId: string,
  query: { cursor?: string; category?: AuditCategory },
) {
  const log = await listAuditLog(getApiClient(), await getCookie(), organizationId, query);

  // The generated client types a plain nullable string as unknown.
  return log && auditListSchema.parse(log);
}

export async function getOrders(
  organizationId: string,
  eventId: string,
  query: { cursor?: string; q?: string },
) {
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

export async function getOrder(organizationId: string, eventId: string, orderId: string) {
  const order = await fetchOrder(
    getApiClient(),
    await getCookie(),
    organizationId,
    eventId,
    orderId,
  );

  return order && orderDetailSchema.parse(order);
}

export async function getEventSales(organizationId: string, eventId: string) {
  return fetchEventSales(getApiClient(), await getCookie(), organizationId, eventId);
}

export async function getOrganizationSales(organizationId: string) {
  return fetchOrganizationSales(getApiClient(), await getCookie(), organizationId);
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

export async function getEvents(organizationId: string, cursor?: string) {
  return listEvents(getApiClient(), await getCookie(), organizationId, cursor);
}

/** Cached, because the layout and the page both need it. */
export const getEvent = cache(async (organizationId: string, eventId: string) =>
  fetchEvent(getApiClient(), await getCookie(), organizationId, eventId),
);

/** Cached, because the layout and the page both need it. */
export const getEventReadiness = cache(async (organizationId: string, eventId: string) =>
  fetchEventReadiness(getApiClient(), await getCookie(), organizationId, eventId),
);

export async function getPromoCodes(organizationId: string, eventId: string) {
  const codes = await listPromoCodes(getApiClient(), await getCookie(), organizationId, eventId);

  // The generated client types a plain nullable value as unknown.
  return codes && promoCodeListSchema.parse({ items: codes }).items;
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
