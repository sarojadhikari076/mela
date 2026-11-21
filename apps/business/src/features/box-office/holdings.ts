import type { AllocationView, TicketTypeView } from '@mela/contracts';

/** A ticket that can be set aside, and how many more of it are on sale. */
export type AllocationTicket = { id: string; name: string; available: number };

/** The tickets a seller can be given: on sale, and sold on their own rather than as an add-on. */
export function allocationTickets(tickets: readonly TicketTypeView[]): AllocationTicket[] {
  return tickets
    .filter(({ status, saleMode }) => status === 'ACTIVE' && saleMode === 'STANDALONE')
    .map(({ id, name, stock }) => ({ id, name, available: stock.available }));
}

/** A seller and everything they hold, in the order they were first given something. */
export type SellerHolding = {
  userId: string;
  name: string;
  email: string;
  items: AllocationView[];
};

/** One entry per seller, with each ticket they were given. */
export function bySeller(allocations: readonly AllocationView[]): SellerHolding[] {
  const sellers = new Map<string, SellerHolding>();

  for (const allocation of allocations) {
    const seller = sellers.get(allocation.userId) ?? {
      userId: allocation.userId,
      name: allocation.sellerName,
      email: allocation.sellerEmail,
      items: [],
    };

    seller.items.push(allocation);
    sellers.set(allocation.userId, seller);
  }

  return [...sellers.values()];
}

/** Only the tickets whose number changed, so a save says exactly what it changes (decision 459). */
export function changesOf(
  tickets: readonly AllocationTicket[],
  held: readonly AllocationView[],
  quantities: Readonly<Record<string, number>>,
) {
  return tickets.flatMap(({ id }) => {
    const quantity = quantities[id] ?? 0;
    const before = held.find(({ ticketTypeId }) => ticketTypeId === id)?.quantity ?? 0;

    return quantity === before ? [] : [{ ticketTypeId: id, quantity }];
  });
}
