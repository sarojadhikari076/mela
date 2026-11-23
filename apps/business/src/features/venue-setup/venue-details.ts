import {
  languageOf,
  toCurrencyCode,
  type BookingTerms,
  type HallView,
  type MenuPackageView,
  type PeakPriceView,
  type ShiftView,
  type VenueAddOnView,
  type VenueSetup,
} from '@mela/contracts';
import { endsNextDay } from '@mela/contracts';
import { bikramSambatMonth, formatMoney } from '@mela/i18n';
import { useLocale, useTranslations } from 'use-intl';

import { clock } from './venue-format';

/**
 * What each row of the venue says under its name, in the account's language, as the dashboard's
 * `price-details` and halls tab say it: a hall's capacity, parts and rents; a shift's times; a
 * package's price, minimum and menu; an add-on's price; when a peak price applies; the terms.
 */
export function useVenueDetails(setup: VenueSetup) {
  const t = useTranslations('venue');
  const words = useTranslations('venueApp');
  const language = languageOf(useLocale());
  const currency = toCurrencyCode(setup.currency);
  const money = (amountMinor: number) => formatMoney({ amountMinor, currency });
  const hallNames = new Map(setup.halls.map(({ id, name }) => [id, name]));
  const shiftNames = new Map(setup.shifts.map(({ id, name }) => [id, name]));

  return {
    hall: ({ seatedCapacity, floatingCapacity, partIds, rents }: HallView) =>
      [
        t('hall.capacity', { seated: seatedCapacity, floating: floatingCapacity }),
        partIds.length > 0
          ? t('hall.combines', { parts: partIds.map((id) => hallNames.get(id) ?? '').join(' + ') })
          : '',
        rents.length > 0
          ? rents
              .map(
                ({ shiftId, amountMinor }) =>
                  `${shiftNames.get(shiftId) ?? ''} ${money(amountMinor)}`,
              )
              .join(' · ')
          : t('hall.noRent'),
      ]
        .filter((line) => line !== '')
        .join(' · '),
    shift: ({ startMinute, endMinute }: ShiftView) =>
      t(endsNextDay(endMinute) ? 'shift.timesNextDay' : 'shift.times', {
        start: clock(startMinute, language),
        end: clock(endMinute, language),
      }),
    package: ({ pricePerPlateMinor, minimumPlates, includesHall, menu }: MenuPackageView) =>
      [
        t('package.priceLine', { price: money(pricePerPlateMinor), plates: minimumPlates }),
        t(includesHall ? 'package.hallIncluded' : 'package.hallExtra'),
        menu.length > 0 ? words('dishes', { count: menu.length }) : '',
      ]
        .filter((line) => line !== '')
        .join(' · '),
    addOn: ({ priceMinor, per }: VenueAddOnView) =>
      t(`addOn.priceLine.${per}`, { price: money(priceMinor) }),
    peak: ({ appliesTo, months, upliftBp, minimumPlates }: PeakPriceView) =>
      [
        t('peak.rule', {
          uplift: `${String(upliftBp / 100)}%`,
          when:
            appliesTo === 'SAAIT_DATES'
              ? t('peak.onSaait')
              : months.map((month) => bikramSambatMonth(month, language)).join(', '),
        }),
        minimumPlates === null ? '' : t('peak.atLeast', { plates: minimumPlates }),
      ]
        .filter((line) => line !== '')
        .join(' · '),
    terms: ({ advanceBp, balanceDueDays, holdDays }: BookingTerms) =>
      words('termsSummary', { advance: advanceBp / 100, balance: balanceDueDays, hold: holdDays }),
    tiers: ({ cancellation }: BookingTerms) =>
      cancellation.length === 0
        ? words('noTiers')
        : [...cancellation]
            .sort((first, second) => second.daysBefore - first.daysBefore)
            .map(({ daysBefore, keepBp }) =>
              words('tierLine', { days: daysBefore, keep: keepBp / 100 }),
            )
            .join(' · '),
  };
}
