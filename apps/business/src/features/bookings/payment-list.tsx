import type { BookingMoney, BookingPaymentView } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { Icon } from '@mela/native/ui/icon';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Button } from 'heroui-native';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { useShortWhen } from '../../shared/short-dates';

import type { PaymentActions } from './booking-actions';
import { EmptyRow } from './booking-sections';

type PaymentListProps = PaymentActions & {
  money: BookingMoney;
  /** Finance, owners and admins take money (decision 671); and not on a cancelled booking. */
  canTake: boolean;
  amount: (amountMinor: number) => string;
};

/**
 * Every payment on a booking (decision 724; decision 999), as a plain list: how much, how and from
 * whom, who took it and whether a cashier has seen it arrive; its receipt's number once it has
 * one; and what can be done: Money seen while it waits, Share receipt once it has one, and Void.
 */
export function PaymentList({ money, canTake, amount, ...actions }: PaymentListProps) {
  const t = useTranslations('money.panel');

  if (money.payments.length === 0) {
    return <EmptyRow icon="receipt" title={t('paymentsEmpty')} />;
  }

  return (
    <ListCard>
      {money.payments.map((payment) => (
        <PaymentRow
          {...actions}
          amount={amount}
          canTake={canTake}
          key={payment.id}
          payment={payment}
        />
      ))}
    </ListCard>
  );
}

type PaymentRowProps = PaymentActions & {
  payment: BookingPaymentView;
  canTake: boolean;
  amount: (amountMinor: number) => string;
};

/**
 * A payment as a ledger line (decision 1015): how it was paid and by whom, then when, after its
 * state where it isn't received (waiting to be seen in amber, voided), and its amount at the end,
 * struck through once voided. Under the line, its receipt and who took it on one quiet line, why
 * it was voided, and its buttons.
 */
function PaymentRow({ payment, canTake, amount, ...actions }: PaymentRowProps) {
  const t = useTranslations('money');
  const when = useShortWhen();
  const isVoided = payment.status === 'VOIDED';
  const canAct = canTake && !isVoided;
  const hasReceipt = payment.receipt !== null && !payment.receipt.voided;
  const note = [
    payment.receipt ? t('payment.receipt', { number: payment.receipt.number }) : null,
    t('payment.takenBy', { name: payment.receivedByName }),
  ]
    .filter((part) => part !== null)
    .join(' · ');

  return (
    <View>
      <ListRow
        subtitle={[
          payment.status === 'CONFIRMED' ? '' : t(`status.${payment.status}`),
          when(payment.recordedAt),
        ]
          .filter((part) => part !== '')
          .join(' · ')}
        subtitleTone={payment.status === 'RECORDED' ? 'warning' : 'muted'}
        title={`${t(`method.${payment.method}`)} · ${payment.payer}`}
        trailing={
          isVoided ? (
            <Text className="text-base font-semibold text-muted line-through tabular-nums">
              {amount(payment.amountMinor)}
            </Text>
          ) : undefined
        }
        value={isVoided ? undefined : amount(payment.amountMinor)}
      />
      <View className="-mt-1.5 gap-2 px-5 pb-3">
        <Text className="text-sm text-muted" numberOfLines={1}>
          {note}
        </Text>
        {payment.voidReason && (
          <Text className="text-sm text-muted">
            {t('payment.voidedBecause', { reason: payment.voidReason })}
          </Text>
        )}
        <PaymentButtons {...actions} canAct={canAct} hasReceipt={hasReceipt} payment={payment} />
      </View>
    </View>
  );
}

type PaymentButtonsProps = PaymentActions & {
  payment: BookingPaymentView;
  /** Whether this person may act on it: someone who takes money, on a payment not voided. */
  canAct: boolean;
  hasReceipt: boolean;
};

/** Money seen first while it waits, then sharing its receipt; Void last, away from the thumb. */
function PaymentButtons({
  payment,
  canAct,
  hasReceipt,
  onMoneySeen,
  onShareReceipt,
  onVoidPayment,
}: PaymentButtonsProps) {
  const t = useTranslations('money.payment');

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
          variant="secondary"
        >
          <Icon name="checkCircle" size={15} tone="accent-soft-foreground" />
          <Button.Label>{t('seen')}</Button.Label>
        </Button>
      )}
      {hasReceipt && (
        <Button
          onPress={() => {
            onShareReceipt(payment);
          }}
          size="sm"
          variant="tertiary"
        >
          <Icon name="share" size={15} tone="default-foreground" />
          <Button.Label>{t('share')}</Button.Label>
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
