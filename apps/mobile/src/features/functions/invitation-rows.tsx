import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { useTranslations } from 'use-intl';

import { FunctionLeaf } from '../../shared/family/function-leaf';
import type { InvitationRow } from '../../shared/family/use-invitations';

type InvitationRowsProps = {
  invitations: readonly InvitationRow[];
  onOpen: (invitation: InvitationRow) => void;
};

/**
 * The account's invitations, sent to its mobiles or addresses, and those opened on this phone
 * (ADR 0015), each led by its day: a household's way back to its answer and its pass without the
 * family's link.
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
            subtitle={invitation.subtitle}
            title={invitation.title}
          />
        ))}
      </ListCard>
    </Section>
  );
}
