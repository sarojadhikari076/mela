import {
  accountControllerInvitations,
  attempt,
  occasionGuestsControllerSendInvitations,
  occasionsControllerInviteLink,
} from '@mela/api-client';
import {
  accountInvitationListSchema,
  inviteLinkSchema,
  sentInvitationsSchema,
} from '@mela/contracts';
import { queryOptions } from '@tanstack/react-query';

import { api } from '../session';

import { read, retryUnlessRefused } from './family-api';

/**
 * Every invitation sent to one of the account's proved mobiles or addresses (ADR 0015), the soonest
 * first: the guest's side of Send invitations, beside those opened on this phone.
 */
export const accountInvitationsQuery = queryOptions({
  queryKey: ['account', 'invitations'],
  queryFn: () =>
    read(
      () => attempt(() => accountControllerInvitations({ client: api })),
      accountInvitationListSchema,
    ).then(({ invitations }) => invitations),
  retry: retryUnlessRefused,
});

/**
 * Sends a function's invitations (decision 1131): those named, or every household not sent yet.
 * How many are on their way, and how many Mela has no way to reach, or the refusal.
 */
export async function sendInvitations(occasionId: string, householdIds?: string[]) {
  const result = await attempt(() =>
    occasionGuestsControllerSendInvitations({
      client: api,
      path: { occasionId },
      body: householdIds ? { householdIds } : {},
    }),
  );

  return result.ok ? ({ ok: true, ...sentInvitationsSchema.parse(result.data) } as const) : result;
}

/** The function's public invitation to share anywhere (decision 1132), made once. */
export async function inviteLink(occasionId: string) {
  const result = await attempt(() =>
    occasionsControllerInviteLink({ client: api, path: { occasionId } }),
  );

  return result.ok ? ({ ok: true, ...inviteLinkSchema.parse(result.data) } as const) : result;
}
