import { attempt, guestsControllerRevoke } from '@mela/api-client';
import { fullName, type GuestView } from '@mela/contracts';
import { useToast } from '@mela/native/toast';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'use-intl';

import { runningKey } from '../../shared/event-running';
import { useProblem } from '../../shared/problem';
import { ask } from '../../shared/running-change';
import { api } from '../../shared/session';

/**
 * Taking a guest off the list from the list itself (decision 1082): the same question the guest's
 * own sheet asks, in the same words, then the same call; the event's running is read again and a
 * toast says so, with no sheet to close.
 */
export function useRevokeGuest(organizationId: string, eventId: string, canEdit: boolean) {
  const t = useTranslations('guests');
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const sayProblem = useProblem();

  // A role that can't change guests is given nothing to call.
  return canEdit
    ? (guest: GuestView) => {
        ask(
          {
            title: t('revokeTitle', { name: fullName(guest) }),
            body: t('revokeBody', { count: guest.quantity, ticket: guest.ticketName }),
            confirm: t('form.revoke'),
            cancel: t('keep'),
          },
          () => {
            void (async () => {
              const result = await attempt(() =>
                guestsControllerRevoke({
                  client: api,
                  path: { orgId: organizationId, eventId, guestId: guest.id },
                }),
              );

              if (!result.ok) {
                toast.show({ variant: 'danger', label: sayProblem(result) });
                return;
              }

              await queryClient.invalidateQueries({
                queryKey: runningKey(organizationId, eventId),
              });
              toast.show({ variant: 'success', label: t('revoked', { name: fullName(guest) }) });
            })();
          },
        );
      }
    : undefined;
}
