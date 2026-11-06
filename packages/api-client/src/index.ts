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
  signInMethodsControllerMethods,
  optionGroupsControllerList,
  promoCodesControllerBatches,
  promoCodesControllerList,
  guestsControllerList,
  issuesControllerCounts,
  issuesControllerList,
  publicEventsControllerAvailability,
  publicEventsControllerFind,
  publicEventsControllerList,
  organizationsControllerMembers,
  ordersControllerAudience,
  ordersControllerEventSales,
  ordersControllerEventTrend,
  ordersControllerAttendees,
  ordersControllerList,
  ordersControllerListAll,
  ordersControllerSales,
  ordersControllerSalesByEvent,
  ordersControllerTrend,
  organizationsControllerVatSettings,
  stripeControllerCurrent,
  poolsControllerList,
  ticketCategoriesControllerList,
  ticketTypesControllerList,
  checkinControllerStats,
  doorControllerListGates,
  doorControllerListStaff,
} from './generated/sdk.gen.js';
import type {
  CheckinStatsDtoOutput,
  EventStaffListDtoOutput,
  GateListDtoOutput,
  AttentionListDtoOutput,
  AudienceListDtoOutput,
  AuditControllerListData,
  AuditListDtoOutput,
  CurrentUserDtoOutput,
  EventDtoOutput,
  InvitationListDtoOutput,
  EventReadinessDtoOutput,
  EventListDtoOutput,
  EventSalesListDtoOutput,
  EventsControllerListData,
  MemberListDtoOutput,
  OrdersControllerAudienceData,
  OrdersControllerListAllData,
  OrdersControllerListData,
  OrganizationsControllerMembersData,
  PromoCodesControllerListData,
  GuestsControllerListData,
  IssueCountsDtoOutput,
  IssueListDtoOutput,
  IssuesControllerListData,
  GuestListDtoOutput,
  OptionGroupListDtoOutput,
  PoolListDtoOutput,
  PromoBatchListDtoOutput,
  PromoCodeListDtoOutput,
  PublicAvailabilityDtoOutput,
  PublicEventDtoOutput,
  PublicEventListDtoOutput,
  CategoryListDtoOutput,
  ReadinessDtoOutput,
  TicketTypeListDtoOutput,
  AttendeeListDtoOutput,
  OrderListDtoOutput,
  OrdersControllerAttendeesData,
  PayoutAccountDtoOutput,
  SalesSummaryDtoOutput,
  SalesTrendDtoOutput,
  VatSettingsDtoOutput,
} from './generated/types.gen.js';

export * from './generated/index.js';

export type ApiClient = Client;

/** A stopped API refuses at once, so this only cuts off one that is stuck. Doc 14, decision 285. */
const REQUEST_TIMEOUT_MS = 10_000;
const UNREACHABLE = "We couldn't reach the server. Nothing has changed.";

type CreateApiClientArgs = {
  baseUrl: string;
  fetch?: typeof globalThis.fetch;
  /** The browser needs `include` to send the session cookie to the API's origin. */
  credentials?: RequestCredentials;
};

export function createApiClient({ baseUrl, fetch, credentials }: CreateApiClientArgs): ApiClient {
  return createClient(
    createConfig({ baseUrl, ...(fetch && { fetch }), ...(credentials && { credentials }) }),
  );
}

/**
 * For server code in the Next.js apps. `API_URL` is read on each call, so a build doesn't need to
 * know where the API runs.
 */
export function getApiClient(): ApiClient {
  const baseUrl = process.env.API_URL;

  if (!baseUrl) {
    throw new Error('API_URL is not set');
  }

  return createApiClient({ baseUrl });
}

type Reply<Data> = { data?: Data; response?: Response };

/** What every signed-in read sends. Never cached, because it's one person's view of the data. */
const signedIn = (client: ApiClient, cookie: string) => ({
  client,
  cache: 'no-store' as const,
  headers: { cookie },
  signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
});

/** A failure throws, so the page's error boundary shows it. */
function required<Data>(what: string, { data, response }: Reply<Data>): Data {
  if (!data) {
    throw new Error(`Could not load ${what}: ${response?.status ?? 'no response'}`);
  }

  return data;
}

/** Null when this member's role can't see it, which isn't a failure. */
const unlessForbidden = <Data>(what: string, reply: Reply<Data>): Data | null =>
  reply.response?.status === 403 ? null : required(what, reply);

const unlessMissing = <Data>(what: string, reply: Reply<Data>): Data | null =>
  reply.response?.status === 404 ? null : required(what, reply);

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

const NO_SIGN_IN_METHODS = { google: false, apple: false };

/** Falls back to password only, so the sign-in page still works when the API can't say. */
export async function getSignInMethods(
  client: ApiClient,
): Promise<{ google: boolean; apple: boolean }> {
  try {
    const { data } = await signInMethodsControllerMethods({
      client,
      cache: 'no-store',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    return data ?? NO_SIGN_IN_METHODS;
  } catch {
    return NO_SIGN_IN_METHODS;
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
  const reply = await meControllerMe(signedIn(client, cookie));

  return reply.response?.status === 401 ? null : required('the current user', reply);
}

export async function listPromoBatches(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId: string,
): Promise<PromoBatchListDtoOutput | null> {
  return unlessForbidden(
    'promo batches',
    await promoCodesControllerBatches({ ...signedIn(client, cookie), path: { orgId, eventId } }),
  );
}

export async function listPromoCodes(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId: string,
  query: PromoCodesControllerListData['query'],
): Promise<PromoCodeListDtoOutput | null> {
  return unlessForbidden(
    'promo codes',
    await promoCodesControllerList({
      ...signedIn(client, cookie),
      path: { orgId, eventId },
      query,
    }),
  );
}

export async function listGuests(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId: string,
  query: GuestsControllerListData['query'],
): Promise<GuestListDtoOutput | null> {
  return unlessForbidden(
    'guests',
    await guestsControllerList({
      ...signedIn(client, cookie),
      path: { orgId, eventId },
      query,
    }),
  );
}

export async function listIssues(
  client: ApiClient,
  cookie: string,
  orgId: string,
  query: IssuesControllerListData['query'],
): Promise<IssueListDtoOutput | null> {
  return unlessForbidden(
    'reports',
    await issuesControllerList({ ...signedIn(client, cookie), path: { orgId }, query }),
  );
}

/** For the sidebar and the bell. Null for a role that doesn't work reports. */
export async function getIssueCounts(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId?: string,
): Promise<IssueCountsDtoOutput | null> {
  return unlessForbidden(
    'reports',
    await issuesControllerCounts({
      ...signedIn(client, cookie),
      path: { orgId },
      query: eventId ? { eventId } : {},
    }),
  );
}

export async function listAuditLog(
  client: ApiClient,
  cookie: string,
  orgId: string,
  query: AuditControllerListData['query'],
): Promise<AuditListDtoOutput | null> {
  return unlessForbidden(
    'the audit log',
    await auditControllerList({ ...signedIn(client, cookie), path: { orgId }, query }),
  );
}

/** Returns null when buyers can't see the event, which isn't a failure. */
export async function getPublicEvent(
  client: ApiClient,
  slug: string,
): Promise<PublicEventDtoOutput | null> {
  return unlessMissing(
    'the event',
    await publicEventsControllerFind({
      client,
      path: { slug },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    }),
  );
}

/** Returns null when the API can't be reached, so a home page never fails over a list. */
export async function listPublicEvents(
  client: ApiClient,
): Promise<PublicEventListDtoOutput | null> {
  try {
    const { data } = await publicEventsControllerList({
      client,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    return data ?? null;
  } catch {
    return null;
  }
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

export async function listAttendees(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId: string,
  query: OrdersControllerAttendeesData['query'],
): Promise<AttendeeListDtoOutput | null> {
  return unlessForbidden(
    'attendees',
    await ordersControllerAttendees({
      ...signedIn(client, cookie),
      path: { orgId, eventId },
      query,
    }),
  );
}

export async function listOrders(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId: string,
  query: OrdersControllerListData['query'],
): Promise<OrderListDtoOutput | null> {
  return unlessForbidden(
    'orders',
    await ordersControllerList({ ...signedIn(client, cookie), path: { orgId, eventId }, query }),
  );
}

export async function listOrganizationOrders(
  client: ApiClient,
  cookie: string,
  orgId: string,
  query: OrdersControllerListAllData['query'],
): Promise<OrderListDtoOutput | null> {
  return unlessForbidden(
    'orders',
    await ordersControllerListAll({ ...signedIn(client, cookie), path: { orgId }, query }),
  );
}

export async function listAudience(
  client: ApiClient,
  cookie: string,
  orgId: string,
  query: OrdersControllerAudienceData['query'],
): Promise<AudienceListDtoOutput | null> {
  return unlessForbidden(
    'your audience',
    await ordersControllerAudience({ ...signedIn(client, cookie), path: { orgId }, query }),
  );
}

export async function getEventSales(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId: string,
): Promise<SalesSummaryDtoOutput | null> {
  return unlessForbidden(
    "this event's sales",
    await ordersControllerEventSales({ ...signedIn(client, cookie), path: { orgId, eventId } }),
  );
}

export async function getOrganizationSales(
  client: ApiClient,
  cookie: string,
  orgId: string,
): Promise<SalesSummaryDtoOutput | null> {
  return unlessForbidden(
    'sales',
    await ordersControllerSales({ ...signedIn(client, cookie), path: { orgId } }),
  );
}

export async function getEventTrend(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId: string,
  days?: number,
): Promise<SalesTrendDtoOutput | null> {
  return unlessForbidden(
    "this event's sales over time",
    await ordersControllerEventTrend({
      ...signedIn(client, cookie),
      path: { orgId, eventId },
      ...(days !== undefined && { query: { days } }),
    }),
  );
}

export async function getOrganizationTrend(
  client: ApiClient,
  cookie: string,
  orgId: string,
  days?: number,
): Promise<SalesTrendDtoOutput | null> {
  return unlessForbidden(
    'sales over time',
    await ordersControllerTrend({
      ...signedIn(client, cookie),
      path: { orgId },
      ...(days !== undefined && { query: { days } }),
    }),
  );
}

export async function getSalesByEvent(
  client: ApiClient,
  cookie: string,
  orgId: string,
): Promise<EventSalesListDtoOutput | null> {
  return unlessForbidden(
    'sales by event',
    await ordersControllerSalesByEvent({ ...signedIn(client, cookie), path: { orgId } }),
  );
}

export async function getPayoutAccount(
  client: ApiClient,
  cookie: string,
  orgId: string,
): Promise<PayoutAccountDtoOutput | null> {
  return unlessForbidden(
    'payouts',
    await stripeControllerCurrent({ ...signedIn(client, cookie), path: { orgId } }),
  );
}

export async function getVatSettings(
  client: ApiClient,
  cookie: string,
  orgId: string,
): Promise<VatSettingsDtoOutput | null> {
  return unlessForbidden(
    'VAT settings',
    await organizationsControllerVatSettings({ ...signedIn(client, cookie), path: { orgId } }),
  );
}

export async function listInvitations(
  client: ApiClient,
  cookie: string,
  orgId: string,
): Promise<InvitationListDtoOutput['items'] | null> {
  const reply = await invitationsControllerList({ ...signedIn(client, cookie), path: { orgId } });

  return unlessForbidden('invitations', reply)?.items ?? null;
}

export async function listMembers(
  client: ApiClient,
  cookie: string,
  orgId: string,
  query: OrganizationsControllerMembersData['query'],
): Promise<MemberListDtoOutput | null> {
  return unlessForbidden(
    'members',
    await organizationsControllerMembers({ ...signedIn(client, cookie), path: { orgId }, query }),
  );
}

export async function listEvents(
  client: ApiClient,
  cookie: string,
  orgId: string,
  query: EventsControllerListData['query'],
): Promise<EventListDtoOutput> {
  return required(
    'events',
    await eventsControllerList({ ...signedIn(client, cookie), path: { orgId }, query }),
  );
}

/** Returns null when the event doesn't exist in this organization. */
export async function getEvent(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId: string,
): Promise<EventDtoOutput | null> {
  return unlessMissing(
    'the event',
    await eventsControllerFind({ ...signedIn(client, cookie), path: { orgId, eventId } }),
  );
}

export async function listOptionGroups(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId: string,
): Promise<OptionGroupListDtoOutput['items']> {
  const reply = await optionGroupsControllerList({
    ...signedIn(client, cookie),
    path: { orgId, eventId },
  });

  return required('options', reply).items;
}

export async function listPools(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId: string,
): Promise<PoolListDtoOutput['items']> {
  const reply = await poolsControllerList({
    ...signedIn(client, cookie),
    path: { orgId, eventId },
  });

  return required('capacity pools', reply).items;
}

/** The bell: alerts, and the reports waiting for a role that works them. */
export async function listAttention(
  client: ApiClient,
  cookie: string,
  orgId: string,
): Promise<AttentionListDtoOutput> {
  const reply = await attentionControllerList({ ...signedIn(client, cookie), path: { orgId } });

  return required('alerts', reply);
}

export async function listCategories(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId: string,
): Promise<CategoryListDtoOutput['items']> {
  const reply = await ticketCategoriesControllerList({
    ...signedIn(client, cookie),
    path: { orgId, eventId },
  });

  return required('categories', reply).items;
}

export async function getEventReadiness(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId: string,
): Promise<EventReadinessDtoOutput> {
  return required(
    'readiness',
    await eventLifecycleControllerReadiness({
      ...signedIn(client, cookie),
      path: { orgId, eventId },
    }),
  );
}

export async function listTicketTypes(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId: string,
): Promise<TicketTypeListDtoOutput['items']> {
  const reply = await ticketTypesControllerList({
    ...signedIn(client, cookie),
    path: { orgId, eventId },
  });

  return required('tickets', reply).items;
}

export {
  EVERY_LIVE_OPERATION,
  LIVE_TOPIC_OPERATIONS,
  liveQueryIds,
  operationOf,
} from './live-queries.js';
export * from './generated/@tanstack/react-query.gen.js';

export type Attempt<Data> =
  | { ok: true; data: Data | undefined }
  | { ok: false; message: string; code: string | null; status: number | null };

/** The API's own words for a refused request, or the fallback when it gave none. */
export function problemMessage(problem: unknown, fallback: string = UNREACHABLE): string {
  const { detail, title } = (problem ?? {}) as { detail?: string; title?: string };

  return detail ?? title ?? fallback;
}

/**
 * What a query's thrown error means, in the shape `attempt` gives a form. The generated query
 * functions use `throwOnError`, so what reaches a hook is the API's problem body itself.
 */
export function problemOf(
  error: unknown,
  unreachable: string = UNREACHABLE,
): { message: string; code: string | null; status: number | null } {
  const { code, status } = (error ?? {}) as { code?: string; status?: number };

  return {
    message: problemMessage(error, unreachable),
    code: code ?? null,
    status: typeof status === 'number' ? status : null,
  };
}

/**
 * Runs one browser request and says how it went, so a form only handles the two outcomes. A
 * refusal carries the API's words and code. Anything else becomes `unreachable`.
 */
export async function attempt<Data>(
  request: () => Promise<Reply<Data> & { error?: unknown }>,
  unreachable: string = UNREACHABLE,
): Promise<Attempt<Data>> {
  try {
    const { data, error, response } = await request();

    if (response?.ok) {
      return { ok: true, data };
    }

    const { code } = (error ?? {}) as { code?: string };

    return {
      ok: false,
      message: problemMessage(error, unreachable),
      code: code ?? null,
      status: response?.status ?? null,
    };
  } catch {
    return { ok: false, message: unreachable, code: null, status: null };
  }
}

export async function listGates(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId: string,
): Promise<GateListDtoOutput | null> {
  return unlessForbidden(
    'gates',
    await doorControllerListGates({ ...signedIn(client, cookie), path: { orgId, eventId } }),
  );
}

export async function listEventStaff(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId: string,
): Promise<EventStaffListDtoOutput | null> {
  return unlessForbidden(
    'door staff',
    await doorControllerListStaff({ ...signedIn(client, cookie), path: { orgId, eventId } }),
  );
}

export async function getCheckinStats(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId: string,
): Promise<CheckinStatsDtoOutput | null> {
  return unlessForbidden(
    'check-in figures',
    await checkinControllerStats({ ...signedIn(client, cookie), path: { orgId, eventId } }),
  );
}
