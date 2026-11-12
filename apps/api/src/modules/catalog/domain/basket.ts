import {
  DEFAULT_CURRENCY,
  type CheckoutLineInput,
  type OrderAnswerInput,
  type TicketTypeView,
} from '@mela/contracts';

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

export type BasketChoice = {
  id: string;
  name: string;
  priceChangeMinor: number;
  poolId: string | null;
};

export type BasketGroup = {
  id: string;
  name: string;
  description: string;
  type: 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'TEXT';
  scope: 'PER_ITEM' | 'PER_ORDER';
  isRequired: boolean;
  isSensitive: boolean;
  ticketTypeIds: string[];
  choices: BasketChoice[];
};

/** A question and its answer, in the words the buyer saw, because options can change later. */
export type BasketAnswer = {
  optionGroupId: string;
  question: string;
  answer: string;
  isSensitive: boolean;
};

/** Keeps what was picked as well, so the details step can show it again. */
export type OrderAnswer = BasketAnswer & { choiceIds: string[]; text: string };

export type BasketLine = {
  ticketTypeId: string;
  name: string;
  itemType: string;
  quantity: number;
  unitPriceMinor: number;
  choiceIds: string[];
  /** For tickets and emails, so never anything sensitive. */
  choiceNames: string[];
  /** One of this line's items draws one place from each. */
  poolIds: string[];
  answers: BasketAnswer[];
};

export type Basket = {
  lines: BasketLine[];
  holdItems: { poolId: string; quantity: number }[];
  minimumAge: number | null;
  currency: string;
  /** Asked once for the whole order on the details step. */
  questions: BasketGroup[];
};

const isPerItem = ({ scope }: Pick<BasketGroup, 'scope'>) => scope === 'PER_ITEM';

function resolveLine(
  ticket: BasketTicket,
  groups: readonly BasketGroup[],
  { choiceIds, textAnswers }: CheckoutLineInput,
) {
  const asked = groups.filter(
    (group) => ticket.optionGroupIds.includes(group.id) && isPerItem(group),
  );
  const chosen = [...new Set(choiceIds)];
  const picks = asked.map((group) => ({
    group,
    choices: group.choices.filter(({ id }) => chosen.includes(id)),
    text: textAnswers.find(({ optionGroupId }) => optionGroupId === group.id)?.text ?? '',
  }));

  if (picks.reduce((total, { choices }) => total + choices.length, 0) !== chosen.length) {
    throw new BasketInvalidError(`${ticket.name} doesn't offer one of those choices.`);
  }

  if (textAnswers.some(({ optionGroupId }) => !isTextQuestion(asked, optionGroupId))) {
    throw new BasketInvalidError(`${ticket.name} doesn't ask that.`);
  }

  for (const { group, choices, text } of picks) {
    if (group.type === 'TEXT') {
      if (group.isRequired && text === '') {
        throw new BasketInvalidError(`Answer ${group.name} for ${ticket.name}.`);
      }
    } else if (group.isRequired && choices.length === 0) {
      throw new BasketInvalidError(`Choose ${group.name} for ${ticket.name}.`);
    } else if (group.type === 'SINGLE_CHOICE' && choices.length > 1) {
      throw new BasketInvalidError(`Choose one ${group.name} for ${ticket.name}.`);
    }
  }

  return {
    choices: picks.flatMap(({ choices }) => choices),
    choiceNames: picks.flatMap(({ group, choices }) =>
      group.isSensitive ? [] : choices.map(({ name }) => name),
    ),
    answers: picks.flatMap(({ group, choices, text }): BasketAnswer[] => {
      const answer = group.type === 'TEXT' ? text : choices.map(({ name }) => name).join(', ');

      return answer === ''
        ? []
        : [
            {
              optionGroupId: group.id,
              question: group.name,
              answer,
              isSensitive: group.isSensitive,
            },
          ];
    }),
  };
}

function isTextQuestion(asked: readonly BasketGroup[], id: string): boolean {
  return asked.some((group) => group.id === id && group.type === 'TEXT');
}

function assertLimits(tickets: ReadonlyMap<string, BasketTicket>, lines: CheckoutLineInput[]) {
  const totals = new Map<string, number>();

  for (const { ticketTypeId, quantity } of lines) {
    totals.set(ticketTypeId, (totals.get(ticketTypeId) ?? 0) + quantity);
  }

  const standalone = [...totals].reduce(
    (count, [id, total]) => (tickets.get(id)?.saleMode === 'STANDALONE' ? count + total : count),
    0,
  );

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
      // Organisers leave this empty to offer an add-on with every entry ticket.
      const parents =
        ticket.parentIds.length === 0
          ? standalone
          : ticket.parentIds.reduce((count, parentId) => count + (totals.get(parentId) ?? 0), 0);

      if (parents === 0) {
        throw new BasketInvalidError(`${ticket.name} can only be bought with another ticket.`);
      }

      if (ticket.maxPerParent !== null && total > parents * ticket.maxPerParent) {
        throw new BasketInvalidError(`That's too many of ${ticket.name} for your tickets.`);
      }
    }
  }
}

/**
 * Everything a basket must satisfy. Unlisted tickets pass, because their link is the point.
 *
 * `eventMinimumAge` is a floor for every ticket (decision 553): an event page that says "18+"
 * means everyone in the order, so the basket asks for the older of that and the oldest ticket's.
 */
export function resolveBasket(
  input: CheckoutLineInput[],
  tickets: readonly BasketTicket[],
  groups: readonly BasketGroup[],
  eventMinimumAge: number | null = null,
): Basket {
  const byId = new Map(tickets.map((ticket) => [ticket.id, ticket]));

  assertLimits(byId, input);

  const lines: BasketLine[] = [];
  const holdItems: Basket['holdItems'] = [];

  for (const inputLine of input) {
    const { ticketTypeId, quantity } = inputLine;
    const ticket = byId.get(ticketTypeId);

    if (ticket?.salesState !== 'ON_SALE' || ticket.visibility === 'STAFF_ONLY') {
      throw new TicketsUnavailableError();
    }

    const { choices, choiceNames, answers } = resolveLine(ticket, groups, inputLine);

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
      choiceNames,
      poolIds: [...ticket.allPoolIds, ...choices.flatMap(({ poolId }) => poolId ?? [])],
      answers,
    });
    holdItems.push(
      ...ticket.allPoolIds.map((poolId) => ({ poolId, quantity })),
      ...choices.flatMap(({ poolId }) => (poolId ? [{ poolId, quantity }] : [])),
    );
  }

  const ages = [
    ...(eventMinimumAge === null ? [] : [eventMinimumAge]),
    ...input.flatMap(({ ticketTypeId }) => byId.get(ticketTypeId)?.minimumAge ?? []),
  ];

  return {
    lines,
    holdItems,
    minimumAge: ages.length === 0 ? null : Math.max(...ages),
    currency: tickets[0]?.currency ?? DEFAULT_CURRENCY,
    questions: orderQuestions(
      groups,
      input.map(({ ticketTypeId }) => ticketTypeId),
    ),
  };
}

/** Asked once on the details step, when any ticket in the basket asks it. */
export function orderQuestions(
  groups: readonly BasketGroup[],
  ticketTypeIds: readonly string[],
): BasketGroup[] {
  return groups.filter(
    ({ scope, ticketTypeIds: asking }) =>
      scope === 'PER_ORDER' && asking.some((id) => ticketTypeIds.includes(id)),
  );
}

/** Checks one buyer's answers against what they were really asked. */
export function resolveOrderAnswers(
  questions: readonly BasketGroup[],
  input: readonly OrderAnswerInput[],
): OrderAnswer[] {
  if (input.some(({ optionGroupId }) => !questions.some(({ id }) => id === optionGroupId))) {
    throw new BasketInvalidError("That question wasn't asked.");
  }

  return questions.flatMap((group): OrderAnswer[] => {
    const given = input.find(({ optionGroupId }) => optionGroupId === group.id);
    const text = group.type === 'TEXT' ? (given?.text ?? '') : '';
    const choiceIds = [...new Set(given?.choiceIds ?? [])];
    const choices = group.choices.filter(({ id }) => choiceIds.includes(id));

    if (choices.length !== choiceIds.length) {
      throw new BasketInvalidError(`That answer to ${group.name} wasn't offered.`);
    }

    if (group.type === 'SINGLE_CHOICE' && choices.length > 1) {
      throw new BasketInvalidError(`Choose one answer to ${group.name}.`);
    }

    const answer = group.type === 'TEXT' ? text : choices.map(({ name }) => name).join(', ');

    if (answer === '') {
      if (group.isRequired) {
        throw new BasketInvalidError(`Answer ${group.name}`);
      }

      return [];
    }

    return [
      {
        optionGroupId: group.id,
        question: group.name,
        answer,
        isSensitive: group.isSensitive,
        choiceIds,
        text,
      },
    ];
  });
}
