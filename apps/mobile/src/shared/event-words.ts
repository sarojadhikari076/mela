import { cardPrice } from '@mela/buyer-core';
import type { PublicEventCard } from '@mela/contracts';
import { dateLeafIn, formatMoney, formatTimeIn } from '@mela/i18n';
import { useLocale, useTranslations } from 'use-intl';

type CardEvent = Pick<PublicEventCard, 'startsAt' | 'timezone' | 'fromPrice' | 'fromPaidPrice'>;

/** "Sat 14 Dec · 19:00" in the event's own zone, or its Nepali reading, as a card heads itself. */
export function useCardDate(): (event: Pick<CardEvent, 'startsAt' | 'timezone'>) => string {
  const language = useLocale() === 'ne' ? 'ne' : 'en';

  return ({ startsAt, timezone }) => {
    const leaf = dateLeafIn(startsAt, { timeZone: timezone, language });
    const time = formatTimeIn(startsAt, { timeZone: timezone, language });

    return `${leaf.weekday} ${leaf.day} ${leaf.month} · ${time}`;
  };
}

/** The price line (decision 788): "Free", "Free · from Rs 1,575", "From Rs 1,575", or nothing. */
export function usePriceLine(): (
  event: Pick<CardEvent, 'fromPrice' | 'fromPaidPrice'>,
) => string | null {
  const t = useTranslations('discover');

  return (event) => {
    const price = cardPrice(event);

    if (price === null) {
      return null;
    }

    if (price.key === 'free') {
      return t('free');
    }

    // Written as each currency is at home, Rs 1,575 and £12 alike (decisions 432, 731).
    const money = formatMoney(price.price);

    return price.key === 'from' ? t('from', { price: money }) : t('freeAndFrom', { price: money });
  };
}
