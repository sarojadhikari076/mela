import type { CheckoutDetails, CheckoutView } from '@mela/contracts';

const ADMISSION = 'ADMISSION';

export type TicketPlace = { label: string; attendee: CheckoutDetails['attendees'][number] };

/** How the page names one ticket of several of a kind, such as "Weekend Pass, ticket 2". */
type PlaceLabel = (name: string, number: number) => string;

/** One place per ticket on the order, each with what the buyer has said about it so far. */
export function ticketPlaces({ lines }: CheckoutView, labelOf: PlaceLabel): TicketPlace[] {
  return lines
    .filter(({ itemType }) => itemType === ADMISSION)
    .flatMap(({ id, name, quantity, attendees }) =>
      Array.from({ length: quantity }, (_, position) => {
        const saved = attendees.find((attendee) => attendee.position === position);

        return {
          label: quantity > 1 ? labelOf(name, position + 1) : name,
          attendee: {
            checkoutItemId: id,
            position,
            name: saved?.name ?? '',
            email: saved?.email ?? '',
            sendTicket: saved?.sendTicket ?? false,
          },
        };
      }),
    );
}
