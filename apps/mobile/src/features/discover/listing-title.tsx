import { CATEGORY_SLUGS } from '@mela/buyer-core';
import { Text } from '@mela/native/text';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import type { Listing } from './listing';

type ListingTitleProps = { title: string; detail?: string };

/**
 * A pushed listing's title in the page, large, with what else narrows it under it. The bar above
 * keeps only the way back, as an order's page does: the title is said once.
 */
export function ListingTitle({ title, detail }: ListingTitleProps) {
  return (
    <View className="gap-1 pb-3 pt-1">
      <Text
        accessibilityRole="header"
        className="text-[30px] font-bold leading-9 text-foreground"
        numberOfLines={2}
      >
        {title}
      </Text>
      {detail !== undefined && detail !== '' && (
        <Text className="text-base text-muted">{detail}</Text>
      )}
    </View>
  );
}

/**
 * What a listing is called: the search, else its day, else its kind, else free, else every event;
 * with the rest of what narrows it, and where, under it.
 */
export function useListingHeading(
  { filters, isAbroad }: Listing,
  cityName: string | null,
): { title: string; detail: string } {
  const t = useTranslations('discover');
  const { when, category, price, q } = filters;
  const kind = category === undefined ? null : t(`category.${CATEGORY_SLUGS[category]}`);
  const free = price === 'free' ? t('freeChip') : null;
  const day = when === undefined ? null : t(`when.${when}`);
  const parts = [q, day, kind, free].filter((part): part is string => part != null && part !== '');
  const where = cityName ?? (isAbroad ? t('abroad') : t('everywhere'));

  return {
    title: parts[0] ?? t('allEvents'),
    detail: [...parts.slice(1), where].join(' · '),
  };
}
