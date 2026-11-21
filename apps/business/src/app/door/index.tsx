import { formatDateTimeIn } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { useQuery } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { Card } from 'heroui-native';
import { useLocale, useTranslations } from 'use-intl';

import { doorEventsQuery } from '../../features/door/door-events-query';
import { EventListScreen, useEventList } from '../../shared/event-list-screen';
import { useActiveOrganisation } from '../../shared/organisations';

/** The door's list: today's events and functions this account may scan (decision 1005). */
export default function DoorRoute() {
  const t = useTranslations('door');
  const language = useLocale();
  const router = useRouter();
  const { organisation } = useActiveOrganisation();
  const events = useQuery({ ...doorEventsQuery(organisation?.id ?? ''), enabled: !!organisation });
  const list = useEventList(events, 'door');

  return (
    <>
      <Stack.Screen options={{ title: t('title') }} />
      <EventListScreen
        {...list}
        describe={(event) => (
          <>
            <Card.Description>
              {[event.venueName, event.city].filter((part) => part !== '').join(' · ')}
            </Card.Description>
            <Text className="text-sm text-muted">
              {formatDateTimeIn(event.startsAt, { timeZone: event.timezone, language })}
            </Text>
          </>
        )}
        onOpen={(event) => {
          router.push({ pathname: '/door/[id]', params: { id: event.id } });
        }}
      />
    </>
  );
}
