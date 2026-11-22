import type { BookingMoney, BookingView, InstalmentView } from '@mela/contracts';
import { adDay, bsDate } from '@mela/i18n';
import { Text } from '@mela/native/text';
import type { IconName } from '@mela/native/ui/icon';
import { IconTile, type TileTone } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { cn } from 'heroui-native';
import { useLocale, useTranslations } from 'use-intl';

import { EmptyRow, SectionAction } from './booking-sections';

/** An amount in minor units, written in the booking's currency. */
export type Amount = (amountMinor: number) => string;

type ScheduleSectionProps = {
  booking: BookingView;
  money: BookingMoney;
  canSchedule: boolean;
  isCancelled: boolean;
  amount: Amount;
  onSchedule: () => void;
};

/**
 * What is due and when, an instalment a row (decision 722): who pays it and its amount, when it
 * falls due, and how it stands. Once cancelled, what was still owed is marked so.
 */
export function ScheduleSection({
  booking,
  money,
  canSchedule,
  isCancelled,
  amount,
  onSchedule,
}: ScheduleSectionProps) {
  const t = useTranslations('money');
  const canChange = canSchedule && booking.status !== 'COMPLETED' && !isCancelled;

  if (isCancelled && money.instalments.length === 0) {
    return null;
  }

  return (
    <Section
      action={
        canChange && (
          <SectionAction
            icon="edit"
            label={t(money.totalMinor === null ? 'panel.setSchedule' : 'panel.changeSchedule')}
            onPress={onSchedule}
          />
        )
      }
      title={t('panel.schedule')}
    >
      {money.instalments.length === 0 ? (
        <EmptyRow icon="calendar" title={t('panel.noSchedule')} />
      ) : (
        <ListCard inset="leading">
          {money.instalments.map((instalment) => (
            <InstalmentLine
              amount={amount}
              instalment={instalment}
              isCancelled={isCancelled}
              key={instalment.id}
            />
          ))}
        </ListCard>
      )}
    </Section>
  );
}

type InstalmentLineProps = { instalment: InstalmentView; amount: Amount; isCancelled: boolean };

/** How an instalment stands: its mark, and its word in the colour it means. */
function standingOf({ dueMinor, overdue }: InstalmentView, isCancelled: boolean) {
  if (dueMinor === 0) {
    return { icon: 'checkCircle', tone: 'success', ink: 'text-success' } as const;
  }

  if (isCancelled) {
    return { icon: 'close', tone: 'neutral', ink: 'text-muted' } as const;
  }

  return overdue
    ? ({ icon: 'alert', tone: 'danger', ink: 'font-medium text-danger' } as const)
    : ({ icon: 'clock', tone: 'neutral', ink: 'text-muted' } as const);
}

/** An instalment: its stage and payer, when it falls due, its amount and how it stands. */
function InstalmentLine({ instalment, amount, isCancelled }: InstalmentLineProps) {
  const t = useTranslations('money');
  const panel = useTranslations('money.panel');
  const language = useLocale();
  const standing: { icon: IconName; tone: TileTone; ink: string } = standingOf(
    instalment,
    isCancelled,
  );

  return (
    <ListRow
      leading={<IconTile name={standing.icon} tone={standing.tone} />}
      subtitle={t('panel.dueOn', {
        date: `${bsDate(instalment.dueOn, language)} (${adDay(instalment.dueOn, language)})`,
      })}
      title={`${t(`stage.${instalment.stage}`)} · ${instalment.payer}`}
      trailing={
        <Text className={cn('text-xs tabular-nums', standing.ink)} numberOfLines={1}>
          {stateWord({ instalment, amount, isCancelled }, panel)}
        </Text>
      }
      value={amount(instalment.amountMinor)}
    />
  );
}

type PanelWords = ReturnType<typeof useTranslations<'money.panel'>>;

/** Paid, part paid, overdue, not yet paid, or cancelled, in a word under the amount. */
function stateWord({ instalment, amount, isCancelled }: InstalmentLineProps, t: PanelWords) {
  if (instalment.dueMinor === 0) {
    return t('instalmentPaid');
  }

  if (isCancelled) {
    return t('cancelled');
  }

  if (instalment.overdue) {
    return `${t('overdue')} ${amount(instalment.dueMinor)}`;
  }

  return instalment.paidMinor > 0
    ? t('partPaid', { paid: amount(instalment.paidMinor) })
    : t('notPaid');
}
