'use client';

import {
  languageOf,
  type Ceremony,
  type OccasionSetting,
  type OccasionSummary,
} from '@mela/contracts';
import { formatLakh } from '@mela/i18n';
import { useLocale, useTranslations } from 'next-intl';

import { adDay, bsDay, digits, shiftClock } from '../../lib/palace-dates';

import type { PlaceBook } from './use-places';

type Named = Pick<OccasionSummary, 'title' | 'kind'>;
type Placed = { setting: OccasionSetting; place: OccasionSummary['place'] };

/** A function's words, in the page's language: its name, its day, where it is, its sums. */
export function useFunctionWords() {
  const t = useTranslations('functions');
  const language = languageOf(useLocale());

  /** "Budhanilkantha, Kathmandu", the local level without its kind, for a short line. */
  const localLevel = (book: PlaceBook | null, localLevelId: number) => {
    const found = book?.find(localLevelId);

    if (!found) {
      return null;
    }

    return language === 'ne'
      ? `${found.level.nameNe}, ${found.districtNe}`
      : `${found.level.nameEn}, ${found.district}`;
  };

  return {
    language,
    name: ({ title, kind }: Named) => title || t(`kind.${kind}`),
    ceremonyName: ({ name, kind }: Pick<Ceremony, 'name' | 'kind'>) =>
      name || t(`ceremony.${kind}`),
    bsDay: (date: string) => bsDay(date, language),
    adDay: (date: string) => adDay(date, language),
    clock: (minutes: number) => shiftClock(minutes, language),
    budget: (amountMinor: number) => formatLakh(amountMinor, language),
    guests: (count: number) => t('page.guests', { count, shown: digits(count, language) }),
    /** "Ward 4, Budhanilkantha, Kathmandu" at home; the setting where the family gave no place. */
    place: ({ setting, place }: Placed, book: PlaceBook | null) => {
      const named = place ? localLevel(book, place.localLevelId) : null;

      if (!place || !named) {
        return t(`setting.${setting}`);
      }

      return place.ward === null
        ? named
        : t('page.ward', { ward: digits(place.ward, language), place: named });
    },
  };
}
