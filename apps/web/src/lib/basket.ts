import type { CheckoutLineInput, PublicAddOn, PublicTicket } from '@ticketpulse/contracts';

/** One answer: the choices picked, or the words typed. */
export type Answer = { choiceIds: string[]; text: string };

/** Option id to its answer, for one item in the basket. */
export type ItemAnswers = Record<string, Answer>;

/** Ticket id to one entry per item, so two T-shirts can be two sizes. */
export type Basket = Record<string, ItemAnswers[]>;

export const EMPTY_ANSWER: Answer = { choiceIds: [], text: '' };

export const quantityOf = (basket: Basket, id: string) => basket[id]?.length ?? 0;

const isAnswered = ({ choiceIds, text }: Answer) => choiceIds.length > 0 || text !== '';

/** How many of an add-on the tickets in the basket allow. None until a ticket that offers it. */
export function addOnLimit(addOn: PublicAddOn, basket: Basket, tickets: PublicTicket[]): number {
  const parents = addOn.parentIds.length === 0 ? tickets.map(({ id }) => id) : addOn.parentIds;
  const count = parents.reduce((total, id) => total + quantityOf(basket, id), 0);

  if (count === 0) {
    return 0;
  }

  return addOn.maxPerParent === null
    ? addOn.maxPerOrder
    : Math.min(addOn.maxPerOrder, count * addOn.maxPerParent);
}

/** Removing a ticket takes away what it allowed, so the basket can't ask for what's refused. */
function fitAddOns(basket: Basket, addOns: PublicAddOn[], tickets: PublicTicket[]): Basket {
  const fitted = { ...basket };

  for (const addOn of addOns) {
    const items = fitted[addOn.id];

    if (items) {
      fitted[addOn.id] = items.slice(0, addOnLimit(addOn, basket, tickets));
    }
  }

  return fitted;
}

type ChangeQuantityArgs = { addOns: PublicAddOn[]; tickets: PublicTicket[] };

/** Stepping up from nothing goes straight to the minimum, and down from it back to nothing. */
export function changeQuantity(
  basket: Basket,
  ticket: PublicTicket,
  direction: 1 | -1,
  limit: number,
  { addOns, tickets }: ChangeQuantityArgs,
): Basket {
  const items = basket[ticket.id] ?? [];
  const target =
    direction === 1
      ? Math.max(items.length + 1, ticket.minPerOrder)
      : items.length <= ticket.minPerOrder
        ? 0
        : items.length - 1;
  const quantity = Math.min(target, limit);
  const next = Array.from({ length: quantity }, (_, index) => items[index] ?? {});

  return fitAddOns({ ...basket, [ticket.id]: next }, addOns, tickets);
}

/** What the server would refuse, said before anything is sent. */
export function findMissingAnswer(basket: Basket, tickets: PublicTicket[]): string | null {
  for (const ticket of tickets) {
    for (const item of basket[ticket.id] ?? []) {
      const missing = ticket.options.find(
        (option) => option.isRequired && !isAnswered(item[option.id] ?? EMPTY_ANSWER),
      );

      if (missing) {
        return `${missing.type === 'TEXT' ? 'Answer' : 'Choose'} ${missing.name} for ${ticket.name}.`;
      }
    }
  }

  return null;
}

/** Items with the same answers share a line, because a line's answers apply to all of it. */
export function toLines(basket: Basket, tickets: PublicTicket[]): CheckoutLineInput[] {
  return tickets.flatMap((ticket) => {
    const lines = new Map<string, CheckoutLineInput>();

    for (const item of basket[ticket.id] ?? []) {
      const answers = ticket.options.map((option) => ({
        id: option.id,
        ...(item[option.id] ?? EMPTY_ANSWER),
      }));
      const choiceIds = answers.flatMap((answer) => answer.choiceIds).toSorted();
      const textAnswers = answers.flatMap(({ id, text }) =>
        text === '' ? [] : [{ optionGroupId: id, text }],
      );
      const key = JSON.stringify([choiceIds, textAnswers]);
      const line = lines.get(key);

      if (line) {
        line.quantity += 1;
      } else {
        lines.set(key, { ticketTypeId: ticket.id, quantity: 1, choiceIds, textAnswers });
      }
    }

    return [...lines.values()];
  });
}
