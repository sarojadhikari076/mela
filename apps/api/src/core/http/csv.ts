import { startsLikeFormula } from '@ticketpulse/contracts';

export function toCsvCell(value: string | number): string {
  const text = String(value);
  const safe = startsLikeFormula(text) ? `'${text}` : text;

  return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

export function toCsv(rows: readonly (readonly (string | number)[])[]): string {
  return `${rows.map((row) => row.map(toCsvCell).join(',')).join('\r\n')}\r\n`;
}
