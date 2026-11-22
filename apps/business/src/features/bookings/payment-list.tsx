import type { BookingMoney, BookingPaymentView, PaymentMethod } from '@mela/contracts';
import { whenInNepal } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Icon, type IconName } from '@mela/native/ui/icon';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Button, Chip } from 'heroui-native';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import type { PaymentActions } from './booking-actions';
import { EmptyRow } from './booking-sections';

const STATUS_COLORS = {
  RECORDED: 'warning',
  CONFIRMED: 'success',
  VOIDED: 'default',
} as const satisfies Record<BookingPaymentView['status'], string>;

/** How each way of paying leads its row. */
const METHOD_ICONS = {
  CASH: 'cash',
  QR: 'qr',
  BANK: 'bank',
  CHEQUE: 'document',
  WALLET: 'card',
} as const satisfies Record<PaymentMethod, IconName>;

type PaymentListProps = PaymentActions & {
  money: BookingMoney;
  /** Finance, owners and admins take money (decision 671); and not on a cancelled booking. */
  canTake: boolean;
  amount: (amountMinor: number) => string;
};

/**
 * Every payment on a booking (decision 724; decision 999), on one card: how much, how and from
 * whom, who took it and whether a cashier has seen it arrive; its receipt's number once it has
 * one; and what can be done: Money seen while it waits, Share receipt once it has one, and Void.
 */
export function PaymentList({ money, canTake, amount, ...actions }: PaymentListProps) {
  const t = useTranslations('money.panel');

  if (money.payments.length === 0) {
    return <EmptyRow icon="receipt" title={t('paymentsEmpty')} />;
  }

  return (
    <ListCard inset="leading">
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
 * A payment as a ledger line, led by how it was paid, its state under its amount; then its
 * receipt, why it was voided, and its buttons, under the words.
 */
function PaymentRow({ payment, canTake, amount, ...actions }: PaymentRowProps) {
  const t = useTranslations('money');
  const language = useLocale();
  const isVoided = payment.status === 'VOIDED';
  const canAct = canTake && !isVoided;
  const hasReceipt = payment.receipt !== null && !payment.receipt.voided;
  const notes = [
    payment.receipt ? t('payment.receipt', { number: payment.receipt.number }) : null,
    payment.voidReason ? t('payment.voidedBecause', { reason: payment.voidReason }) : null,
  ].filter((note) => note !== null);

  return (
    <View>
      <ListRow
        leading={<IconTile name={METHOD_ICONS[payment.method]} />}
        subtitle={`${whenInNepal(payment.recordedAt, language)} · ${t('payment.takenBy', { name: payment.receivedByName })}`}
        subtitleLines={2}
        title={`${t(`method.${payment.method}`)} · ${payment.payer}`}
        trailing={
          <>
            {isVoided && (
              <Text className="text-base font-semibold text-muted line-through tabular-nums">
                {amount(payment.amountMinor)}
              </Text>
            )}
            <Chip color={STATUS_COLORS[payment.status]} size="sm" variant="soft">
              {t(`status.${payment.status}`)}
            </Chip>
          </>
        }
        value={isVoided ? undefined : amount(payment.amountMinor)}
      />
      {(notes.length > 0 || canAct || hasReceipt) && (
        <View className="-mt-1 gap-2 pb-3 pl-[68px] pr-4">
          {notes.map((note) => (
            <Text className="text-xs text-muted" key={note}>
              {note}
            </Text>
          ))}
          <PaymentButtons {...actions} canAct={canAct} hasReceipt={hasReceipt} payment={payment} />
        </View>
      )}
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
