import { BarButton } from '@mela/native/ui/bar-button';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Linking, Platform, Share } from 'react-native';
import { useTranslations } from 'use-intl';

import { saleOf } from '../../../features/event/event-sale';
import { EventScreen } from '../../../features/event/event-screen';
import { WEB_URL } from '../../../lib/config';
import { useBrandColourWhileFocused } from '../../../shared/brand';
import { mapsUrl } from '../../../shared/order-links';
import { availabilityQuery, eventQuery, NotListed } from '../../../shared/public-events';

/** An event's page, by its slug, as a list or a storefront link opens it. */
export default function EventRoute() {
  const t = useTranslations('event');
  const router = useRouter();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const event = useQuery(eventQuery(slug));
  const availability = useQuery(availabilityQuery(slug));

  // The organiser's own colour while their event is on top, as the storefront's page wears it.
  useBrandColourWhileFocused(event.data?.brandColor);
  const share = () => {
    const url = `${WEB_URL}/e/${encodeURIComponent(slug)}`;
    const name = event.data?.name ?? '';

    Share.share(Platform.OS === 'ios' ? { message: name, url } : { message: `${name} ${url}` }, {
      subject: name,
    }).catch(() => undefined);
  };

  return (
    <>
      {/* The artwork runs to the top, under a see-through bar with only its buttons. */}
      <Stack.Screen
        options={{
          title: '',
          headerTransparent: true,
          headerStyle: { backgroundColor: 'transparent' },
        }}
      />
      {/* Android's bar has no toolbar without `@expo/ui`: Share is its own button there (1081). */}
      {Platform.OS === 'android' && (
        <Stack.Screen
          options={{
            // Over the artwork, each on a filled circle, as a bare arrow was lost in the picture.
            headerLeft: () => (
              <BarButton
                icon="back"
                isOnImage
                label={t('back')}
                onPress={() => {
                  router.back();
                }}
              />
            ),
            headerRight: () => (
              <BarButton icon="share" isOnImage label={t('share')} onPress={share} />
            ),
          }}
        />
      )}
      {Platform.OS === 'ios' && (
        <Stack.Toolbar placement="right">
          <Stack.Toolbar.Button
            accessibilityLabel={t('share')}
            icon="square.and.arrow.up"
            onPress={share}
          />
        </Stack.Toolbar>
      )}
      <EventScreen
        event={event.data}
        isError={event.isError}
        isGone={event.error instanceof NotListed}
        isHolding={false}
        onArtist={(artist) => {
          router.push({ pathname: '/artist/[slug]', params: { slug: artist } });
        }}
        onBuy={() => {
          router.push({ pathname: '/event/[slug]/tickets', params: { slug } });
        }}
        onOrganiser={() => {
          if (event.data) {
            router.push({
              pathname: '/organiser/[slug]',
              params: { slug: event.data.organiserSlug },
            });
          }
        }}
        onRetry={() => {
          void event.refetch();
        }}
        onWhere={() => {
          const venue = event.data?.venue;

          if (venue) {
            router.push({ pathname: '/venue/[slug]', params: { slug: venue.slug } });
          } else if (event.data) {
            const { venueName, venueAddress, city } = event.data;

            void Linking.openURL(
              mapsUrl([venueName, venueAddress, city].filter(Boolean).join(', ')),
            );
          }
        }}
        sale={availability.data ? saleOf(availability.data) : undefined}
      />
    </>
  );
}
