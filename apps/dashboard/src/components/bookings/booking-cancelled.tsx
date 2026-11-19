'use client';

import { Alert, Paragraph } from '@heroui/react';
import { languageOf, toCurrencyCode, type BookingView } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { useLocale, useTranslations } from 'next-intl';

import { whenInNepal } from '../../lib/booking-format';
import { Panel } from '../../shared/panel';

const BASIS_POINTS_IN_PERCENT = 100;

export type CancelledNoticeProps = { booking: BookingView };

/** "Cancelled on 2 Mangsir 2083 · The family moved the pasni to their village." (decision 823) */
export function CancelledNotice({ booking }: CancelledNoticeProps) {
  const t = useTranslations('bookings.booking');
  const language = languageOf(useLocale());

  if (!booking.cancelledAt) {
    return null;
  }

  return (
    <Alert status="danger">
      <Alert.Indicator />
      <Alert.Content>
        <Alert.Title>
          {t('cancelled', { when: whenInNepal(booking.cancelledAt, language) })}
        </Alert.Title>
        {booking.cancelReason && <Alert.Description>{booking.cancelReason}</Alert.Description>}
      </Alert.Content>
    </Alert>
  );
}

export type SettlementPanelProps = {
  booking: BookingView;
  /** The money a cashier saw arrive before the cancellation. */
  paidMinor: number;
  currency: string;
};

/**
 * A cancelled booking's money, in place of what is due (decision 823): what was paid, what the
 * terms keep of it, and the refund owed, written as a sum. A record only: the venue pays any
 * refund itself, and Mela moves no money (decision 663).
 */
export function SettlementPanel({ booking, paidMinor, currency: code }: SettlementPanelProps) {
  const t = useTranslations('bookings.settlement');
  const settled = booking.cancellation;

  if (!settled) {
    return null;
  }

  const currency = toCurrencyCode(code);
  const price = (amountMinor: number) => formatMoney({ amountMinor, currency });
  const line = 'flex items-baseline justify-between gap-3';

  return (
    <Panel aria-label={t('title')} title={t('title')}>
      <dl className="flex flex-col gap-2 text-sm">
        <div className={line}>
          <dt>{t('paid')}</dt>
          <dd className="tabular-nums">{price(paidMinor)}</dd>
        </div>
        <div className={line}>
          <dt className="flex min-w-0 flex-col">
            {t('kept')}
            <span className="text-xs text-muted">
              {t('share', { share: settled.keepBp / BASIS_POINTS_IN_PERCENT })}
            </span>
          </dt>
          <dd className="whitespace-nowrap tabular-nums">− {price(settled.keptMinor)}</dd>
        </div>
        <div className={`${line} border-t border-separator pt-2 text-base font-semibold`}>
          <dt>{t('refund')}</dt>
          <dd className="tabular-nums">{price(settled.refundMinor)}</dd>
        </div>
      </dl>
      {settled.unpaidMinor > 0 && (
        <Paragraph className="text-muted" size="sm">
          {t('unpaid', { unpaid: price(settled.unpaidMinor) })}
        </Paragraph>
      )}
      <Paragraph className="text-muted" size="sm">
        {t('yours')}
      </Paragraph>
    </Panel>
  );
}
