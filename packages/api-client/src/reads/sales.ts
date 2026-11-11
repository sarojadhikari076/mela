import type { CurrencyCode } from '@mela/contracts';

import { signedIn, unlessForbidden, type ApiClient } from '../client.js';
import {
  ordersControllerAttendees,
  ordersControllerAudience,
  ordersControllerEventSales,
  ordersControllerEventTrend,
  ordersControllerList,
  ordersControllerListAll,
  ordersControllerSales,
  ordersControllerSalesByEvent,
  ordersControllerTrend,
} from '../generated/sdk.gen.js';
import type {
  AttendeeListDtoOutput,
  AudienceListDtoOutput,
  EventSalesListDtoOutput,
  OrderListDtoOutput,
  OrdersControllerAttendeesData,
  OrdersControllerAudienceData,
  OrdersControllerListAllData,
  OrdersControllerListData,
  SalesSummaryDtoOutput,
  SalesTrendDtoOutput,
} from '../generated/types.gen.js';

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

/** `currency` chooses which one to total, or leaves it to the API's main one (decision 431). */
export async function getOrganizationSales(
  client: ApiClient,
  cookie: string,
  orgId: string,
  currency?: CurrencyCode,
): Promise<SalesSummaryDtoOutput | null> {
  return unlessForbidden(
    'sales',
    await ordersControllerSales({
      ...signedIn(client, cookie),
      path: { orgId },
      ...(currency !== undefined && { query: { currency } }),
    }),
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
  currency?: CurrencyCode,
): Promise<SalesTrendDtoOutput | null> {
  return unlessForbidden(
    'sales over time',
    await ordersControllerTrend({
      ...signedIn(client, cookie),
      path: { orgId },
      query: {
        ...(days !== undefined && { days }),
        ...(currency !== undefined && { currency }),
      },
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
