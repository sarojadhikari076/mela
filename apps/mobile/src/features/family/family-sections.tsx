import type { FamilyBooking, FamilyMoney, Headcount } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ProgressBar } from '@mela/native/ui/progress-bar';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { SumLine } from '@mela/native/ui/sum-line';
import { Card } from 'heroui-native';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { useFunctionWords } from '../../shared/family/function-words';

type WhereAndWhenProps = { booking: FamilyBooking };

/** The day in Bikram Sambat with its AD day under it, the hall and shift, and the plates agreed. */
export function WhereAndWhen({ booking }: WhereAndWhenProps) {
  const t = useTranslations('family');
  const words = useFunctionWords();
  const { date, hallName, shiftName, startMinute, endMinute, plates } = booking;
  const times =
    startMinute !== null && endMinute !== null ? words.shift(startMinute, endMinute) : null;

  if (date === null || hallName === null) {
    return (
      <ListCard inset="leading" look="inset">
        <ListRow leading={<IconTile name="calendar" />} title={t('noSlot')} />
      </ListCard>
    );
  }

  return (
    <ListCard inset="leading" look="inset">
      <ListRow
        leading={<IconTile name="calendar" />}
        subtitle={words.ad(date)}
        title={words.bs(date)}
      />
      <ListRow
        leading={<IconTile name="hall" />}
        subtitle={[shiftName, times].filter(Boolean).join(' · ') || undefined}
        title={hallName}
      />
      {plates !== null && (
        <ListRow leading={<IconTile name="food" />} title={t('plates', { plates })} />
      )}
    </ListCard>
  );
}

type MoneyCardProps = { money: FamilyMoney };

/**
 * What is still to pay, large, how far the family is through the total, and what falls due next.
 * Money recorded but not yet seen by the venue is said apart, as only what the venue has seen
 * arrive is receipted (decision 724).
 */
export function MoneyCard({ money }: MoneyCardProps) {
  const t = useTranslations('family.money');
  const words = useFunctionWords();
  const price = (amountMinor: number) => words.money(amountMinor, money.currency);
  const next = money.instalments.find(({ dueMinor }) => dueMinor > 0);

  // Nothing agreed and nothing paid: there's no sum to show yet, only that.
  if (money.totalMinor === null && money.paidMinor === 0) {
    return (
      <Card className="gap-1 p-4">
        <Text className="text-base font-medium text-foreground">{t('notAgreed')}</Text>
        <Text className="text-sm text-muted">{t('notAgreedHint')}</Text>
      </Card>
    );
  }

  return (
    <Card className="gap-4 p-4">
      <View className="gap-1">
        <Text className="text-sm font-medium text-muted">{t('due')}</Text>
        <Text
          adjustsFontSizeToFit
          className="text-[28px] font-semibold text-foreground tabular-nums"
          numberOfLines={1}
        >
          {price(money.dueMinor)}
        </Text>
      </View>
      {money.totalMinor !== null && money.totalMinor > 0 && (
        <ProgressBar
          accessibilityLabel={`${t('paid')} ${price(money.paidMinor)}, ${t('total')} ${price(money.totalMinor)}`}
          tone="success"
          value={money.paidMinor / money.totalMinor}
        />
      )}
      <View className="gap-2">
        <SumLine
          label={t('total')}
          value={money.totalMinor === null ? t('notAgreed') : price(money.totalMinor)}
        />
        <SumLine label={t('paid')} value={price(money.paidMinor)} />
        {money.overdueMinor > 0 && (
          <SumLine isDanger label={t('overdueLabel')} value={price(money.overdueMinor)} />
        )}
        {money.cancellation && (
          <>
            <SumLine label={t('keptLabel')} value={price(money.cancellation.keptMinor)} />
            <SumLine
              isStrong
              label={t('refundLabel')}
              value={price(money.cancellation.refundMinor)}
            />
          </>
        )}
      </View>
      {next && (
        <Text className="text-sm text-foreground">
          {t('next', { amount: price(next.dueMinor), day: words.bs(next.dueOn) })}
        </Text>
      )}
      {money.waitingMinor > 0 && (
        <Text className="text-sm text-muted">
          {t('waiting', { amount: price(money.waitingMinor) })}
        </Text>
      )}
    </Card>
  );
}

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

  return (
    <Card className="gap-3 p-4">
      <View className="flex-row items-baseline gap-2">
        <Text className="text-[28px] font-semibold text-foreground tabular-nums">
          {t('coming', { coming })}
        </Text>
        <Text className="text-base text-muted">{t('ofInvited', { invited })}</Text>
      </View>
      {invited > 0 && (
        <ProgressBar
          accessibilityLabel={`${t('coming', { coming })} ${t('ofInvited', { invited })}`}
          value={coming / invited}
        />
      )}
      <Text className="text-sm text-muted">
        {headcount.households === 0
          ? t('none')
          : t('awaiting', { awaiting, people: awaitingInvited })}
      </Text>
      {guaranteeBy && (
        <Text className="text-sm text-foreground">
          {t(isOpen ? 'guaranteeBy' : 'closed', { day: words.bs(guaranteeBy) })}
        </Text>
      )}
      {arrived !== null && arrived > 0 && (
        <Text className="text-sm font-semibold text-success">
          {t('arrived', { arrived, coming })}
        </Text>
      )}
    </Card>
  );
}
