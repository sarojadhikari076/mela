import type { BookingMoney, BookingPaymentView } from '@mela/contracts';
import { whenInNepal } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Button, Chip, Separator } from 'heroui-native';
import { Fragment } from 'react';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import type { PaymentActions } from './booking-actions';

const STATUS_COLORS = {
  RECORDED: 'warning',
  CONFIRMED: 'success',
  VOIDED: 'default',
} as const satisfies Record<BookingPaymentView['status'], string>;

type PaymentListProps = PaymentActions & {
  money: BookingMoney;
  /** Finance, owners and admins take money (decision 671); and not on a cancelled booking. */
  canTake: boolean;
  amount: (amountMinor: number) => string;
};

/**
 * Every payment on a booking (decision 724; decision 999): how much, how and from whom, who took
 * it and whether a cashier has seen it arrive; its receipt's number once it has one; and what can
 * be done: Money seen while it waits, Share receipt once it has one, and Void.
 */
export function PaymentList({ money, canTake, amount, ...actions }: PaymentListProps) {
  const t = useTranslations('money.panel');

  if (money.payments.length === 0) {
    return <Text className="text-sm text-muted">{t('paymentsEmpty')}</Text>;
  }

  return money.payments.map((payment, index) => (
    <Fragment key={payment.id}>
      {index > 0 && <Separator />}
      <PaymentRow {...actions} amount={amount} canTake={canTake} payment={payment} />
    </Fragment>
  ));
}

type PaymentRowProps = PaymentActions & {
  payment: BookingPaymentView;
  canTake: boolean;
  amount: (amountMinor: number) => string;
};

function PaymentRow({ payment, canTake, amount, ...actions }: PaymentRowProps) {
  const t = useTranslations('money');
  const language = useLocale();
  const isVoided = payment.status === 'VOIDED';
  const notes = [
    `${whenInNepal(payment.recordedAt, language)} · ${t('payment.takenBy', { name: payment.receivedByName })}`,
    payment.receipt ? t('payment.receipt', { number: payment.receipt.number }) : null,
    payment.voidReason ? t('payment.voidedBecause', { reason: payment.voidReason }) : null,
  ].filter((note) => note !== null);

  return (
    <View className="gap-2 py-1">
      <View className="flex-row items-start justify-between gap-3">
        <View className="flex-1 gap-0.5">
          <Text
            className={`text-base font-semibold tabular-nums ${isVoided ? 'text-muted line-through' : 'text-foreground'}`}
          >
            {amount(payment.amountMinor)}
          </Text>
          <Text className="text-sm text-foreground">
            {`${t(`method.${payment.method}`)} · ${payment.payer}`}
          </Text>
          {notes.map((note) => (
            <Text key={note} className="text-xs text-muted">
              {note}
            </Text>
          ))}
        </View>
        <Chip color={STATUS_COLORS[payment.status]} size="sm" variant="soft">
          {t(`status.${payment.status}`)}
        </Chip>
      </View>
      <PaymentButtons {...actions} canTake={canTake} payment={payment} />
    </View>
  );
}

type PaymentButtonsProps = PaymentActions & { payment: BookingPaymentView; canTake: boolean };

/** Money seen first while it waits, then sharing its receipt; Void last, away from the thumb. */
function PaymentButtons({
  payment,
  canTake,
  onMoneySeen,
  onShareReceipt,
  onVoidPayment,
}: PaymentButtonsProps) {
  const t = useTranslations('money.payment');
  const canAct = canTake && payment.status !== 'VOIDED';
  const hasReceipt = payment.receipt !== null && !payment.receipt.voided;

  if (!canAct && !hasReceipt) {
    return null;
  }

  return (
    <View className="flex-row flex-wrap items-center gap-2">
      {canAct && payment.status === 'RECORDED' && (
        <Button
          onPress={() => {
            onMoneySeen(payment);
          }}
          size="sm"
        >
          {t('seen')}
        </Button>
      )}
      {hasReceipt && (
        <Button
          onPress={() => {
            onShareReceipt(payment);
          }}
          size="sm"
          variant="secondary"
        >
          {t('share')}
        </Button>
      )}
      {canAct && (
        <Button
          className="ms-auto"
          onPress={() => {
            onVoidPayment(payment);
          }}
          size="sm"
          variant="ghost"
        >
          {t('void')}
        </Button>
      )}
    </View>
  );
}
