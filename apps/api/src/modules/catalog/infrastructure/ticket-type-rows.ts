import {
  SUPPORTED_CURRENCIES,
  type TicketItemType,
  type TicketKind,
  type TicketSaleMode,
  type TicketStatus,
  type TicketTypeInput,
  type TicketVisibility,
} from '@mela/contracts';
import { z } from 'zod';

/** The links a ticket's record carries, read with every ticket. */
export const WITH_LINKS = {
  pools: { select: { poolId: true } },
  parents: { select: { parentId: true } },
  optionGroups: { select: { groupId: true } },
} as const;

const currencySchema = z.enum(SUPPORTED_CURRENCIES);

export type TicketTypeRecord = {
  id: string;
  eventId: string;
  categoryId: string;
  position: number;
  name: string;
  description: string;
  itemType: TicketItemType;
  saleMode: TicketSaleMode;
  status: TicketStatus;
  visibility: TicketVisibility;
  kind: TicketKind;
  priceMinor: number;
  currency: (typeof SUPPORTED_CURRENCIES)[number];
  /** Every pool it draws on, including its own limit. */
  poolIds: string[];
  parentIds: string[];
  optionGroupIds: string[];
  salesStartsAt: Date | null;
  salesEndsAt: Date | null;
  validFrom: Date | null;
  validUntil: Date | null;
  releaseAfterId: string | null;
  minPerOrder: number;
  maxPerOrder: number;
  maxPerParent: number | null;
  minimumAge: number | null;
  imageId: string | null;
  version: number;
};

export type TicketTypeRow = Omit<
  TicketTypeRecord,
  'poolIds' | 'parentIds' | 'optionGroupIds' | 'currency'
> & {
  currency: string;
  pools: { poolId: string }[];
  parents: { parentId: string }[];
  optionGroups: { groupId: string }[];
};

export function toRecord(row: TicketTypeRow): TicketTypeRecord {
  const { id, eventId, categoryId, position, name, description, itemType, saleMode } = row;
  const { status, visibility, kind, priceMinor, salesStartsAt, salesEndsAt } = row;
  const { validFrom, validUntil, releaseAfterId, minPerOrder, maxPerOrder } = row;
  const { maxPerParent, minimumAge, imageId, version } = row;

  return {
    id,
    eventId,
    categoryId,
    position,
    name,
    description,
    itemType,
    saleMode,
    status,
    visibility,
    kind,
    priceMinor,
    salesStartsAt,
    salesEndsAt,
    validFrom,
    validUntil,
    releaseAfterId,
    minPerOrder,
    maxPerOrder,
    maxPerParent,
    minimumAge,
    imageId,
    version,
    currency: currencySchema.parse(row.currency),
    poolIds: row.pools.map(({ poolId }) => poolId),
    parentIds: row.parents.map(({ parentId }) => parentId),
    optionGroupIds: row.optionGroups.map(({ groupId }) => groupId),
  };
}

const toDate = (value: string | null) => (value === null ? null : new Date(value));

export function columnsOf(input: TicketTypeInput) {
  const { name, description, itemType, saleMode, visibility, kind, priceMinor, currency } = input;
  const { releaseAfterId, minPerOrder, maxPerOrder, maxPerParent, minimumAge, imageId } = input;

  return {
    name,
    description,
    itemType,
    saleMode,
    visibility,
    kind,
    priceMinor,
    currency,
    releaseAfterId,
    minPerOrder,
    maxPerOrder,
    maxPerParent,
    minimumAge,
    imageId,
    salesStartsAt: toDate(input.salesStartsAt),
    salesEndsAt: toDate(input.salesEndsAt),
    validFrom: toDate(input.validFrom),
    validUntil: toDate(input.validUntil),
  };
}
