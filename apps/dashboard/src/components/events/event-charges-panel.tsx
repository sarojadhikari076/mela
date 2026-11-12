import { Paragraph } from '@heroui/react';
import type { Charge, CurrencyCode, TicketChannel } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { messagePriceFor, money } from '@mela/pricing';
import type { Route } from 'next';
import { getTranslations } from 'next-intl/server';

import { ActionLink } from '../../shared/action-link';
import { Panel } from '../../shared/panel';

export type EventChargesPanelProps = {
  charges: readonly Charge[];
  currency: CurrencyCode;
  channels: readonly TicketChannel[];
  /** The event's settings, where its paid channels are turned on and off. */
  settingsHref: string;
};

type ChargeRowProps = { charge: Charge };

async function ChargeRow({ charge }: ChargeRowProps) {
  const t = await getTranslations('eventDetail.charges');
  const { kind, sent, failed, units, unitPrice, total } = charge;
  const price = unitPrice === null ? '' : formatMoney(unitPrice);

  return (
    <li className="flex flex-col gap-0.5">
      <div className="flex items-baseline justify-between gap-4">
        <span className="text-sm font-medium">{t(`kind.${kind}`)}</span>
        <span className="text-sm font-medium tabular-nums">{formatMoney(total)}</span>
      </div>
      <span className="text-xs text-muted">
        {units === sent ? t('sentAt', { sent, price }) : t('sentCharged', { sent, units, price })}
      </span>
      {failed > 0 && <span className="text-xs text-muted">{t('failed', { failed })}</span>}
    </li>
  );
}

/**
 * What the organiser is charged on top of Mela's fee, taken from their payout (decision 447). Its
 * own panel, not a line under revenue: it is money going out, not coming in, and each kind of
 * charge Mela adds later (WhatsApp, Viber, event services) is another row here rather than another
 * clause in a tile. Shown once the event can run up a charge, so an organiser sees the price before
 * the first one.
 */
export async function EventChargesPanel({
  charges,
  currency,
  channels,
  settingsHref,
}: EventChargesPanelProps) {
  const t = await getTranslations('eventDetail.charges');
  const smsPrice = messagePriceFor(currency, 'SMS');
  const total = money(
    charges.reduce((sum, { total: each }) => sum + each.amountMinor, 0),
    currency,
  );

  if (charges.length === 0 && !channels.includes('SMS')) {
    return null;
  }

  return (
    <section aria-label={t('title')} className="min-w-0">
      <Panel
        action={<ActionLink href={settingsHref as Route}>{t('manage')}</ActionLink>}
        description={t('description')}
        title={t('title')}
      >
        {charges.length === 0 ? (
          <Paragraph size="sm" className="text-muted">
            {smsPrice === null
              ? t('none')
              : t('noneYet', { price: formatMoney(money(smsPrice, currency)) })}
          </Paragraph>
        ) : (
          <>
            <ul className="flex flex-col gap-3">
              {charges.map((charge) => (
                <ChargeRow key={charge.kind} charge={charge} />
              ))}
            </ul>
            {charges.length > 1 && (
              <div className="flex items-baseline justify-between gap-4 border-t border-separator pt-3">
                <span className="text-sm font-medium">{t('total')}</span>
                <span className="text-sm font-semibold tabular-nums">{formatMoney(total)}</span>
              </div>
            )}
          </>
        )}
      </Panel>
    </section>
  );
}
