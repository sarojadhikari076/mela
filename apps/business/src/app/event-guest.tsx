import {
  guestsControllerCreate,
  guestsControllerRevoke,
  guestsControllerUpdate,
} from '@mela/api-client';
import { fullName, type GuestList } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { useQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { findGuest } from '../features/guests/find-guest';
import { GuestForm } from '../features/guests/guest-form';
import { guestsKey } from '../features/guests/guests-query';
import { entryTickets, eventTicketsQuery } from '../shared/event-running';
import { useActiveOrganisation } from '../shared/organisations';
import { ask, useRunningChange } from '../shared/running-change';
import { api } from '../shared/session';
import { SheetPage } from '../shared/sheet-page';

/** Someone changed the guest first: the API answers 409 to an edit's version (doc 08). */
const CHANGED_ELSEWHERE = 409;

/** A guest added, changed or taken off the list, in a page sheet over the guest list. */
export default function EventGuestRoute() {
  const t = useTranslations('guests');
  const router = useRouter();
  const queryClient = useQueryClient();
  const { eventId, guestId } = useLocalSearchParams<{ eventId: string; guestId?: string }>();
  const { organisation } = useActiveOrganisation();
  const organizationId = organisation?.id ?? '';
  const tickets = useQuery({
    ...eventTicketsQuery(organizationId, eventId),
    enabled: organisation !== null,
  });
  const change = useRunningChange(organizationId, eventId);
  const guest =
    guestId === undefined
      ? null
      : (findGuest(
          queryClient.getQueriesData<InfiniteData<GuestList>>({
            queryKey: guestsKey(organizationId, eventId),
          }),
          guestId,
        ) ?? null);
  const path = { orgId: organizationId, eventId };
  const isLost = guestId !== undefined && guest === null;

  return (
    <SheetPage
      title={
        guest ? t('form.editTitle', { name: fullName(guest) }) : isLost ? '' : t('form.addTitle')
      }
    >
      {isLost ? (
        <Text className="text-base text-foreground">{t('notFound')}</Text>
      ) : (
        tickets.data && (
          <GuestForm
            guest={guest}
            isBusy={change.isBusy}
            onAdd={(body) =>
              change.send(
                () => guestsControllerCreate({ client: api, path, body }),
                t('form.added', { name: `${body.firstName} ${body.lastName}`.trim() }),
              )
            }
            onOpenOrder={() => {
              if (guest) {
                router.dismiss();
                router.push({ pathname: '/order/[id]', params: { id: guest.id } });
              }
            }}
            onRevoke={() => {
              if (!guest) {
                return;
              }

              ask(
                {
                  title: t('revokeTitle', { name: fullName(guest) }),
                  body: t('revokeBody', { count: guest.quantity, ticket: guest.ticketName }),
                  confirm: t('form.revoke'),
                  cancel: t('keep'),
                },
                () => {
                  void change.act(
                    () =>
                      guestsControllerRevoke({ client: api, path: { ...path, guestId: guest.id } }),
                    t('revoked', { name: fullName(guest) }),
                  );
                },
              );
            }}
            onSave={(body) =>
              change.send(
                () =>
                  guestsControllerUpdate({
                    client: api,
                    path: { ...path, guestId: guest?.id ?? '' },
                    headers: { 'If-Match': String(guest?.version ?? 0) },
                    body,
                  }),
                t('form.saved', { name: `${body.firstName} ${body.lastName}`.trim() }),
                ({ status }) => (status === CHANGED_ELSEWHERE ? t('form.conflict') : undefined),
              )
            }
            tickets={entryTickets(tickets.data)}
          />
        )
      )}
    </SheetPage>
  );
}
