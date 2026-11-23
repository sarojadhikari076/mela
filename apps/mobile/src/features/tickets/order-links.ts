import type { OrderTickets } from '@mela/contracts';
import { Platform } from 'react-native';

import { WEB_URL } from '../../lib/config';

/** Where the order is, read aloud: the venue, its street and the town. */
export function placeOf(order: Pick<OrderTickets, 'venueName' | 'venueAddress' | 'city'>): string {
  return [order.venueName, order.venueAddress, order.city].filter(Boolean).join(', ');
}

/** Directions in the phone's own maps: Apple Maps on an iPhone, Google Maps on Android. */
export function mapsUrl(place: string, os: typeof Platform.OS = Platform.OS): string {
  const query = encodeURIComponent(place);

  return os === 'ios'
    ? `https://maps.apple.com/?q=${query}`
    : `https://www.google.com/maps/search/?api=1&query=${query}`;
}

/**
 * The order's page on the web, its token in the fragment as the email's link has it, so whoever
 * it's sent to opens the tickets in Mela or a browser, and no server logs the token (decision 449).
 */
export function ticketsLink(code: string, token: string, web: string = WEB_URL): string {
  return `${web}/orders/${encodeURIComponent(code)}#${token}`;
}

/**
 * What the calendar keeps. Never the tickets' own link: an entry is synced and shared, so it points
 * at Find my tickets instead, as the confirmation email's does, and names the order.
 */
type CalendarOrder = Pick<
  OrderTickets,
  'eventName' | 'startsAt' | 'endsAt' | 'timezone' | 'venueName' | 'venueAddress' | 'city'
>;

export function calendarEntry(order: CalendarOrder, note: string, web: string = WEB_URL) {
  return {
    title: order.eventName,
    startDate: new Date(order.startsAt),
    endDate: new Date(order.endsAt),
    timeZone: order.timezone,
    location: placeOf(order),
    notes: note,
    url: `${web}/find-tickets`,
  };
}
