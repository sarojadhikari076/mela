/** A leading =, +, - or @ makes a spreadsheet run a cell as a formula, and names can start so. */
const FORMULA_START = /^[=+\-@\t\r]/;

/**
 * Whether a cell would run as a formula. Our downloads write such cells with an apostrophe in
 * front, and a guest list upload takes that apostrophe off again (doc 14, decision 188).
 */
export function startsLikeFormula(text: string): boolean {
  return FORMULA_START.test(text);
}
