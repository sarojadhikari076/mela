import {
  attempt,
  householdInvitationsControllerAnswer,
  householdInvitationsControllerView,
  type Attempt,
} from '@mela/api-client';
import {
  householdInvitationSchema,
  INVITE_TOKEN_HEADER,
  type HouseholdInvitation,
} from '@mela/contracts';
import { queryOptions } from '@tanstack/react-query';

import { FamilyCallFailed, failureOf } from '../../shared/family/family-api';
import { api } from '../../shared/session';

/** The household's key travels in a header from its link's fragment, never in an address. */
const inviteHeaders = (token: string) => ({ [INVITE_TOKEN_HEADER]: token });

export const invitationKey = (householdId: string) => ['invitation', householdId] as const;

/**
 * A household's invitation and, once they've said some are coming to a confirmed function, their
 * pass for the gate. Kept on the phone, so the pass opens at the door with no signal.
 */
export function invitationQuery(householdId: string, token: string) {
  return queryOptions({
    queryKey: invitationKey(householdId),
    queryFn: async () => {
      const result = await attempt(() =>
        householdInvitationsControllerView({
          client: api,
          path: { householdId },
          headers: inviteHeaders(token),
        }),
      );

      if (!result.ok) {
        throw new FamilyCallFailed(result.status, result.code);
      }

      return householdInvitationSchema.parse(result.data);
    },
    enabled: token !== '',
    retry: (count, error) => failureOf(error) === 'unreachable' && count < 2,
  });
}

/** How many are coming, from none to all invited: the invitation as it now stands, or why not. */
export async function answerInvitation(
  householdId: string,
  token: string,
  count: number,
): Promise<{ invitation: HouseholdInvitation } | { refused: Attempt<unknown> & { ok: false } }> {
  const result = await attempt(() =>
    householdInvitationsControllerAnswer({
      client: api,
      path: { householdId },
      headers: inviteHeaders(token),
      body: { count },
    }),
  );

  return result.ok
    ? { invitation: householdInvitationSchema.parse(result.data) }
    : { refused: result };
}
