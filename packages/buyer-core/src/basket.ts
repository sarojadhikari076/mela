import type { CheckoutLineInput, PublicAddOn, PublicTicket } from '@mela/contracts';

/** One answer: the choices picked, or the words typed. */
export type Answer = { choiceIds: string[]; text: string };

/** Option id to its answer, for one item in the basket. */
export type ItemAnswers = Record<string, Answer>;

/** Ticket id to one entry per item, so two T-shirts can be two sizes. */
export type Basket = Record<string, ItemAnswers[]>;

export const EMPTY_ANSWER: Answer = { choiceIds: [], text: '' };

export const quantityOf = (basket: Basket, id: string) => basket[id]?.length ?? 0;

/** As the server reads it: typed words count once trimmed, so spaces alone answer nothing. */
const isAnswered = ({ choiceIds, text }: Answer) => choiceIds.length > 0 || text.trim() !== '';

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

/** A required option left unanswered: which ticket, and which of its questions. */
export type MissingAnswer = {
  ticket: PublicTicket;
  option: PublicTicket['options'][number];
  /** Which of that ticket's items, from 0, so a screen can point at the very one. */
  index: number;
};

/** The first answer the server would refuse for want of it, found before anything is sent. */
export function firstMissingAnswer(basket: Basket, tickets: PublicTicket[]): MissingAnswer | null {
  for (const ticket of tickets) {
    const items = basket[ticket.id] ?? [];

    for (const [index, item] of items.entries()) {
      const option = ticket.options.find(
        (candidate) => candidate.isRequired && !isAnswered(item[candidate.id] ?? EMPTY_ANSWER),
      );

      if (option) {
        return { ticket, option, index };
      }
    }
  }

  return null;
}

/** The storefront's English for `firstMissingAnswer`. */
export function findMissingAnswer(basket: Basket, tickets: PublicTicket[]): string | null {
  const missing = firstMissingAnswer(basket, tickets);

  if (missing === null) {
    return null;
  }

  const verb = missing.option.type === 'TEXT' ? 'Answer' : 'Choose';

  return `${verb} ${missing.option.name} for ${missing.ticket.name}.`;
}

type Priced = Pick<PublicTicket, 'id' | 'price' | 'state' | 'options'>;

/** What the basket holds, as the bar under the tickets says it before the hold prices it. */
export type BasketSummary = {
  count: number;
  /** The server's all-in unit prices times the quantities: what to expect, never what's charged. */
  subtotal: { amountMinor: number; currency: string };
  hasAddOn: boolean;
  /** A choice that costs more is in, which these unit prices leave out, so it reads "from". */
  hasPricedChoice: boolean;
  /** The cheapest paid ticket on sale, for "Free · from" beside a free one (decision 788). */
  fromPaidPrice: PublicTicket['price'] | null;
};

/**
 * The basket summed from the prices the API published (rule 2 in doc 00: the server prices every
 * ticket, and this only multiplies its all-in unit price). Every price on an event is in its one
 * currency (decision 430), so any ticket on sale names it.
 */
export function basketSummary(
  basket: Basket,
  tickets: readonly Priced[],
  addOns: readonly Priced[],
): BasketSummary {
  const onSale = [...tickets, ...addOns].filter(({ state }) => state === 'ON_SALE');
  const selected = onSale.filter(({ id }) => quantityOf(basket, id) > 0);
  const paid = tickets.filter(({ state, price }) => state === 'ON_SALE' && price.amountMinor > 0);

  return {
    count: selected.reduce((sum, { id }) => sum + quantityOf(basket, id), 0),
    subtotal: {
      amountMinor: selected.reduce(
        (sum, { id, price }) => sum + price.amountMinor * quantityOf(basket, id),
        0,
      ),
      currency: onSale[0]?.price.currency ?? '',
    },
    hasAddOn: selected.some(({ id }) => addOns.some((addOn) => addOn.id === id)),
    hasPricedChoice: selected.some(({ id, options }) =>
      (basket[id] ?? []).some((item) =>
        options.some((option) =>
          option.choices.some(
            (choice) =>
              choice.priceChange.amountMinor > 0 && item[option.id]?.choiceIds.includes(choice.id),
          ),
        ),
      ),
    ),
    fromPaidPrice:
      [...paid].sort((a, b) => a.price.amountMinor - b.price.amountMinor)[0]?.price ?? null,
  };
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
      const choiceIds = answers.flatMap((answer) => answer.choiceIds).sort();
      const textAnswers = answers.flatMap(({ id, text }) =>
        text.trim() === '' ? [] : [{ optionGroupId: id, text: text.trim() }],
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
