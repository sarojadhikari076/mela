import {
  DEFAULT_MAX_PER_ORDER,
  ticketTypeInputSchema,
  type CurrencyCode,
  type TicketTypeView,
} from '@mela/contracts';
import { parseAmount } from '@mela/pricing';
import type { z } from 'zod';

import { amountText, countOf } from '../../shared/amount-text';

export type TicketInput = z.output<typeof ticketTypeInputSchema>;

/** The ticket as the form holds it: amounts and counts as typed, times as instants or null. */
export type TicketValues = {
  categoryId: string;
  name: string;
  description: string;
  itemType: TicketInput['itemType'];
  kind: TicketInput['kind'];
  price: string;
  quantity: string;
  poolIds: string[];
  saleMode: TicketInput['saleMode'];
  visibility: TicketInput['visibility'];
  salesStartsAt: string | null;
  salesEndsAt: string | null;
  /** When the door lets it in, for a day pass; null for the whole event. */
  validFrom: string | null;
  validUntil: string | null;
  releaseAfterId: string;
  minPerOrder: string;
  maxPerOrder: string;
  maxPerParent: string;
  minimumAge: string;
  parentIds: string[];
  optionGroupIds: string[];
};

/** "No release" in the picker, which holds strings. */
export const NO_RELEASE = 'NONE';

/** A new ticket in a category: an entry ticket, paid, for sale to anyone, ten an order at most. */
export function newTicketValues(categoryId: string): TicketValues {
  return {
    categoryId,
    name: '',
    description: '',
    itemType: 'ADMISSION',
    kind: 'PAID',
    price: '',
    quantity: '',
    poolIds: [],
    saleMode: 'STANDALONE',
    visibility: 'PUBLIC',
    salesStartsAt: null,
    salesEndsAt: null,
    validFrom: null,
    validUntil: null,
    releaseAfterId: NO_RELEASE,
    minPerOrder: '1',
    maxPerOrder: String(DEFAULT_MAX_PER_ORDER),
    maxPerParent: '',
    minimumAge: '',
    parentIds: [],
    optionGroupIds: [],
  };
}

/** A ticket's own values, to change it. */
export function ticketValuesOf(ticket: TicketTypeView): TicketValues {
  return {
    categoryId: ticket.categoryId,
    name: ticket.name,
    description: ticket.description,
    itemType: ticket.itemType,
    kind: ticket.kind,
    price: ticket.kind === 'FREE' ? '' : amountText(ticket.price.amountMinor),
    quantity: ticket.ownCapacity === null ? '' : String(ticket.ownCapacity),
    poolIds: ticket.poolIds,
    saleMode: ticket.saleMode,
    visibility: ticket.visibility,
    salesStartsAt: ticket.salesStartsAt,
    salesEndsAt: ticket.salesEndsAt,
    validFrom: ticket.validFrom,
    validUntil: ticket.validUntil,
    releaseAfterId: ticket.releaseAfterId ?? NO_RELEASE,
    minPerOrder: String(ticket.minPerOrder),
    maxPerOrder: String(ticket.maxPerOrder),
    maxPerParent: ticket.maxPerParent === null ? '' : String(ticket.maxPerParent),
    minimumAge: ticket.minimumAge === null ? '' : String(ticket.minimumAge),
    parentIds: ticket.parentIds,
    optionGroupIds: ticket.optionGroupIds,
  };
}

/** The form's fields, by the API's input field each feeds, to say a refusal where it belongs. */
const FIELD_OF: Partial<Record<keyof TicketInput, keyof TicketValues>> = {
  priceMinor: 'price',
  ownCapacity: 'quantity',
  releaseAfterId: 'releaseAfterId',
};

export type TicketCheck =
  | { ok: true; input: TicketInput }
  | { ok: false; problems: { field: keyof TicketValues; message: string }[] };

type CheckArgs = { currency: CurrencyCode; ticket: TicketTypeView | undefined };

/** What the phone doesn't set, kept as the ticket has it: its image. */
const keptOf = (ticket: TicketTypeView | undefined) => ({ imageId: ticket?.imageId ?? null });

/** How many an order may hold, and with what. A blank count fails the API's own check. */
function limitsOf(values: TicketValues) {
  const isAddOn = values.saleMode === 'ADD_ON';

  return {
    minPerOrder: countOf(values.minPerOrder) ?? 0,
    maxPerOrder: countOf(values.maxPerOrder) ?? 0,
    maxPerParent: isAddOn ? countOf(values.maxPerParent) : null,
    minimumAge: countOf(values.minimumAge),
    parentIds: isAddOn ? values.parentIds : [],
  };
}

/**
 * The form's values as the API's input, checked by the API's own rules (`ticketTypeInputSchema`),
 * each refusal said on the field it's about. The image stays as it was: the web sets it (decision
 * 1023).
 */
export function checkTicket(values: TicketValues, { currency, ticket }: CheckArgs): TicketCheck {
  const parsed = ticketTypeInputSchema.safeParse({
    ...keptOf(ticket),
    ...limitsOf(values),
    categoryId: values.categoryId,
    name: values.name,
    description: values.description,
    itemType: values.itemType,
    saleMode: values.saleMode,
    visibility: values.visibility,
    kind: values.kind,
    priceMinor: values.kind === 'FREE' ? 0 : (parseAmount(values.price) ?? -1),
    currency,
    ownCapacity: countOf(values.quantity),
    poolIds: values.poolIds,
    salesStartsAt: values.salesStartsAt,
    salesEndsAt: values.salesEndsAt,
    validFrom: values.validFrom,
    validUntil: values.validUntil,
    releaseAfterId: values.releaseAfterId === NO_RELEASE ? null : values.releaseAfterId,
    optionGroupIds: values.optionGroupIds,
  });

  if (parsed.success) {
    return { ok: true, input: parsed.data };
  }

  return {
    ok: false,
    problems: parsed.error.issues.map(({ path, message }) => {
      const key = String(path[0]) as keyof TicketInput;

      return { field: FIELD_OF[key] ?? (key as keyof TicketValues), message };
    }),
  };
}
