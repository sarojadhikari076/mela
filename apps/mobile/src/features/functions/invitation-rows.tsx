import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { useTranslations } from 'use-intl';

import { FunctionLeaf } from '../../shared/family/function-leaf';
import type { KeptInvitation } from '../../shared/kept-invitations';

type InvitationRowsProps = {
  invitations: readonly KeptInvitation[];
  onOpen: (invitation: KeptInvitation) => void;
};

/**
 * The invitations opened on this phone, each led by its day: a household's way back to its answer
 * and its pass without the family's link.
 */
export function InvitationRows({ invitations, onOpen }: InvitationRowsProps) {
  const t = useTranslations('functions');

  if (invitations.length === 0) {
    return null;
  }

  return (
    <Section title={t('invitations')}>
      <ListCard inset="leading">
        {invitations.map((invitation) => (
          <ListRow
            key={invitation.householdId}
            leading={<FunctionLeaf date={invitation.date} />}
            onPress={() => {
              onOpen(invitation);
            }}
            pressOpens="page"
            subtitle={t('invitedAs', { household: invitation.householdName })}
            title={t('invitedBy', { family: invitation.familyName })}
          />
        ))}
      </ListCard>
    </Section>
  );
}
