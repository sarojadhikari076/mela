import { keptValues, openAccountDatabase } from '@mela/native/vault';
import { useSyncExternalStore } from 'react';
import { z } from 'zod';

import { THIS_PHONE } from './kept-orders';

/**
 * A household's invitation opened on this phone (doc 22's P2b): its id and the key its link
 * carried, with enough to list it with no signal. Its pass then opens at the gate from the cache.
 */
const keptInvitationSchema = z.object({
  householdId: z.uuid(),
  token: z.string(),
  householdName: z.string(),
  familyName: z.string(),
  date: z.string().nullable(),
});

export type KeptInvitation = z.infer<typeof keptInvitationSchema>;

const KEY = 'kept-invitations';

let invitations: readonly KeptInvitation[] = [];
const listeners = new Set<() => void>();

/** The phone's own database, as found tickets are kept with nobody signed in (decision 1041). */
function storage() {
  return keptValues(openAccountDatabase('mobile', THIS_PHONE));
}

function show(next: readonly KeptInvitation[]): void {
  invitations = next;

  for (const listener of listeners) {
    listener();
  }
}

/** Read once as the app opens; anything it can't read is let go rather than shown wrong. */
void storage()
  .getItem(KEY)
  .then((kept) => {
    const parsed = kept === null ? null : z.array(keptInvitationSchema).safeParse(JSON.parse(kept));

    if (parsed?.success === true) {
      show(parsed.data);
    }
  })
  .catch(() => undefined);

/** An invitation opened here is kept, the newest first, a newer key taking an older one's place. */
export function keepInvitation(invitation: KeptInvitation): void {
  const others = invitations.filter(({ householdId }) => householdId !== invitation.householdId);
  const next = [invitation, ...others];

  show(next);
  void storage().setItem(KEY, JSON.stringify(next));
}

/** One the family took back, or whose link no longer works, goes from the phone. */
export function forgetInvitation(householdId: string): void {
  const next = invitations.filter((each) => each.householdId !== householdId);

  if (next.length !== invitations.length) {
    show(next);
    void storage().setItem(KEY, JSON.stringify(next));
  }
}

/** Signing out of every account deletes the phone's database (decision 994), these with it. */
export function letGoOfKeptInvitations(): void {
  show([]);
}

/** The invitations opened on this phone, newest first. */
export function useKeptInvitations(): readonly KeptInvitation[] {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
    () => invitations,
  );
}
