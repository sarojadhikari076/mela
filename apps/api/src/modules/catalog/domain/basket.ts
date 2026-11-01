import type { CheckoutLineInput, TicketTypeView } from '@ticketpulse/contracts';

import { BasketInvalidError, TicketsUnavailableError } from './basket-errors.js';

export type BasketTicket = Pick<
  TicketTypeView,
  | 'id'
  | 'name'
  | 'itemType'
  | 'saleMode'
  | 'salesState'
  | 'visibility'
  | 'minPerOrder'
  | 'maxPerOrder'
  | 'maxPerParent'
  | 'minimumAge'
  | 'parentIds'
  | 'optionGroupIds'
> & { priceMinor: number; currency: string; allPoolIds: string[] };

export type BasketGroup = {
  id: string;
  name: string;
  type: 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'TEXT';
  scope: 'PER_ITEM' | 'PER_ORDER';
  isRequired: boolean;
  isSensitive: boolean;
  choices: { id: string; name: string; priceChangeMinor: number; poolId: string | null }[];
};

export type BasketLine = {
  ticketTypeId: string;
  name: string;
  itemType: string;
  quantity: number;
  unitPriceMinor: number;
  choiceIds: string[];
  choiceNames: string[];
};

export type Basket = {
  lines: BasketLine[];
  holdItems: { poolId: string; quantity: number }[];
  minimumAge: number | null;
  currency: string;
};

/**
 * Text questions, whole-order questions and health data wait for doc 03's attendee details, which
 * also bring the access limits doc 09 asks for. Until then, none of them are asked.
 */
export function isAskedAtCheckout({ type, scope, isSensitive }: BasketGroup): boolean {
  return type !== 'TEXT' && scope === 'PER_ITEM' && !isSensitive;
}

function resolveChoices(ticket: BasketTicket, groups: readonly BasketGroup[], choiceIds: string[]) {
  const asked = groups.filter(
    (group) => ticket.optionGroupIds.includes(group.id) && isAskedAtCheckout(group),
  );
  const chosen = [...new Set(choiceIds)];
  const picks = asked.map((group) => ({
    group,
    choices: group.choices.filter(({ id }) => chosen.includes(id)),
  }));

  if (picks.reduce((total, { choices }) => total + choices.length, 0) !== chosen.length) {
    throw new BasketInvalidError(`${ticket.name} doesn't offer one of those choices.`);
  }

  for (const { group, choices } of picks) {
    if (group.isRequired && choices.length === 0) {
      throw new BasketInvalidError(`Choose ${group.name} for ${ticket.name}.`);
    }

    if (group.type === 'SINGLE_CHOICE' && choices.length > 1) {
      throw new BasketInvalidError(`Choose one ${group.name} for ${ticket.name}.`);
    }
  }

  return picks.flatMap(({ choices }) => choices);
}

function assertLimits(tickets: ReadonlyMap<string, BasketTicket>, lines: CheckoutLineInput[]) {
  const totals = new Map<string, number>();

  for (const { ticketTypeId, quantity } of lines) {
    totals.set(ticketTypeId, (totals.get(ticketTypeId) ?? 0) + quantity);
  }

  for (const [id, total] of totals) {
    const ticket = tickets.get(id);

    if (!ticket) {
      throw new TicketsUnavailableError();
    }

    if (total < ticket.minPerOrder || total > ticket.maxPerOrder) {
      throw new BasketInvalidError(
        `Choose between ${String(ticket.minPerOrder)} and ${String(ticket.maxPerOrder)} of ${ticket.name}.`,
      );
    }

    if (ticket.saleMode === 'ADD_ON') {
      const parents = ticket.parentIds.reduce(
        (count, parentId) => count + (totals.get(parentId) ?? 0),
        0,
      );

      if (parents === 0) {
        throw new BasketInvalidError(`${ticket.name} can only be bought with another ticket.`);
      }

      if (ticket.maxPerParent !== null && total > parents * ticket.maxPerParent) {
        throw new BasketInvalidError(`That's too many of ${ticket.name} for your tickets.`);
      }
    }
  }
}

/** Everything a basket must satisfy. Unlisted tickets pass, because their link is the point. */
export function resolveBasket(
  input: CheckoutLineInput[],
  tickets: readonly BasketTicket[],
  groups: readonly BasketGroup[],
): Basket {
  const byId = new Map(tickets.map((ticket) => [ticket.id, ticket]));

  assertLimits(byId, input);

  const lines: BasketLine[] = [];
  const holdItems: Basket['holdItems'] = [];

  for (const { ticketTypeId, quantity, choiceIds } of input) {
    const ticket = byId.get(ticketTypeId);

    if (ticket?.salesState !== 'ON_SALE' || ticket.visibility === 'STAFF_ONLY') {
      throw new TicketsUnavailableError();
    }

    const choices = resolveChoices(ticket, groups, choiceIds);

    lines.push({
      ticketTypeId,
      name: ticket.name,
      itemType: ticket.itemType,
      quantity,
      unitPriceMinor: choices.reduce(
        (total, { priceChangeMinor }) => total + priceChangeMinor,
        ticket.priceMinor,
      ),
      choiceIds: choices.map(({ id }) => id),
      choiceNames: choices.map(({ name }) => name),
    });
    holdItems.push(
      ...ticket.allPoolIds.map((poolId) => ({ poolId, quantity })),
      ...choices.flatMap(({ poolId }) => (poolId ? [{ poolId, quantity }] : [])),
    );
  }

  const ages = input.flatMap(({ ticketTypeId }) => byId.get(ticketTypeId)?.minimumAge ?? []);

  return {
    lines,
    holdItems,
    minimumAge: ages.length === 0 ? null : Math.max(...ages),
    currency: tickets[0]?.currency ?? 'GBP',
  };
}
