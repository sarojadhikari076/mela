import { formatDateTimeIn } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { useQuery } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { Card } from 'heroui-native';
import { useLocale, useTranslations } from 'use-intl';

import { boxOfficeEventsQuery } from '../../features/box-office/box-office-query';
import { EventListScreen, useEventList } from '../../shared/event-list-screen';
import { useActiveOrganisation } from '../../shared/organisations';

/** The box office's list (M4): the events this account can sell at, and what is left of each. */
export default function BoxOfficeRoute() {
  const t = useTranslations('boxOffice');
  const language = useLocale();
  const router = useRouter();
  const { organisation } = useActiveOrganisation();
  const events = useQuery({
    ...boxOfficeEventsQuery(organisation?.id ?? ''),
    enabled: organisation !== null,
  });
  const list = useEventList(events, 'boxOffice');

  return (
    <>
      <Stack.Screen options={{ title: t('title') }} />
      <EventListScreen
        {...list}
        describe={(event) => (
          <>
            <Card.Description>
              {formatDateTimeIn(event.startsAt, { timeZone: event.timezone, language })}
            </Card.Description>
            <Text className="text-sm text-muted">
              {t('toSell', {
                count: event.tickets.reduce((sum, { available }) => sum + available, 0),
              })}
            </Text>
          </>
        )}
        onOpen={(event) => {
          router.push({ pathname: '/box-office/[id]', params: { id: event.id } });
        }}
      />
    </>
  );
}
