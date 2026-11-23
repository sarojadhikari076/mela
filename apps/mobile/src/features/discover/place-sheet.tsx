import type { PublicCity } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { Icon } from '@mela/native/ui/icon';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { ScrollView, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import type { Place } from './place';

export type PlaceSheetProps = {
  cities: readonly PublicCity[] | undefined;
  current: Place | null;
  onChoose: (place: Place) => void;
};

const isCity = (place: Place | null, slug: string) => place?.kind === 'city' && place.slug === slug;

/** The tick at the end of the place in use, as iOS's own lists mark a choice. */
const tickIf = (isOn: boolean) =>
  isOn ? <Icon name="check" size={17} tone="accent" weight="semibold" /> : undefined;

/**
 * Where Discover looks (decision 1038): everywhere, every event outside Nepal for Nepalis abroad,
 * or one city, each with how many events are still to come there. Cities with nothing on are left
 * out, so no choice leads to an empty page.
 */
export function PlaceSheet({ cities, current, onChoose }: PlaceSheetProps) {
  const t = useTranslations('discover');
  const language = useLocale();
  const listed = (cities ?? []).filter(({ upcomingCount }) => upcomingCount > 0);

  return (
    <View className="flex-1 bg-background" collapsable={false}>
      <ScrollView contentContainerClassName="gap-6 px-5 pb-10 pt-7">
        <Text accessibilityRole="header" className="text-2xl font-bold text-foreground">
          {t('placeTitle')}
        </Text>
        <ListCard inset="leading" look="inset">
          <ListRow
            accessory={tickIf(current?.kind === 'everywhere')}
            isSelected={current?.kind === 'everywhere'}
            leading={<IconTile name="globe" />}
            onPress={() => {
              onChoose({ kind: 'everywhere' });
            }}
            title={t('everywhere')}
          />
          <ListRow
            accessory={tickIf(current?.kind === 'abroad')}
            isSelected={current?.kind === 'abroad'}
            leading={<IconTile name="language" />}
            onPress={() => {
              onChoose({ kind: 'abroad' });
            }}
            subtitle={t('abroadHint')}
            title={t('abroad')}
          />
        </ListCard>
        <Section title={t('cities')}>
          {cities === undefined ? (
            <RowsSkeleton rows={4} />
          ) : (
            <ListCard inset="leading" look="inset">
              {listed.map((city) => (
                <ListRow
                  isSelected={isCity(current, city.slug)}
                  key={city.slug}
                  leading={<IconTile name="location" />}
                  onPress={() => {
                    onChoose({
                      kind: 'city',
                      slug: city.slug,
                      name: city.name,
                      nameNe: city.nameNe,
                      timezone: city.timezone,
                    });
                  }}
                  subtitle={t('upcoming', { count: city.upcomingCount })}
                  title={language === 'ne' ? city.nameNe : city.name}
                />
              ))}
            </ListCard>
          )}
        </Section>
      </ScrollView>
    </View>
  );
}
