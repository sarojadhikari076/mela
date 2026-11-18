import { TIME_ZONES, canonicalTimeZone, timeZoneLabel } from '@mela/contracts';

export type ZoneOption = { id: string; name: string };

const LABELS = new Map<string, string>();

function labelOf(id: string): string {
  const known = LABELS.get(id);

  if (known) {
    return known;
  }

  const label = timeZoneLabel(id);

  LABELS.set(id, label);

  return label;
}

/**
 * The fixed canonical list, with the organisation's zone first and the stored one always there,
 * so a zone outside the list still shows instead of a blank required field (UX-1).
 */
export function zoneOptions(value: unknown, homeTimeZone?: string): ZoneOption[] {
  const current = typeof value === 'string' && value ? canonicalTimeZone(value) : '';
  const ids = new Set([homeTimeZone ?? '', current, ...TIME_ZONES]);

  ids.delete('');

  return [...ids].map((id) => ({ id, name: labelOf(id) }));
}
