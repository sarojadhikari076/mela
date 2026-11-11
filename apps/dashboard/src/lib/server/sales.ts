import {
  getApiClient,
  getEventSales as fetchEventSales,
  getEventTrend as fetchEventTrend,
  getOrganizationSales as fetchOrganizationSales,
  getOrganizationTrend as fetchOrganizationTrend,
  getSalesByEvent as fetchSalesByEvent,
} from '@mela/api-client';
import { salesTrendSchema, type CurrencyCode } from '@mela/contracts';

import { getCookie } from './request-cookie';

export async function getEventSales(organizationId: string, eventId: string) {
  return fetchEventSales(getApiClient(), await getCookie(), organizationId, eventId);
}

export async function getOrganizationSales(organizationId: string, currency?: CurrencyCode) {
  return fetchOrganizationSales(getApiClient(), await getCookie(), organizationId, currency);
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

export async function getOrganizationTrend(
  organizationId: string,
  days?: number,
  currency?: CurrencyCode,
) {
  const trend = await fetchOrganizationTrend(
    getApiClient(),
    await getCookie(),
    organizationId,
    days,
    currency,
  );

  return trend && salesTrendSchema.parse(trend);
}

export async function getSalesByEvent(organizationId: string) {
  return fetchSalesByEvent(getApiClient(), await getCookie(), organizationId);
}
