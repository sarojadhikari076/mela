const PAISA_IN_RUPEE = 100;
const MOST_RUPEES = 1_000_000_000;

/** "25000" or "25,000" rupees as paisa; null for an empty box, NaN for anything else. */
export function rupeesToMinor(typed: string): number | null {
  const trimmed = typed.replaceAll(',', '').trim();

  if (trimmed === '') {
    return null;
  }

  const rupees = Number(trimmed);

  return Number.isFinite(rupees) && rupees >= 0 && rupees <= MOST_RUPEES
    ? Math.round(rupees * PAISA_IN_RUPEE)
    : Number.NaN;
}

export const typedRupees = (minor: number | null) =>
  minor === null ? '' : String(minor / PAISA_IN_RUPEE);
