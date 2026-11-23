/**
 * What a refused call on a family's page means (decision 923), on the storefront and in Mela
 * alike: prove the number again, nothing there for this number, or no answer at all.
 */

const UNAUTHORISED = 401;
const SERVER_ERROR = 500;

export type FamilyFailure = 'gate' | 'missing' | 'unreachable';

/** A 401 asks for the number again; any other refusal is "not here"; no answer is no answer. */
export function familyFailure(status: number | null): FamilyFailure {
  if (status === UNAUTHORISED) {
    return 'gate';
  }

  return status !== null && status < SERVER_ERROR ? 'missing' : 'unreachable';
}

/** "+977 98…4567": enough of a number for its owner to know whose it is, and no more. */
export const shortPhone = (phone: string) =>
  `${phone.slice(0, 4)} ${phone.slice(4, 6)}…${phone.slice(-4)}`;
