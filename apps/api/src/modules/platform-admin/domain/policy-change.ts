/** A value as the platform log shows it: plain for a number or a word, JSON for the rest. */
function shown(value: unknown): string {
  if (value === null || value === undefined) {
    return 'none';
  }

  return typeof value === 'object'
    ? stableJson(value)
    : JSON.stringify(value).replace(/^"|"$/g, '');
}

/** Keys sorted, so the same object always reads the same and an unchanged one compares equal. */
function stableJson(value: unknown): string {
  return JSON.stringify(value, (_key, inner: unknown) =>
    inner !== null && typeof inner === 'object' && !Array.isArray(inner)
      ? Object.fromEntries(Object.entries(inner).sort(([a], [b]) => a.localeCompare(b)))
      : inner,
  );
}

/**
 * What a change does, field by field, as `before → after`, for the platform log's details. A field
 * the change names but leaves as it was is left out, so a change that changes nothing logs
 * nothing (decision 490).
 */
export function describeChange(
  before: Readonly<Record<string, unknown>>,
  after: Readonly<Record<string, unknown>>,
): Record<string, string> {
  const details: Record<string, string> = {};

  for (const [key, value] of Object.entries(after)) {
    if (value === undefined) {
      continue;
    }

    const was = shown(before[key]);
    const now = shown(value);

    if (was !== now) {
      details[key] = `${was} → ${now}`;
    }
  }

  return details;
}
