import { required, signedIn, unlessForbidden, unlessMissing, type ApiClient } from '../client.js';
import {
  eventLifecycleControllerReadiness,
  eventsControllerFind,
  eventsControllerList,
  guestsControllerList,
  optionGroupsControllerList,
  poolsControllerList,
  promoCodesControllerBatches,
  promoCodesControllerList,
  ticketCategoriesControllerList,
  ticketTypesControllerList,
} from '../generated/sdk.gen.js';
import type {
  CategoryListDtoOutput,
  EventDtoOutput,
  EventListDtoOutput,
  EventReadinessDtoOutput,
  EventsControllerListData,
  GuestListDtoOutput,
  GuestsControllerListData,
  OptionGroupListDtoOutput,
  PoolListDtoOutput,
  PromoBatchListDtoOutput,
  PromoCodeListDtoOutput,
  PromoCodesControllerListData,
  TicketTypeListDtoOutput,
} from '../generated/types.gen.js';

export async function listPromoBatches(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId: string,
): Promise<PromoBatchListDtoOutput | null> {
  return unlessForbidden(
    'promo batches',
    await promoCodesControllerBatches({ ...signedIn(client, cookie), path: { orgId, eventId } }),
  );
}

export async function listPromoCodes(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId: string,
  query: PromoCodesControllerListData['query'],
): Promise<PromoCodeListDtoOutput | null> {
  return unlessForbidden(
    'promo codes',
    await promoCodesControllerList({
      ...signedIn(client, cookie),
      path: { orgId, eventId },
      query,
    }),
  );
}

export async function listGuests(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId: string,
  query: GuestsControllerListData['query'],
): Promise<GuestListDtoOutput | null> {
  return unlessForbidden(
    'guests',
    await guestsControllerList({
      ...signedIn(client, cookie),
      path: { orgId, eventId },
      query,
    }),
  );
}

export async function listEvents(
  client: ApiClient,
  cookie: string,
  orgId: string,
  query: EventsControllerListData['query'],
): Promise<EventListDtoOutput> {
  return required(
    'events',
    await eventsControllerList({ ...signedIn(client, cookie), path: { orgId }, query }),
  );
}

/** Returns null when the event doesn't exist in this organization. */
export async function getEvent(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId: string,
): Promise<EventDtoOutput | null> {
  return unlessMissing(
    'the event',
    await eventsControllerFind({ ...signedIn(client, cookie), path: { orgId, eventId } }),
  );
}

export async function listOptionGroups(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId: string,
): Promise<OptionGroupListDtoOutput['items']> {
  const reply = await optionGroupsControllerList({
    ...signedIn(client, cookie),
    path: { orgId, eventId },
  });

  return required('options', reply).items;
}

export async function listPools(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId: string,
): Promise<PoolListDtoOutput['items']> {
  const reply = await poolsControllerList({
    ...signedIn(client, cookie),
    path: { orgId, eventId },
  });

  return required('capacity pools', reply).items;
}

export async function listCategories(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId: string,
): Promise<CategoryListDtoOutput['items']> {
  const reply = await ticketCategoriesControllerList({
    ...signedIn(client, cookie),
    path: { orgId, eventId },
  });

  return required('categories', reply).items;
}

export async function getEventReadiness(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId: string,
): Promise<EventReadinessDtoOutput> {
  return required(
    'readiness',
    await eventLifecycleControllerReadiness({
      ...signedIn(client, cookie),
      path: { orgId, eventId },
    }),
  );
}

export async function listTicketTypes(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId: string,
): Promise<TicketTypeListDtoOutput['items']> {
  const reply = await ticketTypesControllerList({
    ...signedIn(client, cookie),
    path: { orgId, eventId },
  });

  return required('tickets', reply).items;
}
