import { orderTicketsSchema, type OrderTickets } from '@mela/contracts';
import { sealedVault } from '@mela/ui/sealed-vault';

const DAY_MS = 86_400_000;

/**
 * Orders opened in this browser, sealed under a key made here (decision 1063), so a ticket opens
 * at a gate with no signal, as Mela's do. Its own database, apart from the family's. Unreadable to
 * anyone copying the browser's files, and gone a day after its event ends.
 */
const ticketVault = sealedVault('mela-tickets');

const nameOf = (code: string) => `order:${code}`;

const hasEnded = ({ endsAt }: OrderTickets, now: number) => Date.parse(endsAt) + DAY_MS < now;

/** Keeps an order just read from the API, unless its event is over. */
export async function keepTicketsHere(order: OrderTickets, now = Date.now()): Promise<void> {
  await (hasEnded(order, now)
    ? ticketVault.forget(nameOf(order.code))
    : ticketVault.seal(nameOf(order.code), order));
}

/** The order as last kept here, for when the API can't be reached; null when there's none. */
export async function keptTickets(code: string, now = Date.now()): Promise<OrderTickets | null> {
  const kept = orderTicketsSchema.safeParse(await ticketVault.unseal<unknown>(nameOf(code)));

  if (!kept.success) {
    return null;
  }

  if (hasEnded(kept.data, now)) {
    await ticketVault.forget(nameOf(code));

    return null;
  }

  return kept.data;
}
