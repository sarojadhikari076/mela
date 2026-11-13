import { DEFAULT_TIMEZONE } from './event.js';

/**
 * Where an organisation reads the clock for records that belong to no one event: when an order
 * was paid, a day of sales across its events, an entry in its ledger. Its currency says where it
 * trades (decision 597), and a currency spent across several zones has the busiest one. An
 * event's own times are always in the event's zone, never this.
 */
const HOME_TIME_ZONES: Readonly<Record<string, string>> = {
  NPR: 'Asia/Kathmandu',
  GBP: 'Europe/London',
  AUD: 'Australia/Sydney',
  NZD: 'Pacific/Auckland',
  USD: 'America/New_York',
  CAD: 'America/Toronto',
  EUR: 'Europe/Paris',
};

export function homeTimeZoneOf(currency: string): string {
  return HOME_TIME_ZONES[currency] ?? DEFAULT_TIMEZONE;
}
