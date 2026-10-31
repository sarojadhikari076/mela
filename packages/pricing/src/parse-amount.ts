const AMOUNT = /^(\d+)(?:\.(\d{1,2}))?$/;
const MINOR_DIGITS = 2;

/**
 * Reads what someone typed, such as `12.50`, without going through a float. Every currency we
 * support has two decimal places. Returns null when the text isn't an amount.
 */
export function parseAmount(text: string): number | null {
  const match = AMOUNT.exec(text.trim());

  if (!match) {
    return null;
  }

  const [, major = '', minor = ''] = match;
  const amountMinor = Number(major + minor.padEnd(MINOR_DIGITS, '0'));

  return Number.isSafeInteger(amountMinor) ? amountMinor : null;
}

/** The reverse, for filling in a form: 1250 becomes `12.50`. */
export function formatAmount(amountMinor: number): string {
  const digits = String(amountMinor).padStart(MINOR_DIGITS + 1, '0');

  return `${digits.slice(0, -MINOR_DIGITS)}.${digits.slice(-MINOR_DIGITS)}`;
}
