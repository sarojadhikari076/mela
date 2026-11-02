/** A leading =, +, - or @ makes a spreadsheet run a cell as a formula, and names can start so. */
const FORMULA_START = /^[=+\-@\t\r]/;

export function toCsvCell(value: string | number): string {
  const text = String(value);
  const safe = FORMULA_START.test(text) ? `'${text}` : text;

  return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

export function toCsv(rows: readonly (readonly (string | number)[])[]): string {
  return `${rows.map((row) => row.map(toCsvCell).join(',')).join('\r\n')}\r\n`;
}
