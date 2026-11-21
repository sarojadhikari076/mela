import type { BookingMoney, BookingView, InstalmentView } from '@mela/contracts';
import { adDay, bsDate, formatMoney, whenInNepal } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Button, Card, Chip, Separator } from 'heroui-native';
import { Fragment, type ReactNode } from 'react';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { Section } from './booking-sections';

const BASIS_POINTS_IN_PERCENT = 100;

type MoneySectionProps = {
  booking: BookingView;
  money: BookingMoney;
  /** Whoever writes bookings agrees the schedule, once the venue has terms. */
  canSchedule: boolean;
  /** Finance, owners and admins take money (decision 671). */
  canTake: boolean;
  onSchedule: () => void;
  onRecordOnDashboard: () => void;
};

type Amount = (amountMinor: number) => string;

/**
 * A booking's money (doc 22, P1f; decision 998): what is due and paid, the schedule the family
 * agreed and every payment. Only money a cashier has seen counts. A booking cancelled by its terms
 * leads with its settlement. Recording a payment comes with M2's money; until then the dashboard.
 */
export function MoneySection(props: MoneySectionProps) {
  const { booking, money, canTake, onRecordOnDashboard } = props;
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
      {showsMoney && (
        <Section title={t('panel.title')}>
          <Card>
            <Card.Body className="gap-4">
              {!isCancelled && <Summary amount={amount} money={money} />}
              <Schedule {...props} amount={amount} isCancelled={isCancelled} />
              <Payments amount={amount} money={money} />
              {canTake && !isCancelled && (
                <View className="gap-2">
                  <Text className="text-xs text-muted">{t('onDashboard')}</Text>
                  <Button
                    className="self-start"
                    onPress={onRecordOnDashboard}
                    size="sm"
                    variant="secondary"
                  >
                    {t('openDashboard')}
                  </Button>
                </View>
              )}
            </Card.Body>
          </Card>
        </Section>
      )}
    </>
  );
}

type SummaryProps = { money: BookingMoney; amount: Amount };

/** The sums, each beside its word: total, paid, still due, and what is overdue or waiting. */
function Summary({ money, amount }: SummaryProps) {
  const t = useTranslations('money.panel');
  const lines = [
    money.totalMinor === null ? null : [t('total'), amount(money.totalMinor)],
    [t('paid'), amount(money.paidMinor)],
    [t('due'), amount(money.dueMinor)],
    money.overdueMinor > 0 ? [t('overdue'), amount(money.overdueMinor)] : null,
    money.waitingMinor > 0 ? [t('waiting'), amount(money.waitingMinor)] : null,
    money.overpaidMinor > 0 ? [t('overpaid'), amount(money.overpaidMinor)] : null,
  ].filter((line): line is [string, string] => line !== null);

  return (
    <View className="gap-1.5">
      {lines.map(([label, value]) => (
        <Line key={label} label={label} value={value} />
      ))}
      {money.instalments.length > 0 && (
        <Chip
          className="mt-1 self-start"
          color={money.advanceCovered ? 'success' : 'warning'}
          size="sm"
          variant="soft"
        >
          {t(money.advanceCovered ? 'advanceCovered' : 'advanceOpen')}
        </Chip>
      )}
    </View>
  );
}

type ScheduleProps = MoneySectionProps & { amount: Amount; isCancelled: boolean };

/** What is due and when; once cancelled, what was still owed is marked so. */
function Schedule({ booking, money, canSchedule, isCancelled, amount, onSchedule }: ScheduleProps) {
  const t = useTranslations('money');
  const language = useLocale();
  const canChange = canSchedule && booking.status !== 'COMPLETED' && !isCancelled;

  if (isCancelled && money.instalments.length === 0) {
    return null;
  }

  return (
    <View className="gap-2">
      <Heading
        action={
          canChange && (
            <Button onPress={onSchedule} size="sm" variant="ghost">
              {t(money.totalMinor === null ? 'panel.setSchedule' : 'panel.changeSchedule')}
            </Button>
          )
        }
      >
        {t('panel.schedule')}
      </Heading>
      {money.instalments.length === 0 ? (
        <Text className="text-sm text-muted">{t('panel.noSchedule')}</Text>
      ) : (
        money.instalments.map((instalment, index) => (
          <Fragment key={instalment.id}>
            {index > 0 && <Separator />}
            <View className="gap-0.5">
              <Line
                label={`${t(`stage.${instalment.stage}`)} · ${instalment.payer}`}
                value={amount(instalment.amountMinor)}
              />
              <View className="flex-row flex-wrap justify-between gap-x-3">
                <Text className="text-xs text-muted">
                  {t('panel.dueOn', {
                    date: `${bsDate(instalment.dueOn, language)} (${adDay(instalment.dueOn, language)})`,
                  })}
                </Text>
                <InstalmentState
                  amount={amount}
                  instalment={instalment}
                  isCancelled={isCancelled}
                />
              </View>
            </View>
          </Fragment>
        ))
      )}
    </View>
  );
}

type InstalmentStateProps = { instalment: InstalmentView; amount: Amount; isCancelled: boolean };

/** Paid, part paid, overdue, not yet paid, or cancelled, in a word under the amount. */
function InstalmentState({ instalment, amount, isCancelled }: InstalmentStateProps) {
  const t = useTranslations('money.panel');

  if (instalment.dueMinor === 0) {
    return <Text className="text-xs text-success">{t('instalmentPaid')}</Text>;
  }

  if (isCancelled) {
    return <Text className="text-xs text-muted">{t('cancelled')}</Text>;
  }

  if (instalment.overdue) {
    return (
      <Text className="text-xs font-medium text-danger tabular-nums">
        {`${t('overdue')} ${amount(instalment.dueMinor)}`}
      </Text>
    );
  }

  return (
    <Text className="text-xs text-muted tabular-nums">
      {instalment.paidMinor > 0
        ? t('partPaid', { paid: amount(instalment.paidMinor) })
        : t('notPaid')}
    </Text>
  );
}

type PaymentsProps = { money: BookingMoney; amount: Amount };

/** Every payment, with who took it and whether a cashier has seen it arrive. */
function Payments({ money, amount }: PaymentsProps) {
  const t = useTranslations('money');
  const language = useLocale();

  return (
    <View className="gap-2">
      <Heading>{t('panel.payments')}</Heading>
      {money.payments.length === 0 ? (
        <Text className="text-sm text-muted">{t('panel.paymentsEmpty')}</Text>
      ) : (
        money.payments.map((payment, index) => (
          <Fragment key={payment.id}>
            {index > 0 && <Separator />}
            <View className="gap-0.5">
              <Line
                label={`${t(`method.${payment.method}`)} · ${payment.payer}`}
                value={amount(payment.amountMinor)}
                isStruck={payment.status === 'VOIDED'}
              />
              <View className="flex-row flex-wrap justify-between gap-x-3">
                <Text className="text-xs text-muted">
                  {`${whenInNepal(payment.recordedAt, language)} · ${payment.receivedByName}`}
                </Text>
                <Text
                  className={`text-xs ${payment.status === 'CONFIRMED' ? 'text-success' : 'text-muted'}`}
                >
                  {t(`status.${payment.status}`)}
                </Text>
              </View>
            </View>
          </Fragment>
        ))
      )}
    </View>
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
      <Card>
        <Card.Body className="gap-2">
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
          <Text className="text-sm text-muted">{t('yours')}</Text>
        </Card.Body>
      </Card>
    </Section>
  );
}

type LineProps = { label: string; value: string; isStrong?: boolean; isStruck?: boolean };

function Line({ label, value, isStrong = false, isStruck = false }: LineProps) {
  const weight = isStrong ? 'text-base font-semibold' : 'text-sm';

  return (
    <View className="flex-row items-baseline justify-between gap-3">
      <Text className={`flex-1 ${weight} text-foreground`}>{label}</Text>
      <Text
        className={`${weight} tabular-nums ${isStruck ? 'text-muted line-through' : 'text-foreground'}`}
      >
        {value}
      </Text>
    </View>
  );
}

type HeadingProps = { children: string; action?: ReactNode };

function Heading({ children, action }: HeadingProps) {
  return (
    <View className="min-h-8 flex-row items-center justify-between gap-3">
      <Text className="text-sm font-semibold text-foreground">{children}</Text>
      {action}
    </View>
  );
}
