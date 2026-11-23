import { useLocale, useTranslations } from 'use-intl';

import type { Place } from './place';

/** A place as the reader says it: a city in their language, or everywhere, or outside Nepal. */
export function usePlaceName(place: Place | null): string {
  const t = useTranslations('discover');
  const language = useLocale();

  if (place === null || place.kind === 'everywhere') {
    return t('everywhere');
  }

  if (place.kind === 'abroad') {
    return t('abroad');
  }

  return language === 'ne' ? place.nameNe : place.name;
}
