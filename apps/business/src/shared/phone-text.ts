/**
 * A number as people read it aloud (decision 1015): a Nepali mobile "+977 985-1000077", a UK one
 * "+44 7700 900123". Any other is left as stored, which is already international.
 */
export function phoneText(e164: string): string {
  const nepal = /^\+977(9\d{2})(\d{7})$/.exec(e164);

  if (nepal) {
    return `+977 ${nepal[1] ?? ''}-${nepal[2] ?? ''}`;
  }

  const uk = /^\+44(7\d{3})(\d{6})$/.exec(e164);

  return uk ? `+44 ${uk[1] ?? ''} ${uk[2] ?? ''}` : e164;
}
