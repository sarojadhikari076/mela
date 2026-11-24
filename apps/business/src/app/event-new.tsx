import { attempt, eventsControllerCreate } from '@mela/api-client';
import { eventSchema } from '@mela/contracts';
import { useToast } from '@mela/native/toast';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { NewEventForm } from '../features/event-setup/new-event-form';
import { useActiveOrganisation } from '../shared/organisations';
import { useProblem } from '../shared/problem';
import { api } from '../shared/session';
import { SheetPage, SheetWaiting } from '../shared/sheet-page';

/**
 * Events › New event (decision 1023): made as a draft on the API, then the app opens it and its
 * tickets, as the web goes on to the first ticket.
 */
export default function EventNewRoute() {
  const t = useTranslations('eventSetup');
  const router = useRouter();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const sayProblem = useProblem();
  const { organisation } = useActiveOrganisation();

  if (organisation === null) {
    return <SheetWaiting />;
  }

  return (
    <SheetPage title={t('newEvent')}>
      <NewEventForm
        canList={organisation.features.discovery}
        onCreate={async (body) => {
          const result = await attempt(() =>
            eventsControllerCreate({ client: api, path: { orgId: organisation.id }, body }),
          );

          if (!result.ok) {
            return sayProblem(result);
          }

          const event = eventSchema.parse(result.data);

          await queryClient.invalidateQueries({ queryKey: ['events', organisation.id] });
          toast.show({ variant: 'success', label: t('created') });
          router.back();
          router.push({ pathname: '/event/[id]', params: { id: event.id } });
          router.push({ pathname: '/event-tickets', params: { eventId: event.id } });

          return null;
        }}
        timeZone={organisation.timeZone}
      />
    </SheetPage>
  );
}
