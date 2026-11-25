'use client';

import { languageOf, type OccasionSetting, type OccasionSummary } from '@mela/contracts';
import { useLocale, useTranslations } from 'next-intl';

import { digits } from '../../lib/palace-dates';

import type { PlaceBook } from './use-places';

type Placed = { setting: OccasionSetting; place: OccasionSummary['place'] };

/**
 * Where a function at home is, as a household's invitation says it (decision 1121): "Ward 4,
 * Budhanilkantha, Kathmandu", or the setting where the family gave no place. The family's own
 * screens, with the rest of a function's words, moved to the dashboard's Mine (decision 1125).
 */
export function usePlannedPlace() {
  const t = useTranslations('functions');
  const language = languageOf(useLocale());

  return ({ setting, place }: Placed, book: PlaceBook | null) => {
    const found = place ? book?.find(place.localLevelId) : null;

    if (!place || !found) {
      return t(`setting.${setting}`);
    }

    const named =
      language === 'ne'
        ? `${found.level.nameNe}, ${found.districtNe}`
        : `${found.level.nameEn}, ${found.district}`;

    return place.ward === null
      ? named
      : t('page.ward', { ward: digits(place.ward, language), place: named });
  };
}
