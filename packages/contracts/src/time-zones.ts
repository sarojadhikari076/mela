import { z } from 'zod';

/**
 * The zones an organiser can pick, by IANA canonical id. A fixed list rather than the runtime's,
 * because `Intl.supportedValuesOf` follows CLDR, which still lists legacy spellings such as
 * `Asia/Katmandu`, and differs between Node and each browser, so a server-rendered list and the
 * browser's could disagree. A stored zone that isn't here is still shown (the field adds it).
 */
export const TIME_ZONES = [
  'Pacific/Honolulu',
  'America/Anchorage',
  'America/Los_Angeles',
  'America/Vancouver',
  'America/Tijuana',
  'America/Denver',
  'America/Phoenix',
  'America/Edmonton',
  'America/Chicago',
  'America/Mexico_City',
  'America/Winnipeg',
  'America/Regina',
  'America/New_York',
  'America/Toronto',
  'America/Detroit',
  'America/Bogota',
  'America/Lima',
  'America/Halifax',
  'America/Caracas',
  'America/Santiago',
  'America/St_Johns',
  'America/Sao_Paulo',
  'America/Argentina/Buenos_Aires',
  'Atlantic/Azores',
  'UTC',
  'Europe/London',
  'Europe/Dublin',
  'Europe/Lisbon',
  'Atlantic/Canary',
  'Africa/Casablanca',
  'Africa/Lagos',
  'Europe/Paris',
  'Europe/Berlin',
  'Europe/Amsterdam',
  'Europe/Brussels',
  'Europe/Madrid',
  'Europe/Rome',
  'Europe/Vienna',
  'Europe/Zurich',
  'Europe/Stockholm',
  'Europe/Oslo',
  'Europe/Copenhagen',
  'Europe/Warsaw',
  'Europe/Prague',
  'Europe/Budapest',
  'Europe/Malta',
  'Europe/Athens',
  'Europe/Helsinki',
  'Europe/Kyiv',
  'Europe/Bucharest',
  'Europe/Riga',
  'Europe/Tallinn',
  'Europe/Vilnius',
  'Asia/Nicosia',
  'Africa/Cairo',
  'Africa/Johannesburg',
  'Asia/Jerusalem',
  'Europe/Istanbul',
  'Europe/Moscow',
  'Asia/Riyadh',
  'Asia/Qatar',
  'Asia/Kuwait',
  'Asia/Bahrain',
  'Africa/Nairobi',
  'Asia/Tehran',
  'Asia/Dubai',
  'Asia/Muscat',
  'Asia/Baku',
  'Asia/Kabul',
  'Asia/Karachi',
  'Asia/Tashkent',
  'Indian/Maldives',
  'Asia/Kolkata',
  'Asia/Colombo',
  'Asia/Kathmandu',
  'Asia/Dhaka',
  'Asia/Thimphu',
  'Asia/Yangon',
  'Asia/Bangkok',
  'Asia/Ho_Chi_Minh',
  'Asia/Jakarta',
  'Asia/Kuala_Lumpur',
  'Asia/Singapore',
  'Asia/Hong_Kong',
  'Asia/Shanghai',
  'Asia/Taipei',
  'Asia/Manila',
  'Australia/Perth',
  'Asia/Seoul',
  'Asia/Tokyo',
  'Australia/Darwin',
  'Australia/Adelaide',
  'Australia/Brisbane',
  'Australia/Sydney',
  'Australia/Melbourne',
  'Australia/Hobart',
  'Pacific/Guam',
  'Pacific/Noumea',
  'Pacific/Fiji',
  'Pacific/Auckland',
  'Pacific/Chatham',
  'Pacific/Tongatapu',
] as const;

/** Legacy spellings the runtimes still offer, and the id Mela stores instead. */
const TIME_ZONE_ALIASES: Readonly<Record<string, string>> = {
  'Asia/Katmandu': 'Asia/Kathmandu',
  'Asia/Calcutta': 'Asia/Kolkata',
  'Europe/Kiev': 'Europe/Kyiv',
  'Asia/Saigon': 'Asia/Ho_Chi_Minh',
  'Asia/Rangoon': 'Asia/Yangon',
  'Asia/Thimbu': 'Asia/Thimphu',
  'Asia/Dacca': 'Asia/Dhaka',
  'America/Buenos_Aires': 'America/Argentina/Buenos_Aires',
  'Asia/Istanbul': 'Europe/Istanbul',
  'Australia/ACT': 'Australia/Sydney',
  'Australia/NSW': 'Australia/Sydney',
  'Etc/UTC': 'UTC',
  'Etc/GMT': 'UTC',
  GMT: 'UTC',
  'Europe/Belfast': 'Europe/London',
  GB: 'Europe/London',
  'US/Eastern': 'America/New_York',
  'US/Central': 'America/Chicago',
  'US/Mountain': 'America/Denver',
  'US/Pacific': 'America/Los_Angeles',
  NZ: 'Pacific/Auckland',
};

/** The id Mela stores for a zone: the canonical one where the runtime offered an alias. */
export function canonicalTimeZone(value: string): string {
  return TIME_ZONE_ALIASES[value] ?? value;
}

/** The longest IANA name is about 30, so this only stops something absurd reaching `Intl`. */
const TIMEZONE_MAX_LENGTH = 64;

export function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone: value });

    return true;
  } catch {
    return false;
  }
}

/** A zone the runtime knows, stored by its canonical id so `Asia/Katmandu` is never saved. */
export const timeZoneSchema = z
  .string()
  .trim()
  .max(TIMEZONE_MAX_LENGTH)
  .transform(canonicalTimeZone)
  .refine(isTimeZone, 'Choose a timezone');

/** Minutes a zone's clock is ahead of UTC at a moment, worked out rather than read from ICU. */
function offsetMinutes(timeZone: string, at: Date): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
  }).formatToParts(at);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((entry) => entry.type === type)?.value ?? 0);
  const wall = Date.UTC(part('year'), part('month') - 1, part('day'), part('hour'), part('minute'));

  return Math.round((wall - Math.floor(at.getTime() / 60_000) * 60_000) / 60_000);
}

/**
 * "GMT+5:45" for a zone at a moment. Built by hand because each runtime's ICU spells it its own
 * way ("GMT", "GMT+0", "UTC"), and a label the server and the browser spell apart won't hydrate.
 */
export function timeZoneOffset(timeZone: string, at: Date = new Date()): string {
  const minutes = offsetMinutes(timeZone, at);

  if (minutes === 0) {
    return 'GMT';
  }

  const sign = minutes > 0 ? '+' : '-';
  const hours = Math.floor(Math.abs(minutes) / 60);
  const rest = Math.abs(minutes) % 60;

  return `GMT${sign}${String(hours)}${rest === 0 ? '' : `:${String(rest).padStart(2, '0')}`}`;
}

/** "Kathmandu (GMT+5:45)": the zone's city, as people say it, and where its clock is today. */
export function timeZoneLabel(timeZone: string, at: Date = new Date()): string {
  const city = (timeZone.split('/').at(-1) ?? timeZone).replaceAll('_', ' ');

  return `${city} (${timeZoneOffset(timeZone, at)})`;
}
