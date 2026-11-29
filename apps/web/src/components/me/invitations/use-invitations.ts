'use client';

import { accountControllerInvitations } from '@mela/api-client';
import { accountInvitationListSchema, type AccountInvitation } from '@mela/contracts';

import { browserApi } from '../../../lib/browser-api';
import { useRead } from '../use-read';

/** The functions others invited this account to, through its proved mobiles and addresses. */
export function useInvitations() {
  return useRead(
    'invitations',
    () => accountControllerInvitations({ client: browserApi }),
    (data): AccountInvitation[] => accountInvitationListSchema.parse(data).invitations,
  );
}

/** Still waiting on the household's answer, for a function still to come. */
export const isAwaiting = ({ rsvp }: AccountInvitation) => rsvp === null;
