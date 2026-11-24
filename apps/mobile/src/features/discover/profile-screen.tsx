import { usePull } from '@mela/native/pull';
import { Text } from '@mela/native/text';
import { EmptyState } from '@mela/native/ui/empty-state';
import { InitialsAvatar } from '@mela/native/ui/initials-avatar';
import { PagedList } from '@mela/native/ui/paged-list';
import { ScreenTitle } from '@mela/native/ui/screen-title';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { LinkButton } from 'heroui-native';
import { Linking, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { useBrandColourWhileFocused } from '../../shared/brand';
import { EventImage } from '../../shared/event-image';
import {
  eventsQuery,
  NotListed,
  PROFILE_FILTER,
  profileQuery,
  type Profile,
  type ProfileKind,
} from '../../shared/public-events';

import { EventRow } from './event-cards';
import { useOpenEvent } from './use-open-event';

type HeaderProps = { profile: Profile | undefined; kind: ProfileKind };

/** The profile's name, what it is, its own words and links, then how much is on. */
function ProfileHeader({ profile, kind }: HeaderProps) {
  const t = useTranslations('profile');

  if (profile === undefined) {
    return <RowsSkeleton rows={1} />;
  }

  const host = (link: string) => new URL(link).host.replace(/^www\./, '');

  return (
    <View className="gap-4 pb-3 pt-1">
      <View className="flex-row items-center gap-4">
        {profile.logoUrl === null ? (
          <InitialsAvatar name={profile.name} size="lg" />
        ) : (
          <EventImage className="size-16 rounded-full" url={profile.logoUrl} />
        )}
        <View className="flex-1 gap-0.5">
          <Text className="text-sm font-semibold text-accent">{t(`kind.${kind}`)}</Text>
          <ScreenTitle numberOfLines={2} variant="title">
            {profile.name}
          </ScreenTitle>
          {profile.detail !== '' && <Text className="text-sm text-muted">{profile.detail}</Text>}
        </View>
      </View>
      {profile.about !== '' && (
        <Text className="text-base leading-6 text-muted">{profile.about}</Text>
      )}
      {profile.links.length > 0 && (
        <View className="flex-row flex-wrap gap-x-4 gap-y-1">
          {profile.links.map((link) => (
            <LinkButton
              key={link}
              onPress={() => {
                void Linking.openURL(link);
              }}
            >
              {host(link)}
            </LinkButton>
          ))}
        </View>
      )}
      <Text accessibilityRole="header" className="pt-2 text-xl font-bold text-foreground">
        {t('upcoming', { count: profile.upcomingCount })}
      </Text>
    </View>
  );
}

type ProfileScreenProps = { kind: ProfileKind; slug: string };

/**
 * An organiser's, artist's, venue's or city's page (decision 1038, the storefront's `/o`,
 * `/artists`, `/venues` and `/cities`): who or where, in their own words, and everything listed
 * there still to come. A page with nothing listed doesn't exist, as on the web (decision 526).
 */
export function ProfileScreen({ kind, slug }: ProfileScreenProps) {
  const t = useTranslations('profile');
  const words = useTranslations('common');
  const profile = useQuery(profileQuery(kind, slug));
  const events = useInfiniteQuery(eventsQuery({ [PROFILE_FILTER[kind]]: slug }));

  // An organiser's page in their own colour while it's on top, as the storefront's is (1080).
  useBrandColourWhileFocused(profile.data?.brandColor);
  const pull = usePull(async () => {
    await Promise.all([profile.refetch(), events.refetch()]);
  });
  const open = useOpenEvent();

  if (profile.error instanceof NotListed) {
    return (
      <View className="flex-1 justify-center bg-background px-5">
        <Stack.Screen options={{ title: '' }} />
        <EmptyState description={t('goneBody')} icon="search" title={t('goneTitle')} />
      </View>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: '' }} />
      <PagedList
        emptyIcon="event"
        failed={events.isError}
        hasMore={events.hasNextPage}
        isRefreshing={pull.isRefreshing}
        keyOf={(event) => event.id}
        onMore={() => {
          if (!events.isFetchingNextPage) {
            void events.fetchNextPage();
          }
        }}
        onRefresh={pull.onRefresh}
        onRetry={() => {
          void events.refetch();
        }}
        render={(event) => (
          <EventRow event={event} onOpen={open.onOpen} onPressIn={open.onPressIn} />
        )}
        rows={events.data?.pages.flatMap((page) => page.items)}
        rowsDrawThemselves
        skeleton={<RowsSkeleton isPlain rows={5} />}
        top={<ProfileHeader kind={kind} profile={profile.data} />}
        words={{
          emptyTitle: t('noneTitle'),
          emptyHint: t('noneHint'),
          failed: t('loadFailed'),
          retry: words('retry'),
        }}
      />
    </>
  );
}
