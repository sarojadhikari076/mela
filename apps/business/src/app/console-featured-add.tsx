import { formatDate } from '@mela/i18n';
import { EmptyState } from '@mela/native/ui/empty-state';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { SettingsPage } from '@mela/native/ui/settings-page';
import { useQuery } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';

import { discoveryQuery } from '../features/console/platform-queries';
import { useSaveFeatured } from '../features/console/use-featured';

/**
 * An event put on the Featured shelf (decision 1032): the listed events still to come that aren't
 * on it, one tap adding it at the end.
 */
export default function ConsoleFeaturedAddRoute() {
  const router = useRouter();
  const discovery = useQuery(discoveryQuery);
  const save = useSaveFeatured();
  const featured = discovery.data?.featured.map(({ id }) => id) ?? [];
  const offered = (discovery.data?.listed ?? []).filter(({ id }) => !featured.includes(id));

  return (
    <>
      <Stack.Screen options={{ title: 'Feature an event' }} />
      <SettingsPage>
        {offered.length === 0 ? (
          <EmptyState
            description="Only listed events still to come can be featured."
            icon="star"
            title="Nothing else to feature"
          />
        ) : (
          <ListCard look="inset">
            {offered.map((event) => (
              <ListRow
                key={event.id}
                onPress={() => {
                  void save([...featured, event.id], `${event.name} is featured`).then((ok) => {
                    if (ok) {
                      router.back();
                    }
                  });
                }}
                pressOpens="action"
                subtitle={`${event.organiserName} · ${formatDate(event.startsAt)}`}
                title={event.name}
              />
            ))}
          </ListCard>
        )}
      </SettingsPage>
    </>
  );
}
