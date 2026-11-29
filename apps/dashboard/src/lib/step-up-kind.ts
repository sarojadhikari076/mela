import { TWO_FACTOR_REQUIRED, TWO_STEP_NEEDED } from '@mela/contracts';

/**
 * What protected work asks of a session signed in by a code (ADR 0015, decision 596): `set-up`
 * when the account has no authenticator app yet, `verify` when it has one and this session hasn't
 * used it.
 */
export type StepUpKind = 'set-up' | 'verify';

/** The step a refusal asks for, or null when it is some other refusal. */
export function stepUpOf(status: number | null | undefined, code: unknown): StepUpKind | null {
  if (status !== 403) {
    return null;
  }

  return code === TWO_FACTOR_REQUIRED ? 'set-up' : code === TWO_STEP_NEEDED ? 'verify' : null;
}
