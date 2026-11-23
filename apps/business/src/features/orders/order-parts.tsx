import type { OrderDetail } from '@mela/contracts';
import { formatDayMonthIn, formatMoney, formatTimeIn } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { EmptyState } from '@mela/native/ui/empty-state';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow, type RowTone } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { Card, cn, Separator } from 'heroui-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

type OrderPartProps = { order: OrderDetail };

type BuyerProps = OrderPartProps & { onEditBuyer: () => void; canEdit: boolean };

/** How to reach whoever bought, each on its own line with its icon: email, phone and address. */
function contactRows(order: OrderDetail) {
  return [
    { key: 'email', icon: 'mail', line: order.email },
    { key: 'phone', icon: 'call', line: order.phone },
    { key: 'address', icon: 'location', line: order.address.join(', ') },
  ] as const;
}

/** Who bought, how to reach them, and how a box office sale was paid. */
export function Buyer({ order, onEditBuyer, canEdit }: BuyerProps) {
  const t = useTranslations('orders');
  const rows = contactRows(order).filter(({ line }) => line !== '');
  const canChange = canEdit && order.kind !== 'GUEST';
  const hasNote = order.kind === 'BOX_OFFICE' && order.doorPayment !== null;

  // A guest with no contact has nothing here to read or change, so no heading stands alone.
  if (rows.length === 0 && !hasNote && !canChange) {
    return null;
  }

  return (
    <Section
      action={
        canChange
          ? { icon: 'edit', label: t('actions.editBuyer'), onPress: onEditBuyer }
          : undefined
      }
      footer={
        order.kind === 'BOX_OFFICE' && order.doorPayment
          ? t('detail.boxOfficeNote', {
              seller: order.soldByName ?? t('detail.formerMember'),
              payment: t(`detail.doorPayment.${order.doorPayment}`),
            })
          : undefined
      }
      title={order.kind === 'GUEST' ? t('detail.guest') : t('detail.buyer')}
    >
      {rows.length > 0 && (
        <ListCard inset="leading">
          {rows.map(({ key, icon, line }) => (
            <ListRow
              key={key}
              leading={<IconTile name={icon} />}
              title={line}
              titleLines={key === 'address' ? 2 : 1}
            />
          ))}
        </ListCard>
      )}
    </Section>
  );
}

type TicketsProps = OrderPartProps & { onEditHolder: (ticketId: string) => void; canEdit: boolean };

type Ticket = OrderDetail['tickets'][number];

/**
 * Who a ticket is for, where that isn't the buyer: a ticket bought for the buyer, or a walk-up's
 * for nobody named, is its kind alone.
 */
function holderOf(ticket: Ticket, buyerName: string): string | null {
  const holder = ticket.holderName.trim();

  return holder === '' || holder === buyerName.trim() ? null : holder;
}

/**
 * Each ticket as a line (decision 1015): who it's for where that isn't the buyer, else its kind;
 * then its kind and door code under it, or that it's void in red, and once in, when it was let in
 * in green. A valid one opens to change who it's for.
 */
export function Tickets({ order, onEditHolder, canEdit }: TicketsProps) {
  const t = useTranslations('orders.detail');
  const language = useLocale();
  const zone = { timeZone: order.timezone, language };

  return (
    <Section title={t('tickets')}>
      {order.tickets.length === 0 ? (
        <EmptyState icon="qr" isInline title={t('noTickets')} />
      ) : (
        <ListCard>
          {order.tickets.map((ticket) => {
            const isEditable = canEdit && ticket.status === 'VALID';
            const holder = holderOf(ticket, order.buyerName);
            const isVoid = ticket.status !== 'VALID';
            const letIn = ticket.admittedAt
              ? t('letIn', {
                  when: `${formatDayMonthIn(ticket.admittedAt, zone)} ${formatTimeIn(ticket.admittedAt, zone)}`,
                })
              : '';

            return (
              <ListRow
                accessibilityLabel={
                  isEditable ? t('editHolder', { code: ticket.manualCode }) : undefined
                }
                key={ticket.id}
                onPress={
                  isEditable
                    ? () => {
                        onEditHolder(ticket.id);
                      }
                    : undefined
                }
                subtitle={`${holder === null ? '' : `${ticket.name} · `}${
                  isVoid ? t('void', { code: ticket.manualCode }) : ticket.manualCode
                }${ticket.attendeeEmailedAt ? t('emailed') : ''}${letIn}`}
                subtitleTone={isVoid ? 'danger' : ticket.admittedAt ? 'success' : 'muted'}
                title={holder ?? ticket.name}
              />
            );
          })}
        </ListCard>
      )}
    </Section>
  );
}

/** What was bought, line by line: how many of what, its options, and its price each. */
export function Items({ order }: OrderPartProps) {
  const t = useTranslations('orders.detail');

  if (order.items.length === 0) {
    return null;
  }

  return (
    <Section title={t('items')}>
      <ListCard>
        {order.items.map((item) => (
          <ListRow
            key={item.id}
            subtitle={item.choices.join(' · ')}
            title={`${String(item.quantity)} × ${item.name}`}
            value={t('each', { price: formatMoney(item.unitPrice) })}
          />
        ))}
      </ListCard>
    </Section>
  );
}

type RowProps = { label: string; value: string; isTotal?: boolean };

/** A line of the money: what it is, and how much; a total in the text colour and its weight. */
function Row({ label, value, isTotal = false }: RowProps) {
  return (
    <View accessible className="flex-row items-baseline justify-between gap-3">
      <Text
        className={cn('flex-1 text-base', isTotal ? 'font-semibold text-foreground' : 'text-muted')}
      >
        {label}
      </Text>
      <Text className={cn('text-base tabular-nums text-foreground', isTotal && 'font-semibold')}>
        {value}
      </Text>
    </View>
  );
}

/** What the buyer paid, then what went back and what Mela keeps, down to what the organiser receives. */
function Breakdown({ order }: OrderPartProps) {
  const t = useTranslations('orders.detail');

  return (
    <Card className="gap-3 p-4">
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
      <Separator />
      <Row isTotal label={t('buyerPaid')} value={formatMoney(order.total)} />
      {order.refunded.amountMinor > 0 && (
        <Row label={t('refunded')} value={`−${formatMoney(order.refunded)}`} />
      )}
      <Row
        label={order.messageFee.amountMinor > 0 ? t('melaFeeWithSms') : t('melaFee')}
        value={`−${formatMoney(order.platformFee)}`}
      />
      <Separator />
      <Row isTotal label={t('youReceive')} value={formatMoney(order.organiserReceives)} />
      {order.vat.amountMinor > 0 && <Row label={t('vatIncluded')} value={formatMoney(order.vat)} />}
    </Card>
  );
}

/** What a refund's line says by its colour: on its way amber, failed red, done quiet. */
const REFUND_TONES: Record<string, RowTone> = {
  PENDING: 'warning',
  SUCCEEDED: 'muted',
  FAILED: 'danger',
};

/**
 * Each refund made on the order, as a ledger line: how much and where it is, why and by whom in the
 * colour its state means, and when.
 */
function Refunds({ order }: OrderPartProps) {
  const t = useTranslations('orders.detail');
  const reasons = useTranslations('orders.order.refundReason');
  const language = useLocale();

  if (order.refunds.length === 0) {
    return null;
  }

  return (
    <ListCard>
      {order.refunds.map((refund) => (
        <ListRow
          key={refund.id}
          subtitle={t('refundBy', { reason: reasons(refund.reason), name: refund.actorName })}
          subtitleTone={REFUND_TONES[refund.status] ?? 'muted'}
          title={t('refundLine', { amount: formatMoney(refund.amount), status: refund.status })}
          valueDetail={formatDayMonthIn(refund.createdAt, { timeZone: order.timezone, language })}
        />
      ))}
    </ListCard>
  );
}

type MoneyProps = OrderPartProps & {
  /** Refunding a sale, or cancelling a box office sale, beside the section's title. */
  action?: ReactNode;
};

/** What the buyer paid, what went back, and what the organiser receives, as the dashboard's. */
export function Money({ order, action }: MoneyProps) {
  const t = useTranslations('orders.detail');

  return (
    <Section action={action} title={t('payment')}>
      <Breakdown order={order} />
      <Refunds order={order} />
    </Section>
  );
}
