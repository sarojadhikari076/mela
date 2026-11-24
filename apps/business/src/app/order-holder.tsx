import {
  attempt,
  organizationOrderTicketsControllerSendToAttendee,
  organizationOrderTicketsControllerUpdateAttendee,
} from '@mela/api-client';
import { useToast } from '@mela/native/toast';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { HolderForm } from '../features/orders/order-forms';
import { orderQuery, ordersKey } from '../features/orders/orders-query';
import { useActiveOrganisation } from '../shared/organisations';
import { useProblem } from '../shared/problem';
import { api } from '../shared/session';
import { FormSheet } from '../shared/sheet-page';

/** The order changed since it was read: the API answers 412 (doc 08's If-Match). */
const CHANGED_ELSEWHERE = 412;

/** Who one ticket on an order is for, changed in a page sheet over it, and sent to them if asked. */
export default function OrderHolderRoute() {
  const t = useTranslations('orders');
  const router = useRouter();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const sayProblem = useProblem();
  const { orderId, ticketId } = useLocalSearchParams<{ orderId: string; ticketId: string }>();
  const { organisation } = useActiveOrganisation();
  const organizationId = organisation?.id ?? '';
  const order = useQuery({
    ...orderQuery(organizationId, orderId),
    enabled: organisation !== null,
  });
  const ticket = order.data?.tickets.find(({ id }) => id === ticketId);
  const path = { orgId: organizationId, orderId, ticketId };

  return (
    <FormSheet title={ticket ? t('holderTitle', { code: ticket.manualCode }) : ''}>
      {order.data && ticket && (
        <HolderForm
          onSave={async (body, send) => {
            const saved = await attempt(() =>
              organizationOrderTicketsControllerUpdateAttendee({
                client: api,
                path,
                headers: { 'If-Match': String(order.data.version) },
                body,
              }),
            );

            if (!saved.ok) {
              return saved.status === CHANGED_ELSEWHERE ? t('form.conflict') : sayProblem(saved);
            }

            const sent = send
              ? await attempt(() =>
                  organizationOrderTicketsControllerSendToAttendee({ client: api, path }),
                )
              : null;

            await queryClient.invalidateQueries({ queryKey: ordersKey(organizationId) });

            if (sent !== null && !sent.ok) {
              return sayProblem(sent);
            }

            toast.show({
              variant: 'success',
              label: send ? t('form.ticketSent', { email: body.email }) : t('form.holderSaved'),
            });
            router.back();

            return null;
          }}
          ticket={ticket}
        />
      )}
    </FormSheet>
  );
}
