import {
  ticketCategoriesControllerAddStarter,
  ticketCategoriesControllerReorder,
  ticketTypesControllerMove,
} from '@mela/api-client';
import type { CategoryView, TicketTypeView } from '@mela/contracts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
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
  const queryClient = useQueryClient();
  const words = useTranslations('eventSetup');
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
        menuOf={menus.menuOf}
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
        onMoveTicket={(ticket, beforeTicketTypeId) => {
          // Where it was dropped at once, so it never springs back while the API answers; the
          // answer's own order replaces it, or the last one comes back with the problem.
          queryClient.setQueryData<TicketTypeView[]>(
            ticketTypesQuery(orgId, eventId).queryKey,
            (list) => list && placed(list, ticket, beforeTicketTypeId),
          );
          void setup.call(
            () =>
              ticketTypesControllerMove({
                client: api,
                path: { orgId, eventId, ticketTypeId: ticket.id },
                body: { categoryId: ticket.categoryId, beforeTicketTypeId },
              }),
            { done: words('moved'), isLoud: true },
          );
        }}
        onReorderCategories={(categoryIds) => {
          queryClient.setQueryData<CategoryView[]>(
            categoriesQuery(orgId, eventId).queryKey,
            (list) =>
              list &&
              categoryIds
                .map((id) => list.find((category) => category.id === id))
                .filter((category) => category !== undefined),
          );
          void setup.call(
            () =>
              ticketCategoriesControllerReorder({
                client: api,
                path: { orgId, eventId },
                body: { categoryIds },
              }),
            { done: words('moved'), isLoud: true },
          );
        }}
        onTicket={menus.openTicket}
        tickets={tickets.data}
      />
    </>
  );
}

/** The list with the ticket moved to before another in its category, or to its category's end. */
function placed(
  list: readonly TicketTypeView[],
  ticket: TicketTypeView,
  beforeTicketTypeId: string | null,
): TicketTypeView[] {
  const rest = list.filter(({ id }) => id !== ticket.id);
  const lastOfCategory = rest.reduce(
    (last, { categoryId }, index) => (categoryId === ticket.categoryId ? index : last),
    -1,
  );
  const before =
    beforeTicketTypeId === null
      ? lastOfCategory + 1
      : rest.findIndex(({ id }) => id === beforeTicketTypeId);
  const at = before < 0 ? rest.length : before;

  return [...rest.slice(0, at), ticket, ...rest.slice(at)];
}
