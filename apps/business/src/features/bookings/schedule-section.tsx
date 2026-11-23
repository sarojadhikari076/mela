import type { BookingMoney, BookingView, InstalmentView } from '@mela/contracts';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { useTranslations } from 'use-intl';

import { useShortDay } from '../../shared/short-dates';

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
        <ListCard>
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

/**
 * An instalment as a ledger line (decision 1015): its stage and payer, then how it stands and
 * when, in the colour it means (paid green, overdue red), its amount at the end, and what is left
 * of it under that once part is paid.
 */
function InstalmentLine({ instalment, amount, isCancelled }: InstalmentLineProps) {
  const t = useTranslations('money');
  const panel = useTranslations('money.panel');
  const day = useShortDay();
  const date = day(instalment.dueOn);
  const isPaid = instalment.dueMinor === 0;
  const isOverdue = !isPaid && !isCancelled && instalment.overdue;
  const standing = isPaid
    ? `${panel('instalmentPaid')} · ${date}`
    : isCancelled
      ? `${panel('cancelled')} · ${date}`
      : isOverdue
        ? panel('overdueSince', { date })
        : panel('dueOn', { date });

  return (
    <ListRow
      subtitle={standing}
      subtitleTone={isPaid ? 'success' : isOverdue ? 'danger' : 'muted'}
      title={`${t(`stage.${instalment.stage}`)} · ${instalment.payer}`}
      value={amount(instalment.amountMinor)}
      valueDetail={
        !isPaid && !isCancelled && instalment.paidMinor > 0
          ? panel('leftToPay', { amount: amount(instalment.dueMinor) })
          : undefined
      }
    />
  );
}
