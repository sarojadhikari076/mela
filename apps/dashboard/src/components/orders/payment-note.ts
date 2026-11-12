import type { OrderDetail } from '@mela/contracts';
import type { useTranslations } from 'next-intl';

/**
 * Who took the money and how. A box office sale was paid at the door, so it names how and who sold
 * it, and that Mela's fee on it is owed rather than taken (decision 456).
 */
export function paymentNote(
  order: OrderDetail,
  t: ReturnType<typeof useTranslations<'orderDetail'>>,
) {
  if (order.doorPayment) {
    return t('boxOfficeNote', {
      payment: t(`doorPayment.${order.doorPayment}`),
      seller: order.soldByName ?? t('formerMember'),
    });
  }

  if (order.payment) {
    return t(`receiptNote.${order.payment.provider}`);
  }

  return order.kind === 'GUEST' ? t('guestNote') : t('freeNote');
}
