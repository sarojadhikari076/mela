import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';

import { useOrderActions } from '../../features/tickets/order-actions';
import { OrderScreen } from '../../features/tickets/order-screen';
import { OrderRefused, orderTicketsQuery } from '../../features/tickets/tickets-query';

/** An order's tickets, opened by the token the account or a link handed over. */
export default function OrderRoute() {
  const { code, token = '' } = useLocalSearchParams<{ code: string; token?: string }>();
  const order = useQuery(orderTicketsQuery(code, token));
  const actions = useOrderActions(code, token);
  const refused = order.error instanceof OrderRefused || token === '';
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
