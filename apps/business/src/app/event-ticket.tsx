import { ticketTypesControllerCreate, ticketTypesControllerUpdate } from '@mela/api-client';
import { toCurrencyCode } from '@mela/contracts';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useTranslations } from 'use-intl';

import {
  categoriesQuery,
  optionGroupsQuery,
  poolsQuery,
  ticketTypesQuery,
} from '../features/event-setup/setup-queries';
import { TicketForm } from '../features/event-setup/ticket-form';
import { useSetupCall } from '../features/event-setup/use-setup-call';
import { eventQuery } from '../features/events/events-query';
import { useActiveOrganisation } from '../shared/organisations';
import { api } from '../shared/session';
import { SheetPage, SheetWaiting } from '../shared/sheet-page';

type Params = { eventId: string; id?: string; categoryId?: string };

/** Everything a ticket's form reads: the event, its categories, tickets, pools and options. */
function useTicketSetup({ eventId, id, categoryId }: Params) {
  const { organisation } = useActiveOrganisation();
  const orgId = organisation?.id ?? '';
  const enabled = organisation !== null;
  const event = useQuery({ ...eventQuery(orgId, eventId), enabled });
  const categories = useQuery({ ...categoriesQuery(orgId, eventId), enabled });
  const tickets = useQuery({ ...ticketTypesQuery(orgId, eventId), enabled });
  const pools = useQuery({ ...poolsQuery(orgId, eventId), enabled });
  const groups = useQuery({ ...optionGroupsQuery(orgId, eventId), enabled });
  const ticket = tickets.data?.find((each) => each.id === id);
  const shownIn = ticket?.categoryId ?? categoryId;

  return {
    orgId,
    event: event.data,
    categories: categories.data,
    tickets: tickets.data,
    pools: pools.data ?? [],
    groups: groups.data ?? [],
    ticket,
    category: categories.data?.find((each) => each.id === shownIn),
  };
}

/** An event › Tickets › a ticket, or a new one in a category, as a page sheet (decision 1023). */
export default function EventTicketRoute() {
  const t = useTranslations('ticketDrawer');
  const params = useLocalSearchParams<Params>();
  const { orgId, event, categories, tickets, ticket, category, ...lists } = useTicketSetup(params);
  const setup = useSetupCall(orgId, params.eventId);
  const isMissing = params.id !== undefined && ticket === undefined;

  if (!event || !categories || !tickets || !category || isMissing) {
    return <SheetWaiting />;
  }

  const path = { orgId, eventId: event.id };

  return (
    <SheetPage title={ticket ? t('editTitle') : t('addTo', { category: category.name })}>
      <TicketForm
        categories={categories}
        categoryId={category.id}
        currency={toCurrencyCode(event.currency)}
        onSave={(body) =>
          setup.call(
            () =>
              ticket
                ? ticketTypesControllerUpdate({
                    client: api,
                    path: { ...path, ticketTypeId: ticket.id },
                    headers: { 'If-Match': String(ticket.version) },
                    body,
                  })
                : ticketTypesControllerCreate({ client: api, path, body }),
            { done: ticket ? t('saved') : t('added'), closes: true },
          )
        }
        optionGroups={lists.groups}
        pools={lists.pools}
        ticket={ticket}
        tickets={tickets}
        timeZone={event.timezone}
      />
    </SheetPage>
  );
}
