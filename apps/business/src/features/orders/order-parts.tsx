import type { OrderDetail } from '@mela/contracts';
import { formatDateTimeIn, formatDayMonthIn, formatMoney } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { IconTile, type TileTone } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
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

type Ticket = OrderDetail['tickets'][number];

/** Under a ticket's name: its kind, its door code (or that it's void), and whether it was sent and used. */
function ticketLine(
  ticket: Ticket,
  t: ReturnType<typeof useTranslations<'orders.detail'>>,
  when: string,
) {
  return `${ticket.holderName.trim() ? `${ticket.name} · ` : ''}${
    ticket.status === 'VALID' ? ticket.manualCode : t('void', { code: ticket.manualCode })
  }${ticket.attendeeEmailedAt ? t('emailed') : ''}${ticket.admittedAt ? t('letIn', { when }) : ''}`;
}

/** Each ticket: who it's for, its door code, whether it was let in; a valid one opens to change who. */
export function Tickets({ order, onEditHolder, canEdit }: TicketsProps) {
  const t = useTranslations('orders.detail');
  const language = useLocale();
  const zone = { timeZone: order.timezone, language };

  return (
    <Section title={t('tickets')}>
      {order.tickets.length === 0 ? (
        <Card className="p-4">
          <Text className="text-sm text-muted">{t('noTickets')}</Text>
        </Card>
      ) : (
        <ListCard inset="leading">
          {order.tickets.map((ticket) => {
            const isEditable = canEdit && ticket.status === 'VALID';

            return (
              <ListRow
                accessibilityLabel={
                  isEditable ? t('editHolder', { code: ticket.manualCode }) : undefined
                }
                key={ticket.id}
                leading={
                  <IconTile
                    name={ticket.admittedAt ? 'checkCircle' : 'qr'}
                    tone={ticket.admittedAt ? 'success' : 'neutral'}
                  />
                }
                onPress={
                  isEditable
                    ? () => {
                        onEditHolder(ticket.id);
                      }
                    : undefined
                }
                subtitle={ticketLine(
                  ticket,
                  t,
                  ticket.admittedAt ? formatDateTimeIn(ticket.admittedAt, zone) : '',
                )}
                subtitleLines={2}
                // A walk-up's ticket is for nobody named: its own name is enough.
                title={ticket.holderName.trim() || ticket.name}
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
      <ListCard inset="leading">
        {order.items.map((item) => (
          <ListRow
            key={item.id}
            leading={<IconTile name="event" />}
            subtitle={item.choices.join(' · ')}
            title={`${String(item.quantity)} × ${item.name}`}
            titleLines={2}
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

const REFUND_TONES = { PENDING: 'warning', SUCCEEDED: 'neutral', FAILED: 'danger' } as const;

/** Each refund made on the order: how much and where it is, why and by whom, and when. */
function Refunds({ order }: OrderPartProps) {
  const t = useTranslations('orders.detail');
  const reasons = useTranslations('orders.order.refundReason');
  const language = useLocale();

  if (order.refunds.length === 0) {
    return null;
  }

  return (
    <ListCard inset="leading">
      {order.refunds.map((refund) => (
        <ListRow
          key={refund.id}
          leading={
            <IconTile
              name="refund"
              tone={(REFUND_TONES as Record<string, TileTone>)[refund.status] ?? 'neutral'}
            />
          }
          subtitle={t('refundBy', { reason: reasons(refund.reason), name: refund.actorName })}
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
