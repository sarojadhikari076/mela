import {
  MAX_MINIMUM_AGE,
  MAX_PER_ORDER,
  MAX_POOL_CAPACITY,
  priceLimits,
  TICKET_ITEM_TYPES,
  TICKET_KINDS,
  TICKET_VISIBILITIES,
  DEFAULT_MAX_PER_ORDER,
  type CurrencyCode,
  type TicketTypeInput,
} from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { formatAmount, money, parseAmount } from '@mela/pricing';
import type { useTranslations } from 'next-intl';
import { z } from 'zod';

import { instantToWallClock, wallClockToInstant } from '../../lib/event-times';
import type { BoardTicket } from '../../lib/ticket-timing';
import { NO_SELECTION } from '../../shared/forms/form-select-field';

const isWholeNumber = (value: string) => /^\d+$/.test(value.trim());

/** The `ticketDrawer.errors` messages: what the form says itself, in the account's language. */
export type TicketFormErrorWords = ReturnType<typeof useTranslations<'ticketDrawer.errors'>>;

/** Checked in the event's own currency, with its own limits (decision 432). */
export const ticketFormSchema = (currency: CurrencyCode, t: TicketFormErrorWords) =>
  z
    .object({
      categoryId: z.uuid(),
      name: z.string().trim().min(1, t('name')),
      description: z.string().trim(),
      itemType: z.enum(TICKET_ITEM_TYPES),
      isAddOn: z.boolean(),
      visibility: z.enum(TICKET_VISIBILITIES),
      kind: z.enum(TICKET_KINDS),
      price: z.string(),
      ownCapacity: z.string(),
      poolIds: z.array(z.string()),
      salesStartsAt: z.string(),
      salesEndsAt: z.string(),
      validFrom: z.string(),
      validUntil: z.string(),
      releaseAfterId: z.string(),
      minPerOrder: z.string(),
      maxPerOrder: z.string(),
      maxPerParent: z.string(),
      minimumAge: z.string(),
      parentIds: z.array(z.string()),
      optionGroupIds: z.array(z.string()),
      imageId: z.string().nullable(),
    })
    .superRefine((values, context) => {
      const problem = (path: string, message: string) => {
        context.addIssue({ code: 'custom', path: [path], message });
      };
      const { minPaidMinor, maxMinor } = priceLimits(currency);
      const display = (amountMinor: number) => formatMoney(money(amountMinor, currency));

      if (values.kind !== 'FREE') {
        const amount = parseAmount(values.price);

        if (amount === null) {
          problem('price', t('amount'));
        } else if (amount > maxMinor) {
          problem('price', t('maxPrice', { max: display(maxMinor) }));
        } else if (values.kind === 'PAID' && amount < minPaidMinor) {
          problem('price', t('minPrice', { min: display(minPaidMinor) }));
        }
      }

      if (values.ownCapacity.trim() === '' && values.poolIds.length === 0) {
        problem('ownCapacity', t('capacityNeeded'));
      } else if (values.ownCapacity.trim() !== '' && !isWholeNumber(values.ownCapacity)) {
        problem('ownCapacity', t('wholeNumber'));
      } else if (Number(values.ownCapacity) > MAX_POOL_CAPACITY) {
        problem('ownCapacity', t('maxCapacity', { max: MAX_POOL_CAPACITY }));
      }

      if (
        values.salesStartsAt &&
        values.salesEndsAt &&
        values.salesEndsAt <= values.salesStartsAt
      ) {
        problem('salesEndsAt', t('salesEnd'));
      }

      if (values.validFrom && values.validUntil && values.validUntil <= values.validFrom) {
        problem('validUntil', t('entryEnd'));
      }

      const min = Number(values.minPerOrder);
      const max = Number(values.maxPerOrder);

      if (!isWholeNumber(values.minPerOrder) || min < 1 || min > MAX_PER_ORDER) {
        problem('minPerOrder', t('perOrder', { max: MAX_PER_ORDER }));
      }

      if (!isWholeNumber(values.maxPerOrder) || max < 1 || max > MAX_PER_ORDER) {
        problem('maxPerOrder', t('perOrder', { max: MAX_PER_ORDER }));
      } else if (max < min) {
        problem('maxPerOrder', t('atLeastMin'));
      }

      if (
        values.isAddOn &&
        values.maxPerParent.trim() !== '' &&
        (!isWholeNumber(values.maxPerParent) || Number(values.maxPerParent) < 1)
      ) {
        problem('maxPerParent', t('perParent'));
      }

      if (
        values.minimumAge.trim() !== '' &&
        (!isWholeNumber(values.minimumAge) ||
          Number(values.minimumAge) < 1 ||
          Number(values.minimumAge) > MAX_MINIMUM_AGE)
      ) {
        problem('minimumAge', t('age'));
      }
    });

export type TicketFormValues = z.infer<ReturnType<typeof ticketFormSchema>>;

const optionalNumber = (value: string) => (value.trim() === '' ? null : Number(value));

export function toInput(
  values: TicketFormValues,
  timezone: string,
  currency: CurrencyCode,
): TicketTypeInput {
  const instant = (wallClock: string) =>
    wallClock ? wallClockToInstant(wallClock, timezone) : null;

  return {
    categoryId: values.categoryId,
    name: values.name,
    description: values.description,
    itemType: values.itemType,
    saleMode: values.isAddOn ? 'ADD_ON' : 'STANDALONE',
    visibility: values.visibility,
    kind: values.kind,
    priceMinor: values.kind === 'FREE' ? 0 : (parseAmount(values.price) ?? 0),
    currency,
    ownCapacity: optionalNumber(values.ownCapacity),
    poolIds: values.poolIds,
    salesStartsAt: instant(values.salesStartsAt),
    salesEndsAt: instant(values.salesEndsAt),
    validFrom: instant(values.validFrom),
    validUntil: instant(values.validUntil),
    releaseAfterId: values.releaseAfterId === NO_SELECTION ? null : values.releaseAfterId,
    minPerOrder: Number(values.minPerOrder),
    maxPerOrder: Number(values.maxPerOrder),
    maxPerParent: values.isAddOn ? optionalNumber(values.maxPerParent) : null,
    minimumAge: optionalNumber(values.minimumAge),
    parentIds: values.isAddOn ? values.parentIds : [],
    optionGroupIds: values.optionGroupIds,
    imageId: values.imageId,
  };
}

export function toFormValues(
  ticket: BoardTicket | undefined,
  categoryId: string,
  timezone: string,
): TicketFormValues {
  const wallClock = (instant: string | null | undefined) =>
    instant ? instantToWallClock(instant, timezone) : '';

  return {
    categoryId: ticket?.categoryId ?? categoryId,
    name: ticket?.name ?? '',
    description: ticket?.description ?? '',
    itemType: ticket?.itemType ?? 'ADMISSION',
    isAddOn: ticket?.saleMode === 'ADD_ON',
    visibility: ticket?.visibility ?? 'PUBLIC',
    kind: ticket?.kind ?? 'PAID',
    price: ticket ? formatAmount(ticket.price.amountMinor) : '',
    ownCapacity: ticket?.ownCapacity === null ? '' : String(ticket?.ownCapacity ?? ''),
    poolIds: ticket?.poolIds ?? [],
    salesStartsAt: wallClock(ticket?.salesStartsAt),
    salesEndsAt: wallClock(ticket?.salesEndsAt),
    validFrom: wallClock(ticket?.validFrom),
    validUntil: wallClock(ticket?.validUntil),
    releaseAfterId: ticket?.releaseAfterId ?? NO_SELECTION,
    minPerOrder: String(ticket?.minPerOrder ?? 1),
    maxPerOrder: String(ticket?.maxPerOrder ?? DEFAULT_MAX_PER_ORDER),
    maxPerParent: String(ticket?.maxPerParent ?? ''),
    minimumAge: String(ticket?.minimumAge ?? ''),
    parentIds: ticket?.parentIds ?? [],
    optionGroupIds: ticket?.optionGroupIds ?? [],
    imageId: ticket?.imageId ?? null,
  };
}

/** An estimate as they type. The API works out the figures that are saved. */
