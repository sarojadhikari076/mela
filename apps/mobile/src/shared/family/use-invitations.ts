import type { AccountInvitation } from '@mela/contracts';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'use-intl';

import { useKeptInvitations, type KeptInvitation } from '../kept-invitations';
import { useCurrentSession } from '../session';

import { accountInvitationsQuery } from './invitations-calls';
import { useOccasionWords } from './occasion-words';

/** One invitation as the Functions tab lists it: whose function, as whom, and its day. */
export type InvitationRow = {
  householdId: string;
  token: string;
  title: string;
  subtitle: string;
  date: string | null;
};

/**
 * The invitations the person has (ADR 0015): those sent to the account's proved mobiles and
 * addresses, then those opened on this phone from a link and not among them, each once.
 */
export function useInvitations(): InvitationRow[] {
  const t = useTranslations('functions');
  const occasion = useOccasionWords();
  const { isSignedIn } = useCurrentSession();
  const account = useQuery({ ...accountInvitationsQuery, enabled: isSignedIn });
  const kept = useKeptInvitations();

  const fromAccount = (invitation: AccountInvitation): InvitationRow => {
    const { function: invited } = invitation;
    // A palace's function is named by the family; one at home by its own title, or its kind.
    const title =
      invited.venueName === null
        ? occasion.name({ title: invited.name, kind: invited.kind })
        : t('invitedBy', { family: invited.name });

    return {
      householdId: invitation.householdId,
      token: invitation.token,
      title,
      subtitle: t('invitedAs', { household: invitation.householdName }),
      date: invited.date,
    };
  };
  const fromPhone = (invitation: KeptInvitation): InvitationRow => ({
    householdId: invitation.householdId,
    token: invitation.token,
    title: t('invitedBy', { family: invitation.familyName }),
    subtitle: t('invitedAs', { household: invitation.householdName }),
    date: invitation.date,
  });
  const rows = (account.data ?? []).map(fromAccount);
  const seen = new Set(rows.map(({ householdId }) => householdId));

  return [...rows, ...kept.filter(({ householdId }) => !seen.has(householdId)).map(fromPhone)];
}
