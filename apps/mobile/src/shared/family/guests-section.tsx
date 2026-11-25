import type { Headcount } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ProgressBar } from '@mela/native/ui/progress-bar';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { Card } from 'heroui-native';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { useFunctionWords } from './function-words';

type HeadcountCardProps = { headcount: Headcount };

/**
 * The expected headcount (P2b): the people the households said are coming, of those invited, who
 * is yet to answer, and the day the venue needs the final count; on the night, those the door has
 * let in. Every reader of the page sees it, and the venue the same figures (rule 4).
 */
export function HeadcountCard({ headcount }: HeadcountCardProps) {
  const t = useTranslations('family.guests');
  const words = useFunctionWords();
  const { coming, invited, awaiting, awaitingInvited, guaranteeBy, isOpen, arrived } = headcount;

  // Nobody invited yet: the sentence says it, without a headline of noughts.
  if (headcount.households === 0) {
    return (
      <Card className="p-4">
        <Text className="text-sm text-muted">{t('none')}</Text>
      </Card>
    );
  }

  return (
    <Card className="gap-3 p-4">
      <View className="flex-row items-baseline gap-2">
        <Text className="text-3xl font-semibold text-foreground tabular-nums">
          {t('coming', { coming, shownComing: words.digits(String(coming)) })}
        </Text>
        <Text className="text-base text-muted">
          {t('ofInvited', { invited, shownInvited: words.digits(String(invited)) })}
        </Text>
      </View>
      {invited > 0 && (
        <ProgressBar
          accessibilityLabel={`${t('coming', { coming, shownComing: words.digits(String(coming)) })} ${t('ofInvited', { invited, shownInvited: words.digits(String(invited)) })}`}
          value={coming / invited}
        />
      )}
      <Text className="text-sm text-muted">
        {t('awaiting', {
          awaiting,
          people: awaitingInvited,
          shownAwaiting: words.digits(String(awaiting)),
          shownPeople: words.digits(String(awaitingInvited)),
        })}
      </Text>
      {guaranteeBy && (
        <Text className="text-sm text-foreground">
          {t(isOpen ? 'guaranteeBy' : 'closed', { day: words.bs(guaranteeBy) })}
        </Text>
      )}
      {arrived !== null && arrived > 0 && (
        <Text className="text-sm font-semibold text-success">
          {t('arrived', {
            arrived,
            coming,
            shownArrived: words.digits(String(arrived)),
            shownComing: words.digits(String(coming)),
          })}
        </Text>
      )}
    </Card>
  );
}

export type GuestsSectionProps = {
  headcount: Headcount;
  /** Whether the reader invites households: the host, and whoever has `GUESTS`. */
  invites: boolean;
  onInvite: () => void;
  onOpen: () => void;
};

/**
 * The guests on a function's page (P2b, decision 1121): the headcount for everyone who sees it,
 * and, for whoever invites, a way to add a household and the list of them a tap away.
 */
export function GuestsSection({ headcount, invites, onInvite, onOpen }: GuestsSectionProps) {
  const t = useTranslations('family.guests');
  const words = useFunctionWords();

  if (!invites && headcount.households === 0) {
    return null;
  }

  return (
    <Section
      action={invites ? { label: t('add'), icon: 'addPerson', onPress: onInvite } : undefined}
      title={t('title')}
    >
      <HeadcountCard headcount={headcount} />
      {invites && (
        <ListCard inset="leading" look="inset">
          <ListRow
            leading={<IconTile name="guests" />}
            onPress={onOpen}
            pressOpens="page"
            title={t('households')}
            value={words.digits(String(headcount.households))}
          />
        </ListCard>
      )}
    </Section>
  );
}
