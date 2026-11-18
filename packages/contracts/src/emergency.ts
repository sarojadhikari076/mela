import { canonicalTimeZone } from './time-zones.js';

/** The US and Canadian zones events are held in. The rest of the Americas ring other numbers. */
const NORTH_AMERICA = new Set([
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Phoenix',
  'America/Los_Angeles',
  'America/Anchorage',
  'Pacific/Honolulu',
  'America/Toronto',
  'America/Vancouver',
  'America/Edmonton',
  'America/Winnipeg',
  'America/Regina',
  'America/Halifax',
  'America/St_Johns',
]);

/**
 * The number to ring when someone is in danger, where an event is held. An event has no country
 * of its own, and its time zone says where its venue is. A safety notice that names the wrong
 * country's number is worse than one that names none, so a zone not listed here has no number.
 */
export function emergencyNumberIn(stored: string): string | null {
  const timeZone = canonicalTimeZone(stored);

  if (timeZone === 'Asia/Kathmandu') {
    return '100';
  }

  if (timeZone === 'Europe/London') {
    return '999';
  }

  if (timeZone === 'Pacific/Auckland') {
    return '111';
  }

  if (timeZone.startsWith('Australia/')) {
    return '000';
  }

  if (NORTH_AMERICA.has(timeZone)) {
    return '911';
  }

  // 112 is answered across the EU and in the rest of Europe beside each country's own number.
  return timeZone.startsWith('Europe/') ? '112' : null;
}
