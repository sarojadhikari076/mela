/** Which of the payments panel's sheets is open, if any (doc 22, P1f). */
export type Open =
  { kind: 'record' } | { kind: 'schedule' } | { kind: 'see' | 'void'; paymentId: string } | null;

/** Money as the panel writes it, in the account's language and the venue's currency. */
export type Amount = (minor: number) => string;
