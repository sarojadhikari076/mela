/**
 * Better Auth's session, read for how it began and when it passed two-step (the fields
 * `create-auth.ts` adds), whatever else it holds.
 */
export type SessionStrength = { readonly [field: string]: unknown } | null;

/**
 * A session that needs no two-step now (ADR 0015): Google's or Apple's, which checked who it is
 * already (decision 249), or a code's that passed the authenticator app.
 */
export function hasPassed(session: SessionStrength): boolean {
  const method = session?.signInMethod;

  return method === 'GOOGLE' || method === 'APPLE' || Boolean(session?.twoStepAt);
}
