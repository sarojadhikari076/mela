import type { OrderDetail } from '@mela/contracts';
import { formatDateTimeIn, formatMoney } from '@mela/i18n';
import { BELOW_HEADER, Screen } from '@mela/native/screen';
import { Text } from '@mela/native/text';
import { Button, Card, Chip, Separator } from 'heroui-native';
import { Fragment, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

/** What the account's role lets it do to an order (doc 08's abilities). */
export type OrderPowers = { canEdit: boolean; canRefund: boolean };

export type OrderActions = {
  onEditBuyer: () => void;
  onEditHolder: (ticketId: string) => void;
  onResend: () => void;
  onRefund: () => void;
  onCancel: () => void;
  onPrintTickets: () => void;
  onShareTickets: () => void;
  onInvoice: () => void;
};

export type OrderScreenProps = OrderActions & {
  order: OrderDetail;
  powers: OrderPowers;
  /** A request on its way, so another can't start. */
  isBusy: boolean;
};

type SectionProps = { title: string; children: ReactNode; action?: ReactNode };

function Section({ title, children, action }: SectionProps) {
  return (
    <View className="gap-3">
      <View className="flex-row items-center justify-between gap-3">
        <Text accessibilityRole="header" className="text-lg font-semibold text-foreground">
          {title}
        </Text>
        {action}
      </View>
      <Card>
        <Card.Body className="gap-2">{children}</Card.Body>
      </Card>
    </View>
  );
}

type RowProps = { label: string; value: string; isTotal?: boolean };

/** A line of the money: what it is, and how much, a total in bold. */
function Row({ label, value, isTotal = false }: RowProps) {
  const text = isTotal ? 'text-base font-semibold text-foreground' : 'text-base text-foreground';

  return (
    <View accessible className="flex-row justify-between gap-3">
      <Text className={isTotal ? text : 'text-base text-muted'}>{label}</Text>
      <Text className={`${text} tabular-nums`}>{value}</Text>
    </View>
  );
}

type OrderPartProps = { order: OrderDetail };

type BuyerProps = OrderPartProps & { onEditBuyer: () => void; canEdit: boolean };

/** Who bought, how to reach them, and how a box office sale was paid. */
function Buyer({ order, onEditBuyer, canEdit }: BuyerProps) {
  const t = useTranslations('orders');
  const contact = [order.email, order.phone].filter((part) => part !== '');

  return (
    <Section
      action={
        canEdit && order.kind !== 'GUEST' ? (
          <Button onPress={onEditBuyer} size="sm" variant="secondary">
            {t('actions.editBuyer')}
          </Button>
        ) : undefined
      }
      title={order.kind === 'GUEST' ? t('detail.guest') : t('detail.buyer')}
    >
      <Text className="text-base font-medium text-foreground">
        {order.buyerName.trim() || t('order.walkUp')}
      </Text>
      {contact.map((line) => (
        <Text className="text-sm text-muted" key={line}>
          {line}
        </Text>
      ))}
      {order.address.map((line) => (
        <Text className="text-sm text-muted" key={line}>
          {line}
        </Text>
      ))}
      {order.kind === 'BOX_OFFICE' && order.doorPayment && (
        <Text className="text-sm text-muted">
          {t('detail.boxOfficeNote', {
            seller: order.soldByName ?? t('detail.formerMember'),
            payment: t(`detail.doorPayment.${order.doorPayment}`),
          })}
        </Text>
      )}
    </Section>
  );
}

type TicketsProps = OrderPartProps & { onEditHolder: (ticketId: string) => void; canEdit: boolean };

/** Each ticket: who it's for, its door code, whether it was let in, and changing who it's for. */
function Tickets({ order, onEditHolder, canEdit }: TicketsProps) {
  const t = useTranslations('orders.detail');
  const language = useLocale();
  const zone = { timeZone: order.timezone, language };

  return (
    <Section title={t('tickets')}>
      {order.tickets.length === 0 ? (
        <Text className="text-sm text-muted">{t('noTickets')}</Text>
      ) : (
        order.tickets.map((ticket, index) => (
          <Fragment key={ticket.id}>
            {index > 0 && <Separator />}
            <View className="flex-row items-center gap-3 py-1">
              <View className="flex-1 gap-0.5">
                {/* A walk-up's ticket is for nobody named: its own name is enough. */}
                <Text className="text-base text-foreground">
                  {ticket.holderName.trim() || ticket.name}
                </Text>
                <Text className="text-sm text-muted">
                  {`${ticket.holderName.trim() ? `${ticket.name} · ` : ''}${
                    ticket.status === 'VALID'
                      ? ticket.manualCode
                      : t('void', { code: ticket.manualCode })
                  }${ticket.attendeeEmailedAt ? t('emailed') : ''}${
                    ticket.admittedAt
                      ? t('letIn', { when: formatDateTimeIn(ticket.admittedAt, zone) })
                      : ''
                  }`}
                </Text>
              </View>
              {canEdit && ticket.status === 'VALID' && (
                <Button
                  accessibilityLabel={t('editHolder', { code: ticket.manualCode })}
                  onPress={() => {
                    onEditHolder(ticket.id);
                  }}
                  size="sm"
                  variant="tertiary"
                >
                  {t('editHolderShort')}
                </Button>
              )}
            </View>
          </Fragment>
        ))
      )}
    </Section>
  );
}

/** What the buyer paid, what went back, and what the organiser receives, as the dashboard's. */
function Money({ order }: OrderPartProps) {
  const t = useTranslations('orders.detail');
  const reasons = useTranslations('orders.order.refundReason');

  return (
    <Section title={t('payment')}>
      <Row label={t('ticketsAndItems')} value={formatMoney(order.subtotal)} />
      {order.discount.amountMinor > 0 && (
        <Row
          label={t('promoCode', { code: order.promoCode ?? '' }).trim()}
          value={`−${formatMoney(order.discount)}`}
        />
      )}
      {order.bookingFee.amountMinor > 0 && (
        <Row label={t('bookingFee')} value={formatMoney(order.bookingFee)} />
      )}
      {order.messageFee.amountMinor > 0 && (
        <Row label={t('messageFee')} value={formatMoney(order.messageFee)} />
      )}
      <Row isTotal label={t('buyerPaid')} value={formatMoney(order.total)} />
      {order.refunded.amountMinor > 0 && (
        <Row label={t('refunded')} value={`−${formatMoney(order.refunded)}`} />
      )}
      <Separator />
      <Row
        label={order.messageFee.amountMinor > 0 ? t('melaFeeWithSms') : t('melaFee')}
        value={`−${formatMoney(order.platformFee)}`}
      />
      <Row isTotal label={t('youReceive')} value={formatMoney(order.organiserReceives)} />
      {order.vat.amountMinor > 0 && <Row label={t('vatIncluded')} value={formatMoney(order.vat)} />}
      {order.refunds.map((refund) => (
        <Text className="text-sm text-muted" key={refund.id}>
          {`${t('refundLine', { amount: formatMoney(refund.amount), status: refund.status })} · ${t(
            'refundBy',
            { reason: reasons(refund.reason), name: refund.actorName },
          )}`}
        </Text>
      ))}
    </Section>
  );
}

/**
 * What can be done with it, as the role allows: resend the tickets, refund a sale, cancel a box
 * office sale (its money went back by hand), and the tickets and its invoice as PDFs.
 */
function Actions(props: OrderScreenProps) {
  const t = useTranslations('orders');
  const { order, powers, isBusy } = props;
  const isRefundable =
    powers.canRefund && order.kind === 'SALE' && order.refundable.amountMinor > 0;
  const isCancellable = powers.canRefund && order.kind === 'BOX_OFFICE' && order.status === 'PAID';

  return (
    <View className="gap-3">
      {powers.canEdit && order.kind !== 'GUEST' && (order.email !== '' || order.phone !== '') && (
        <Button isDisabled={isBusy} onPress={props.onResend} variant="secondary">
          {t('actions.resendTickets')}
        </Button>
      )}
      {isRefundable && (
        <Button isDisabled={isBusy} onPress={props.onRefund} variant="danger-soft">
          {t('actions.refund')}
        </Button>
      )}
      {isCancellable && (
        <Button isDisabled={isBusy} onPress={props.onCancel} variant="danger-soft">
          {t('actions.cancelOrder')}
        </Button>
      )}
      <View className="flex-row gap-3">
        <Button
          className="flex-1"
          isDisabled={isBusy}
          onPress={props.onPrintTickets}
          variant="secondary"
        >
          {t('tickets')}
        </Button>
        <Button
          className="flex-1"
          isDisabled={isBusy}
          onPress={props.onShareTickets}
          variant="secondary"
        >
          {t('share')}
        </Button>
      </View>
      {order.invoice && (
        <Button isDisabled={isBusy} onPress={props.onInvoice} variant="secondary">
          {t('invoice')}
        </Button>
      )}
    </View>
  );
}

/**
 * An order on its own screen (doc 23's M5), as the dashboard's drawer: its status and what the
 * organiser receives, the buyer, its tickets and its money; and what can be done with it, each as
 * the account's role allows: resend the tickets, refund (a sale), cancel (a box office sale, whose
 * money went back by hand), the tickets and its invoice as PDFs.
 */
export function OrderScreen(props: OrderScreenProps) {
  const t = useTranslations('orders');
  const { order, powers } = props;

  return (
    <Screen edges={BELOW_HEADER}>
      <ScrollView contentContainerClassName="gap-6 p-6" contentInsetAdjustmentBehavior="automatic">
        <View className="gap-2">
          <View className="flex-row items-center gap-2">
            <Text accessibilityRole="header" className="text-2xl font-bold text-foreground">
              {order.code}
            </Text>
            <Chip
              color={
                order.status === 'PAID'
                  ? 'success'
                  : order.status === 'CANCELLED'
                    ? 'danger'
                    : 'warning'
              }
              size="sm"
              variant="soft"
            >
              {t(`order.status.${order.status}`)}
            </Chip>
          </View>
          <Text className="text-lg text-foreground tabular-nums">
            {`${t('detail.youReceiveAmount', { amount: formatMoney(order.organiserReceives) })}${
              order.refunded.amountMinor > 0
                ? t('detail.refundedSuffix', { amount: formatMoney(order.refunded) })
                : ''
            }`}
          </Text>
        </View>
        <Actions {...props} />
        <Buyer canEdit={powers.canEdit} onEditBuyer={props.onEditBuyer} order={order} />
        <Tickets canEdit={powers.canEdit} onEditHolder={props.onEditHolder} order={order} />
        <Money order={order} />
      </ScrollView>
    </Screen>
  );
}
