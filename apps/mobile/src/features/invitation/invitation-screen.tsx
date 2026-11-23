import type { HouseholdInvitation } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { Card, Chip } from 'heroui-native';
import type { ReactElement } from 'react';
import { View, type RefreshControlProps } from 'react-native';
import { useTranslations } from 'use-intl';

import { LinkPageState, PageScroll, type LinkProblem } from '../../shared/page-frame';

import { Answer, HouseholdPass, InvitationWhen } from './invitation-parts';

export type InvitationScreenProps = {
  invitation: HouseholdInvitation | undefined;
  problem: LinkProblem;
  onRetry: () => void;
  onAnswer: (count: number) => Promise<string | null>;
  refreshControl?: ReactElement<RefreshControlProps>;
};

type ClosedProps = { invitation: HouseholdInvitation };

/** Answers have closed: the household's own, and to tell the family directly from now on. */
function Closed({ invitation }: ClosedProps) {
  const t = useTranslations('invitation');

  return (
    <Card className="gap-2 p-4">
      {invitation.rsvp !== null && (
        <Text className="text-base font-semibold text-foreground">
          {t('yourAnswer', { count: invitation.rsvp })}
        </Text>
      )}
      <Text className="text-sm text-muted">{t('closed')}</Text>
    </Card>
  );
}

/**
 * A household's invitation in Mela (doc 22's P2b, decision 927), opened from the link the family
 * sent: whose function, where and when, the pass for the gate once it's due, and how many of them
 * are coming. No account and no code: the link's key opens this household's answer and nothing
 * else of the family's. Kept on the phone, so the pass shows at the door with no signal.
 */
export function InvitationScreen({
  invitation,
  problem,
  onRetry,
  onAnswer,
  refreshControl,
}: InvitationScreenProps) {
  const t = useTranslations('invitation');
  const occasions = useTranslations('family.occasion');

  if (invitation === undefined) {
    return (
      <LinkPageState
        icon="mail"
        onRetry={onRetry}
        problem={problem}
        refusedHint={t('missingHint')}
        refusedTitle={t('missing')}
        unreachableTitle={t('unreachable')}
      />
    );
  }

  return (
    <PageScroll refreshControl={refreshControl}>
      <View className="gap-2">
        <Text className="text-sm text-muted">
          {t('dear', { household: invitation.householdName })}
        </Text>
        <Text
          accessibilityRole="header"
          className="text-[28px] font-bold leading-[34px] text-foreground"
        >
          {t('from', { family: invitation.familyName })}
        </Text>
        <Chip className="self-start" color="default" size="sm" variant="soft">
          {occasions(invitation.occasion)}
        </Chip>
      </View>
      <InvitationWhen invitation={invitation} />
      {invitation.pass && (
        <HouseholdPass householdName={invitation.householdName} pass={invitation.pass} />
      )}
      {invitation.isOpen ? (
        <Answer invitation={invitation} onAnswer={onAnswer} />
      ) : (
        <Closed invitation={invitation} />
      )}
    </PageScroll>
  );
}
