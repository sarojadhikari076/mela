import { createClient, createConfig, type Client } from './generated/client/index.js';
import {
  eventLifecycleControllerReadiness,
  invitationsControllerList,
  attentionControllerList,
  auditControllerList,
  eventsControllerFind,
  eventsControllerList,
  healthControllerReady,
  meControllerMe,
  optionGroupsControllerList,
  promoCodesControllerList,
  publicEventsControllerAvailability,
  publicEventsControllerFind,
  organizationsControllerList,
  organizationsControllerMembers,
  ordersControllerEventSales,
  ordersControllerFind,
  ordersControllerList,
  ordersControllerSales,
  organizationsControllerVatSettings,
  stripeControllerCurrent,
  poolsControllerList,
  ticketCategoriesControllerList,
  ticketTypesControllerList,
} from './generated/sdk.gen.js';
import type {
  AttentionListDtoOutput,
  AuditListDtoOutput,
  CurrentUserDtoOutput,
  EventDtoOutput,
  InvitationListDtoOutput,
  EventReadinessDtoOutput,
  EventListDtoOutput,
  MemberListDtoOutput,
  MembershipListDtoOutput,
  OptionGroupListDtoOutput,
  PoolListDtoOutput,
  PromoCodeListDtoOutput,
  PublicAvailabilityDtoOutput,
  PublicEventDtoOutput,
  CategoryListDtoOutput,
  ReadinessDtoOutput,
  TicketTypeListDtoOutput,
  OrderDetailDtoOutput,
  OrderListDtoOutput,
  PayoutAccountDtoOutput,
  SalesSummaryDtoOutput,
  VatSettingsDtoOutput,
} from './generated/types.gen.js';

export * from './generated/index.js';

export type ApiClient = Client;

const REQUEST_TIMEOUT_MS = 3_000;

export function createApiClient({
  baseUrl,
  fetch,
  credentials,
}: {
  baseUrl: string;
  fetch?: typeof globalThis.fetch;
  /** The browser needs `include` to send the session cookie to the API's origin. */
  credentials?: RequestCredentials;
}): ApiClient {
  return createClient(
    createConfig({ baseUrl, ...(fetch && { fetch }), ...(credentials && { credentials }) }),
  );
}

/** Returns null only when the API can't be reached. A 503 still carries a useful report. */
export async function getReadiness(client: ApiClient): Promise<ReadinessDtoOutput | null> {
  try {
    const { data, error } = await healthControllerReady({
      client,
      cache: 'no-store',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    // The client reports a network failure through `error`, instead of throwing.
    if (error instanceof Error) {
      return null;
    }

    return data ?? error;
  } catch {
    return null;
  }
}

/**
 * Returns null when there is no valid session. Any other failure throws, so an outage
 * shows an error instead of sending a signed-in organiser back to the sign-in page.
 */
export async function getCurrentUser(
  client: ApiClient,
  cookie: string,
): Promise<CurrentUserDtoOutput | null> {
  const { data, response } = await meControllerMe({
    client,
    cache: 'no-store',
    headers: { cookie },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (response?.status === 401) {
    return null;
  }

  if (!data) {
    throw new Error(`Could not load the current user: ${response?.status ?? 'no response'}`);
  }

  return data;
}

export async function listMemberships(
  client: ApiClient,
  cookie: string,
): Promise<MembershipListDtoOutput['items']> {
  const { data, response } = await organizationsControllerList({
    client,
    cache: 'no-store',
    headers: { cookie },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!data) {
    throw new Error(`Could not load organizations: ${response?.status ?? 'no response'}`);
  }

  return data.items;
}

/** Returns null when this member's role can't see codes, which isn't a failure. */
export async function listPromoCodes(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId: string,
): Promise<PromoCodeListDtoOutput['items'] | null> {
  const { data, response } = await promoCodesControllerList({
    client,
    cache: 'no-store',
    headers: { cookie },
    path: { orgId, eventId },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (response?.status === 403) {
    return null;
  }

  if (!data) {
    throw new Error(`Could not load promo codes: ${response?.status ?? 'no response'}`);
  }

  return data.items;
}

/** Returns null when this member's role can't see the log, which isn't a failure. */
export async function listAuditLog(
  client: ApiClient,
  cookie: string,
  orgId: string,
  query: { cursor?: string; category?: 'TEAM' | 'EVENTS' | 'PROMOTIONS' | 'SETTINGS' },
): Promise<AuditListDtoOutput | null> {
  const { data, response } = await auditControllerList({
    client,
    cache: 'no-store',
    headers: { cookie },
    path: { orgId },
    query,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (response?.status === 403) {
    return null;
  }

  if (!data) {
    throw new Error(`Could not load the audit log: ${response?.status ?? 'no response'}`);
  }

  return data;
}

/** Returns null when buyers can't see the event, which isn't a failure. */
export async function getPublicEvent(
  client: ApiClient,
  slug: string,
): Promise<PublicEventDtoOutput | null> {
  const { data, response } = await publicEventsControllerFind({
    client,
    path: { slug },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (response?.status === 404) {
    return null;
  }

  if (!data) {
    throw new Error(`Could not load the event: ${response?.status ?? 'no response'}`);
  }

  return data;
}

/** Returns null when there's nothing to show, which the page explains rather than failing. */
export async function getPublicAvailability(
  client: ApiClient,
  slug: string,
): Promise<PublicAvailabilityDtoOutput | null> {
  try {
    const { data } = await publicEventsControllerAvailability({
      client,
      cache: 'no-store',
      path: { slug },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    return data ?? null;
  } catch {
    return null;
  }
}

type OrdersQuery = { cursor?: string; q?: string };

/** Each of these returns null when this member's role can't see orders, which isn't a failure. */
export async function listOrders(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId: string,
  query: OrdersQuery,
): Promise<OrderListDtoOutput | null> {
  const { data, response } = await ordersControllerList({
    client,
    cache: 'no-store',
    headers: { cookie },
    path: { orgId, eventId },
    query,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (response?.status === 403) {
    return null;
  }

  if (!data) {
    throw new Error(`Could not load orders: ${response?.status ?? 'no response'}`);
  }

  return data;
}

export async function getOrder(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId: string,
  orderId: string,
): Promise<OrderDetailDtoOutput | null> {
  const { data } = await ordersControllerFind({
    client,
    cache: 'no-store',
    headers: { cookie },
    path: { orgId, eventId, orderId },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  return data ?? null;
}

export async function getEventSales(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId: string,
): Promise<SalesSummaryDtoOutput | null> {
  const { data } = await ordersControllerEventSales({
    client,
    cache: 'no-store',
    headers: { cookie },
    path: { orgId, eventId },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  return data ?? null;
}

export async function getOrganizationSales(
  client: ApiClient,
  cookie: string,
  orgId: string,
): Promise<SalesSummaryDtoOutput | null> {
  const { data } = await ordersControllerSales({
    client,
    cache: 'no-store',
    headers: { cookie },
    path: { orgId },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  return data ?? null;
}

/** Returns null when this member's role can't see it, which isn't a failure. */
export async function getPayoutAccount(
  client: ApiClient,
  cookie: string,
  orgId: string,
): Promise<PayoutAccountDtoOutput | null> {
  const { data, response } = await stripeControllerCurrent({
    client,
    cache: 'no-store',
    headers: { cookie },
    path: { orgId },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (response?.status === 403) {
    return null;
  }

  return data ?? null;
}

/** Returns null when this member's role can't see these, which isn't a failure. */
export async function getVatSettings(
  client: ApiClient,
  cookie: string,
  orgId: string,
): Promise<VatSettingsDtoOutput | null> {
  const { data, response } = await organizationsControllerVatSettings({
    client,
    cache: 'no-store',
    headers: { cookie },
    path: { orgId },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (response?.status === 403) {
    return null;
  }

  if (!data) {
    throw new Error(`Could not load VAT settings: ${response?.status ?? 'no response'}`);
  }

  return data;
}

/** Returns null when this member's role can't see the list, which isn't a failure. */
export async function listInvitations(
  client: ApiClient,
  cookie: string,
  orgId: string,
): Promise<InvitationListDtoOutput['items'] | null> {
  const { data, response } = await invitationsControllerList({
    client,
    cache: 'no-store',
    headers: { cookie },
    path: { orgId },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (response?.status === 403) {
    return null;
  }

  if (!data) {
    throw new Error(`Could not load invitations: ${response?.status ?? 'no response'}`);
  }

  return data.items;
}

/** Returns null when this member's role can't see the list, which isn't a failure. */
export async function listMembers(
  client: ApiClient,
  cookie: string,
  orgId: string,
): Promise<MemberListDtoOutput['items'] | null> {
  const { data, response } = await organizationsControllerMembers({
    client,
    cache: 'no-store',
    headers: { cookie },
    path: { orgId },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (response?.status === 403) {
    return null;
  }

  if (!data) {
    throw new Error(`Could not load members: ${response?.status ?? 'no response'}`);
  }

  return data.items;
}

export async function listEvents(
  client: ApiClient,
  cookie: string,
  orgId: string,
  cursor?: string,
): Promise<EventListDtoOutput> {
  const { data, response } = await eventsControllerList({
    client,
    cache: 'no-store',
    headers: { cookie },
    path: { orgId },
    ...(cursor && { query: { cursor } }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!data) {
    throw new Error(`Could not load events: ${response?.status ?? 'no response'}`);
  }

  return data;
}

/** Returns null when the event doesn't exist in this organization. */
export async function getEvent(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId: string,
): Promise<EventDtoOutput | null> {
  const { data, response } = await eventsControllerFind({
    client,
    cache: 'no-store',
    headers: { cookie },
    path: { orgId, eventId },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (response?.status === 404) {
    return null;
  }

  if (!data) {
    throw new Error(`Could not load the event: ${response?.status ?? 'no response'}`);
  }

  return data;
}

export async function listOptionGroups(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId: string,
): Promise<OptionGroupListDtoOutput['items']> {
  const { data, response } = await optionGroupsControllerList({
    client,
    cache: 'no-store',
    headers: { cookie },
    path: { orgId, eventId },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!data) {
    throw new Error(`Could not load options: ${response?.status ?? 'no response'}`);
  }

  return data.items;
}

export async function listPools(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId: string,
): Promise<PoolListDtoOutput['items']> {
  const { data, response } = await poolsControllerList({
    client,
    cache: 'no-store',
    headers: { cookie },
    path: { orgId, eventId },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!data) {
    throw new Error(`Could not load capacity pools: ${response?.status ?? 'no response'}`);
  }

  return data.items;
}

export async function listAttention(
  client: ApiClient,
  cookie: string,
  orgId: string,
): Promise<AttentionListDtoOutput['items']> {
  const { data, response } = await attentionControllerList({
    client,
    cache: 'no-store',
    headers: { cookie },
    path: { orgId },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!data) {
    throw new Error(`Could not load alerts: ${response?.status ?? 'no response'}`);
  }

  return data.items;
}

export async function listCategories(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId: string,
): Promise<CategoryListDtoOutput['items']> {
  const { data, response } = await ticketCategoriesControllerList({
    client,
    cache: 'no-store',
    headers: { cookie },
    path: { orgId, eventId },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!data) {
    throw new Error(`Could not load categories: ${response?.status ?? 'no response'}`);
  }

  return data.items;
}

export async function getEventReadiness(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId: string,
): Promise<EventReadinessDtoOutput> {
  const { data, response } = await eventLifecycleControllerReadiness({
    client,
    cache: 'no-store',
    headers: { cookie },
    path: { orgId, eventId },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!data) {
    throw new Error(`Could not load readiness: ${response?.status ?? 'no response'}`);
  }

  return data;
}

export async function listTicketTypes(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId: string,
): Promise<TicketTypeListDtoOutput['items']> {
  const { data, response } = await ticketTypesControllerList({
    client,
    cache: 'no-store',
    headers: { cookie },
    path: { orgId, eventId },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!data) {
    throw new Error(`Could not load tickets: ${response?.status ?? 'no response'}`);
  }

  return data.items;
}
