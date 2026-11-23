import { ticketCategoriesControllerAddStarter } from '@mela/api-client';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { categoriesQuery, ticketTypesQuery } from '../features/event-setup/setup-queries';
import { TicketsScreen } from '../features/event-setup/tickets-screen';
import { useSetupCall } from '../features/event-setup/use-setup-call';
import { useTicketMenus } from '../features/event-setup/use-ticket-menus';
import { eventQuery } from '../features/events/events-query';
import { useActiveOrganisation } from '../shared/organisations';
import { api } from '../shared/session';

/** An event › Tickets (decision 1023): its categories and tickets, and what their menus do. */
export default function EventTicketsRoute() {
  const t = useTranslations('tickets');
  const router = useRouter();
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const { organisation } = useActiveOrganisation();
  const orgId = organisation?.id ?? '';
  const enabled = organisation !== null;
  const event = useQuery({ ...eventQuery(orgId, eventId), enabled });
  const categories = useQuery({ ...categoriesQuery(orgId, eventId), enabled });
  const tickets = useQuery({ ...ticketTypesQuery(orgId, eventId), enabled });
  const setup = useSetupCall(orgId, eventId);
  const menus = useTicketMenus({
    organizationId: orgId,
    eventId,
    categories: categories.data ?? [],
    tickets: tickets.data ?? [],
  });

  return (
    <>
      <Stack.Screen options={{ title: t('heading') }} />
      <TicketsScreen
        categories={categories.data}
        failed={categories.isError || tickets.isError}
        feeMode={event.data?.feeMode ?? 'PASS_ON'}
        onAddCategory={() => {
          router.push({ pathname: '/event-category', params: { eventId } });
        }}
        onAddTicket={(categoryId) => {
          router.push({ pathname: '/event-ticket', params: { eventId, categoryId } });
        }}
        onCategory={menus.openCategory}
        onRetry={() => {
          void categories.refetch();
          void tickets.refetch();
        }}
        onStarter={(starter) => {
          void setup.call(
            () =>
              ticketCategoriesControllerAddStarter({
                client: api,
                path: { orgId, eventId },
                body: { starter },
              }),
            { done: t('toasts.categoriesAdded'), isLoud: true },
          );
        }}
        onTicket={menus.openTicket}
        tickets={tickets.data}
      />
    </>
  );
}
