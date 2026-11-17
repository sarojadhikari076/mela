'use client';

import {
  languageOf,
  type CurrencyCode,
  type MenuPackageView,
  type PeakPriceView,
  type VenueAddOnView,
} from '@mela/contracts';
import { bikramSambatMonth, formatMoney } from '@mela/i18n';
import { useLocale, useTranslations } from 'next-intl';

import { percentText } from '../../lib/venue-format';

/**
 * What each row of the price card says under its name, in the account's language: a package's
 * price, minimum and menu; an add-on's price and unit; when a peak price applies and by how much.
 */
export function usePriceDetails(currency: CurrencyCode) {
  const t = useTranslations('venue');
  const language = languageOf(useLocale());
  const money = (amountMinor: number) => formatMoney({ amountMinor, currency });

  const packageDetail = ({
    pricePerPlateMinor,
    minimumPlates,
    includesHall,
    menu,
  }: MenuPackageView) => (
    <>
      <span className="block">
        {t('package.priceLine', { price: money(pricePerPlateMinor), plates: minimumPlates })}
        {' · '}
        {t(includesHall ? 'package.hallIncluded' : 'package.hallExtra')}
      </span>
      {menu.length > 0 && (
        <ul aria-label={t('package.menu')} className="mt-1 list-disc ps-4">
          {menu.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
    </>
  );

  const addOnDetail = ({ priceMinor, per }: VenueAddOnView) =>
    t(`addOn.priceLine.${per}`, { price: money(priceMinor) });

  const peakDetail = ({ appliesTo, months, upliftBp, minimumPlates }: PeakPriceView) => {
    const uplift = percentText(upliftBp, language);
    const when =
      appliesTo === 'SAAIT_DATES'
        ? t('peak.onSaait')
        : months.map((month) => bikramSambatMonth(month, language)).join(', ');

    return [
      t('peak.rule', { uplift, when }),
      minimumPlates !== null && t('peak.atLeast', { plates: minimumPlates }),
    ]
      .filter(Boolean)
      .join(' · ');
  };

  return { packageDetail, addOnDetail, peakDetail };
}
