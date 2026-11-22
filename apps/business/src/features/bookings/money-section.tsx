import type { BookingMoney, BookingView } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { ProgressBar } from '@mela/native/ui/progress-bar';
import { Section } from '@mela/native/ui/section';
import { Card, Chip, cn, Separator } from 'heroui-native';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import type { PaymentActions } from './booking-actions';
import { SectionAction } from './booking-sections';
import { PaymentList } from './payment-list';
import { ScheduleSection, type Amount } from './schedule-section';

const BASIS_POINTS_IN_PERCENT = 100;

export type MoneySectionProps = {
  booking: BookingView;
  money: BookingMoney;
  /** Whoever writes bookings agrees the schedule, once the venue has terms. */
  canSchedule: boolean;
  /** Finance, owners and admins take money (decision 671). */
  canTake: boolean;
  onSchedule: () => void;
  onRecordPayment: () => void;
  /** Whether recording starts here, or at the top of the booking once the family agreed. */
  recordsHere: boolean;
} & PaymentActions;

/**
 * A booking's money (doc 22, P1f; decisions 998 and 1015): what is paid against the total, with
 * what is still due; the schedule the family agreed; and every payment, each its own section.
 * Only money a cashier has seen counts. A booking cancelled by its terms leads with its
 * settlement. A cashier records a payment, says when it is seen, shares its receipt and voids it
 * (decision 999).
 */
export function MoneySection(props: MoneySectionProps) {
  const { booking, money } = props;
  const t = useTranslations('money');
  const isCancelled = booking.status === 'CANCELLED';
  const amount: Amount = (amountMinor) => formatMoney({ amountMinor, currency: money.currency });
  const showsMoney = money.payments.length > 0 || (booking.status !== 'ENQUIRY' && !isCancelled);

  if (!showsMoney && !booking.cancellation) {
    return null;
  }

  return (
    <>
      {booking.cancellation && (
        <Settlement amount={amount} booking={booking} paidMinor={money.paidMinor} />
      )}
      {showsMoney && !isCancelled && (
        <Section title={t('panel.title')}>
          <Summary amount={amount} money={money} />
        </Section>
      )}
      {showsMoney && <ScheduleSection {...props} amount={amount} isCancelled={isCancelled} />}
      {showsMoney && <Payments {...props} amount={amount} isCancelled={isCancelled} />}
    </>
  );
}

type PaymentsProps = MoneySectionProps & { amount: Amount; isCancelled: boolean };

/**
 * Every payment, with recording one beside the title wherever the booking's own step isn't
 * already doing it at the top.
 */
function Payments(props: PaymentsProps) {
  const { canTake, recordsHere, isCancelled, amount, onRecordPayment } = props;
  const t = useTranslations('money');

  return (
    <Section
      action={
        canTake &&
        recordsHere &&
        !isCancelled && (
          <SectionAction icon="add" label={t('panelRecord')} onPress={onRecordPayment} />
        )
      }
      title={t('panel.payments')}
    >
      <PaymentList {...props} amount={amount} canTake={canTake && !isCancelled} />
    </Section>
  );
}

type SummaryProps = { money: BookingMoney; amount: Amount };

/**
 * What is paid, large, and how far that is through the total as a bar; whether the advance is in;
 * then each other sum beside its word: total, still due, and what is overdue, waiting or over.
 */
function Summary({ money, amount }: SummaryProps) {
  const t = useTranslations('money.panel');
  const { totalMinor } = money;
  const lines = [
    totalMinor === null ? null : { label: t('total'), value: amount(totalMinor) },
    { label: t('due'), value: amount(money.dueMinor) },
    money.overdueMinor > 0
      ? { label: t('overdue'), value: amount(money.overdueMinor), isDanger: true }
      : null,
    money.waitingMinor > 0 ? { label: t('waiting'), value: amount(money.waitingMinor) } : null,
    money.overpaidMinor > 0 ? { label: t('overpaid'), value: amount(money.overpaidMinor) } : null,
  ].filter((line) => line !== null);

  return (
    <Card className="gap-4 p-4">
      <View className="flex-row items-start justify-between gap-3">
        <View className="flex-1 gap-1">
          <Text className="text-sm font-medium text-muted">{t('paid')}</Text>
          <Text
            adjustsFontSizeToFit
            className="text-2xl font-semibold text-foreground tabular-nums"
            numberOfLines={1}
          >
            {amount(money.paidMinor)}
          </Text>
        </View>
        {money.instalments.length > 0 && (
          <Chip color={money.advanceCovered ? 'success' : 'warning'} size="sm" variant="soft">
            {t(money.advanceCovered ? 'advanceCovered' : 'advanceOpen')}
          </Chip>
        )}
      </View>
      {totalMinor !== null && totalMinor > 0 && (
        <ProgressBar
          accessibilityLabel={`${t('paid')} ${amount(money.paidMinor)}, ${t('total')} ${amount(totalMinor)}`}
          tone="success"
          value={money.paidMinor / totalMinor}
        />
      )}
      <View className="gap-2">
        {lines.map((line) => (
          <Line isDanger={line.isDanger} key={line.label} label={line.label} value={line.value} />
        ))}
      </View>
    </Card>
  );
}

type SettlementProps = { booking: BookingView; paidMinor: number; amount: Amount };

/**
 * A cancelled booking's money (decision 823): what was paid, what the terms keep of it, and the
 * refund owed, written as a sum. A record only: the venue pays any refund itself (decision 663).
 */
function Settlement({ booking, paidMinor, amount }: SettlementProps) {
  const t = useTranslations('bookings.settlement');
  const settled = booking.cancellation;

  if (!settled) {
    return null;
  }

  return (
    <Section title={t('title')}>
      <Card className="gap-3 p-4">
        <Line label={t('paid')} value={amount(paidMinor)} />
        <Line
          label={`${t('kept')} · ${t('share', { share: settled.keepBp / BASIS_POINTS_IN_PERCENT })}`}
          value={`− ${amount(settled.keptMinor)}`}
        />
        <Separator />
        <Line isStrong label={t('refund')} value={amount(settled.refundMinor)} />
        {settled.unpaidMinor > 0 && (
          <Text className="text-sm text-muted">
            {t('unpaid', { unpaid: amount(settled.unpaidMinor) })}
          </Text>
        )}
        <Text className="text-xs text-muted">{t('yours')}</Text>
      </Card>
    </Section>
  );
}

type LineProps = { label: string; value: string; isStrong?: boolean; isDanger?: boolean };

/** A sum beside its word, the figure in tabular digits at the end. */
function Line({ label, value, isStrong = false, isDanger = false }: LineProps) {
  return (
    <View className="flex-row items-baseline justify-between gap-3">
      <Text
        className={cn(
          'flex-1',
          isStrong ? 'text-base font-semibold text-foreground' : 'text-sm text-muted',
        )}
      >
        {label}
      </Text>
      <Text
        className={cn(
          'tabular-nums',
          isStrong ? 'text-base font-semibold' : 'text-sm font-medium',
          isDanger ? 'text-danger' : 'text-foreground',
        )}
      >
        {value}
      </Text>
    </View>
  );
}
