import type { FunctionSheet } from '@mela/contracts';

/**
 * "Basnet family 2026-11-22", the name the kitchen sees in WhatsApp, safe for a file system. Marks
 * are kept with letters: Devanagari's vowel signs and virama are marks, and "श्रेष्ठ" needs them.
 */
export function sheetFileName({ familyName, date }: Pick<FunctionSheet, 'familyName' | 'date'>) {
  const name = familyName.replace(/[^\p{L}\p{M}\p{N} ._-]/gu, '').trim() || 'function';

  return `${name} ${date}.pdf`;
}
