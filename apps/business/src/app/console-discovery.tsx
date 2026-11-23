import { FEATURED_LIMIT, type DiscoveryEvent, type PlatformDiscovery } from '@mela/contracts';
import { formatDate } from '@mela/i18n';
import { showMenu } from '@mela/native/action-menu';
import { ErrorState } from '@mela/native/ui/empty-state';
import { Icon } from '@mela/native/ui/icon';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { SettingsPage } from '@mela/native/ui/settings-page';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { useQuery } from '@tanstack/react-query';
import { Stack, useRouter, type Href } from 'expo-router';
import { Button } from 'heroui-native';

import { moved } from '../features/console/featured-order';
import { discoveryQuery } from '../features/console/platform-queries';
import { useSaveFeatured } from '../features/console/use-featured';
import { useCurrentSession } from '../shared/session';

/** "Riverside Events · 12 Apr · Kathmandu", where and by whom. */
const lineOf = (event: DiscoveryEvent) =>
  [event.organiserName, formatDate(event.startsAt), event.cityName]
    .filter((part) => part !== null)
    .join(' · ');

type DiscoverySectionProps = {
  discovery: PlatformDiscovery;
  isAdmin: boolean;
  onOpen: (href: Href) => void;
};

/** The home page's Featured shelf in its order, each event moved or taken off from its menu. */
function FeaturedSection({ discovery, isAdmin, onOpen }: DiscoverySectionProps) {
  const save = useSaveFeatured();
  const { featured } = discovery;
  const ids = featured.map(({ id }) => id);
  return (
    <>
      <Section
        footer="The home page’s first shelf, in this order. Only listed events still to come can be on it."
        title="Featured"
      >
        <ListCard look="inset">
          {featured.length === 0 ? (
            <ListRow title="Nothing featured" />
          ) : (
            featured.map((event, index) => (
              <ListRow
                key={event.id}
                onPress={
                  isAdmin
                    ? () => {
                        showMenu({
                          title: event.name,
                          cancel: 'Close',
                          actions: [
                            ...(index > 0
                              ? [
                                  {
                                    label: 'Move up',
                                    onPress: () => void save(moved(ids, event.id, -1), 'Moved up'),
                                  },
                                ]
                              : []),
                            ...(index < featured.length - 1
                              ? [
                                  {
                                    label: 'Move down',
                                    onPress: () => void save(moved(ids, event.id, 1), 'Moved down'),
                                  },
                                ]
                              : []),
                            {
                              label: 'Take off the shelf',
                              isDestructive: true,
                              onPress: () => {
                                void save(
                                  ids.filter((id) => id !== event.id),
                                  `${event.name} is off the shelf`,
                                );
                              },
                            },
                          ],
                        });
                      }
                    : undefined
                }
                pressOpens="menu"
                subtitle={lineOf(event)}
                title={`${String(index + 1)}. ${event.name}`}
              />
            ))
          )}
        </ListCard>
      </Section>
      {isAdmin && featured.length < FEATURED_LIMIT && (
        <Button
          className="-mt-3 self-start"
          onPress={() => {
            onOpen('/console-featured-add');
          }}
          size="sm"
          variant="secondary"
        >
          <Icon name="add" size={15} tone="accent-soft-foreground" />
          <Button.Label>Feature an event</Button.Label>
        </Button>
      )}
    </>
  );
}

/** Where duplicates are merged, an artist's or a venue's. */
function DuplicatesSection({ onOpen }: Pick<DiscoverySectionProps, 'onOpen'>) {
  return (
    <Section
      footer="Organisers add artists and venues as they type, so the same one can appear twice. Merging moves every event to the one you keep."
      title="Duplicates"
    >
      <ListCard inset="leading" look="inset">
        <ListRow
          leading={<IconTile name="person" />}
          onPress={() => {
            onOpen({ pathname: '/console-merge', params: { kind: 'artist' } });
          }}
          title="Merge duplicate artists"
        />
        <ListRow
          leading={<IconTile name="location" />}
          onPress={() => {
            onOpen({ pathname: '/console-merge', params: { kind: 'venue' } });
          }}
          title="Merge duplicate venues"
        />
      </ListCard>
    </Section>
  );
}

/** The cities buyers browse by, each changed and a new one added by an admin. */
function CitiesSection({ discovery, isAdmin, onOpen }: DiscoverySectionProps) {
  const { cities } = discovery;
  return (
    <>
      <Section
        footer="Buyers browse by these, and organisers place their events in them."
        title={`Cities (${String(cities.length)})`}
      >
        <ListCard look="inset">
          {cities.map((city) => (
            <ListRow
              key={city.id}
              onPress={
                isAdmin
                  ? () => {
                      onOpen({ pathname: '/console-city', params: { id: city.id } });
                    }
                  : undefined
              }
              subtitle={`${city.countryCode} · ${city.timezone}`}
              title={city.name}
              value={String(city.upcomingCount)}
              valueDetail="to come"
            />
          ))}
        </ListCard>
      </Section>
      {isAdmin && (
        <Button
          className="-mt-3 self-start"
          onPress={() => {
            onOpen('/console-city');
          }}
          size="sm"
          variant="secondary"
        >
          <Icon name="add" size={15} tone="accent-soft-foreground" />
          <Button.Label>Add a city</Button.Label>
        </Button>
      )}
    </>
  );
}

/**
 * Discovery (decision 1032), the dashboard's on a phone: the home page's Featured shelf in its
 * order, merging duplicate artists and venues organisers made, and the cities buyers browse by.
 * Support looks; an admin changes them.
 */
export default function ConsoleDiscoveryRoute() {
  const router = useRouter();
  const { user } = useCurrentSession();
  const discovery = useQuery(discoveryQuery);
  const isAdmin = user?.platformRole === 'ADMIN';

  if (discovery.data === undefined) {
    return (
      <>
        <Stack.Screen options={{ title: 'Discovery' }} />
        <SettingsPage>
          {discovery.isError ? (
            <ErrorState
              onRetry={() => {
                void discovery.refetch();
              }}
              retry="Try again"
              title="Discovery couldn’t be read."
            />
          ) : (
            <RowsSkeleton rows={6} />
          )}
        </SettingsPage>
      </>
    );
  }

  const open = (href: Href) => {
    router.push(href);
  };

  return (
    <>
      <Stack.Screen options={{ title: 'Discovery' }} />
      <SettingsPage>
        <FeaturedSection discovery={discovery.data} isAdmin={isAdmin} onOpen={open} />
        <DuplicatesSection onOpen={open} />
        <CitiesSection discovery={discovery.data} isAdmin={isAdmin} onOpen={open} />
      </SettingsPage>
    </>
  );
}
