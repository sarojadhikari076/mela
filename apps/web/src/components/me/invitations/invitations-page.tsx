'use client';

import { Envelope } from '@gravity-ui/icons';
import { EmptyState } from '@mela/ui';
import { useTranslations } from 'next-intl';

import { ROW_LIST } from '../functions/function-card-class';
import { TextLink } from '../ui/links';
import { PageHeader } from '../ui/page-header';
import { ReadStates } from '../ui/read-states';

import { InvitationRow } from './invitation-row';
import { useInvitations } from './use-invitations';

/**
 * The account's Invitations (ADR 0015): every function a family invited one of its proved
 * mobiles or addresses to, the soonest first, each opening the household's own invitation.
 */
export function InvitationsPage() {
  const t = useTranslations('me.invitations');
  const read = useInvitations();

  return (
    <>
      <PageHeader description={t('lead')} title={t('title')} />
      <ReadStates read={read}>
        {(invitations) =>
          invitations.length === 0 ? (
            <EmptyState
              action={<TextLink href="/me/account">{t('addContact')}</TextLink>}
              icon={Envelope}
              size="lg"
              title={t('none')}
            >
              {t('noneHint')}
            </EmptyState>
          ) : (
            <ul aria-label={t('title')} className={ROW_LIST}>
              {invitations.map((invitation) => (
                <InvitationRow key={invitation.householdId} invitation={invitation} />
              ))}
            </ul>
          )
        }
      </ReadStates>
    </>
  );
}
