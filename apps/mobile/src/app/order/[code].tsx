import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { useOrderActions } from '../../features/tickets/order-actions';
import { OrderScreen } from '../../features/tickets/order-screen';
import { OrderRefused, orderTicketsQuery } from '../../features/tickets/tickets-query';
import { useOrderToken } from '../../shared/order-token';

/** An order's tickets, opened by the token the account, a link or a push handed over. */
export default function OrderRoute() {
  const router = useRouter();
  const { code, token: given } = useLocalSearchParams<{ code: string; token?: string }>();
  const found = useOrderToken(code, given);
  const token = found ?? '';
  const order = useQuery(orderTicketsQuery(code, token));
  const actions = useOrderActions(code, token);
  const refused = order.error instanceof OrderRefused || found === '';
  const withOrder = (act: (loaded: NonNullable<typeof order.data>) => void) => () => {
    if (order.data) {
      act(order.data);
    }
  };

  return (
    <>
      {/* The page's own large title names the event; the bar keeps only the way back. */}
      <Stack.Screen options={{ title: '' }} />
      <OrderScreen
        isSavingPdf={actions.isSavingPdf}
        onCalendar={withOrder(actions.addToCalendar)}
        onDirections={withOrder(actions.directions)}
        onInvoice={actions.invoice}
        onPdf={actions.tickets}
        onReport={() => {
          router.push({ pathname: '/report/[code]', params: { code, token } });
        }}
        onRetry={() => {
          void order.refetch();
        }}
        onShare={withOrder(actions.share)}
        order={order.data}
        problem={refused ? 'refused' : order.isError ? 'unreachable' : null}
      />
    </>
  );
}
