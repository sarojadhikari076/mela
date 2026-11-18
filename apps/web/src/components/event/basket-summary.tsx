'use client';

import { Ticket } from '@gravity-ui/icons';
import { Button, buttonVariants } from '@heroui/react';
import type { PublicAvailability } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { AnimatedNumber, Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';

import { cardPrice } from '../../lib/card-price';

import { ContinueButton } from './continue-button';

export type BasketSummaryProps = {
  /** The bar on a phone points up to the list; the panel beside the list doesn't need to. */
  place: 'bar' | 'panel';
  fromPrice: PublicAvailability['fromPrice'];
  /** The cheapest paid ticket, said beside a free one as the event's card says it (decision 788). */
  fromPaidPrice: PublicAvailability['fromPrice'];
  count: number;
  subtotal: number;
  currency: string;
  hasAddOn: boolean;
  hasPricedChoice: boolean;
  isHolding: boolean;
  error: string | null;
  onContinue: () => void;
};

/**
 * What the buyer has chosen and the way on (decision 791): the from price and a way to the tickets
 * before anything is chosen, then the count, the all-in total and Continue. The same in the bar on
 * a phone and in the ticket panel's footer beside the list.
 */
export function BasketSummary(props: BasketSummaryProps) {
  const { place, fromPrice, count, subtotal, currency, hasAddOn, hasPricedChoice } = props;
  const t = useTranslations();
  const asTotal = (amountMinor: number) => formatMoney({ amountMinor, currency });
  const price = cardPrice({ fromPrice, fromPaidPrice: props.fromPaidPrice });
  const from =
    price &&
    (price.key === 'free'
      ? t('event.free')
      : t(`discovery.${price.key}`, { price: formatMoney(price.price) }));

  return (
    <>
      {props.error && <Problem message={props.error} />}
      <div className="flex items-center justify-between gap-4">
        {count === 0 ? (
          <>
            <span className="font-semibold whitespace-nowrap tabular-nums">{from}</span>
            {place === 'bar' ? (
              <a className={buttonVariants()} href="#tickets">
                <Ticket aria-hidden />
                {t('picker.getTickets')}
              </a>
            ) : (
              <Button isDisabled>{t('picker.chooseTickets')}</Button>
            )}
          </>
        ) : (
          <>
            <div className="flex min-w-0 flex-col">
              {/* The note rides with the count: beside the total it wrapped mid-phrase on a phone. */}
              <span className="text-sm text-muted">
                {t(hasAddOn ? 'picker.items' : 'picker.tickets', { count })} · {t('picker.allIn')}
              </span>
              {/* Doc 04: a quantity change rolls the total rather than swapping it. */}
              <span className="font-semibold whitespace-nowrap">
                {t.rich(hasPricedChoice ? 'picker.fromTotal' : 'picker.total', {
                  total: () => <AnimatedNumber format={asTotal} value={subtotal} />,
                })}
              </span>
            </div>
            <ContinueButton isHolding={props.isHolding} onPress={props.onContinue} />
          </>
        )}
      </div>
    </>
  );
}
