import { useQuery } from '@tanstack/react-query';

import { accountOrdersQuery } from './account-orders';
import { useKeptOrders } from './kept-orders';
import { useCurrentSession } from './session';

/**
 * The token that opens an order: the one its link or the Tickets list handed over, or, for an
 * order opened by its code alone, as a push opens it (decision 1050), the one the account's
 * orders or the orders kept on this phone carry. Null while the account's orders are still read;
 * empty when neither has it, which the order's page says it can't open.
 */
export function useOrderToken(code: string, given: string | undefined): string | null {
  const { isSignedIn } = useCurrentSession();
  const kept = useKeptOrders();
  const account = useQuery({ ...accountOrdersQuery, enabled: isSignedIn && !given });

  if (given) {
    return given;
  }

  const found = [...(account.data ?? []), ...kept].find((order) => order.code === code);

  if (found) {
    return found.token;
  }

  return isSignedIn && account.isPending ? null : '';
}
