import { canonicalTimeZone, TIME_ZONES, timeZoneLabel } from '@mela/contracts';

import type { SelectOptionItem } from './select-field';

/**
 * The zones a picker offers, each with its offset, the one stored first even where it's outside
 * the fixed list, so the field never blanks (as the dashboard's zone field does).
 */
export function zoneOptions(current: string): SelectOptionItem[] {
  return [...new Set([canonicalTimeZone(current), ...TIME_ZONES])].map((id) => ({
    value: id,
    label: timeZoneLabel(id),
  }));
}
