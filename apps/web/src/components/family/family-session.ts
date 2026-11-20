import { FAMILY_TOKEN_HEADER, familySessionSchema, type FamilySession } from '@mela/contracts';

const KEY = 'mela:family';

/**
 * The browser's proof of the family's number (decision 923), kept for its seven days so a family
 * opening the link from Viber again doesn't need another code. It says only which number was
 * proved; the API decides on every request what that number may still open. Where storage is
 * blocked, the page keeps it in memory until it reloads.
 */
export function readFamilyToken(): string | null {
  try {
    const stored = localStorage.getItem(KEY);
    const session = stored === null ? null : familySessionSchema.safeParse(JSON.parse(stored));

    if (!session?.success) {
      return null;
    }

    if (Date.parse(session.data.expiresAt) <= Date.now()) {
      localStorage.removeItem(KEY);

      return null;
    }

    return session.data.token;
  } catch {
    return null;
  }
}

export function saveFamilySession(session: FamilySession): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(session));
  } catch {
    // The page still works until it reloads.
  }
}

/** Sign out on this phone: the proof goes, and the next visit asks for a code. */
export function forgetFamilySession(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing was kept.
  }
}

export const familyHeaders = (token: string) => ({ [FAMILY_TOKEN_HEADER]: token });
