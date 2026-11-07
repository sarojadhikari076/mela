/** A leading =, +, - or @ makes a spreadsheet run a cell as a formula, and names can start so. */
const FORMULA_START = /^[=+\-@\t\r]/;

/** Pence in a pound. Every currency we take is minor units at two decimal places. */
const MINOR_UNITS = 100n;

/**
 * Whether a cell would run as a formula. Our downloads write such cells with an apostrophe in
 * front, and a guest list upload takes that apostrophe off again (doc 14, decision 188).
 */
export function startsLikeFormula(text: string): boolean {
  return FORMULA_START.test(text);
}

/**
 * Minor units as the decimal string a download writes: `4130` is `'41.30'`.
 *
 * **Why this is not `(minor / 100).toFixed(2)`.** That was the expression, written out six times
 * in four services, and it converts to a float on the way: correct for the amounts this product
 * sees, and a rule the repository does not allow anyone to reason about again (doc 00, rule 1).
 * This divides the integer instead and pads the remainder, so the arithmetic never leaves the
 * integers and an accountant's spreadsheet gets the pence that are in the database.
 *
 * `bigint` and `number` both, because a figure totalled in SQL arrives as a `bigint` and a single
 * order's total as a `number`. A `number` that is not a whole count of minor units is a bug
 * upstream, so it throws rather than rounding quietly.
 */
export function minorToDecimal(minor: number | bigint): string {
  if (typeof minor === 'number' && !Number.isSafeInteger(minor)) {
    throw new RangeError(`Not a whole number of minor units: ${String(minor)}`);
  }

  const units = BigInt(minor);
  const sign = units < 0n ? '-' : '';
  const absolute = units < 0n ? -units : units;

  return `${sign}${String(absolute / MINOR_UNITS)}.${String(absolute % MINOR_UNITS).padStart(2, '0')}`;
}
