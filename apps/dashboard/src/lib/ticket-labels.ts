import {
  ArrowShapeTurnUpRight,
  Car,
  Cup,
  Layers,
  Person,
  Sparkles,
  Star,
  TShirt,
} from '@gravity-ui/icons';
import type {
  OptionGroupScope,
  OptionGroupType,
  TicketItemType,
  TicketKind,
  TicketSalesState,
  TicketVisibility,
} from '@ticketpulse/contracts';
import type { ComponentType, SVGProps } from 'react';

export const TICKET_KIND_LABELS: Record<TicketKind, string> = {
  PAID: 'Paid',
  FREE: 'Free',
  DONATION: 'Donation',
};

export const TICKET_ITEM_TYPE_LABELS: Record<TicketItemType, string> = {
  ADMISSION: 'Entry ticket',
  MERCHANDISE: 'Merchandise',
  PARKING: 'Parking',
  CAMPING: 'Camping',
  FOOD_AND_DRINK: 'Food and drink',
  UPGRADE: 'Upgrade',
  OTHER: 'Something else',
};

export const TICKET_ITEM_TYPE_ICONS: Record<
  TicketItemType,
  ComponentType<SVGProps<SVGSVGElement>>
> = {
  ADMISSION: Person,
  MERCHANDISE: TShirt,
  PARKING: Car,
  CAMPING: Layers,
  FOOD_AND_DRINK: Cup,
  UPGRADE: Star,
  OTHER: Sparkles,
};

export const TICKET_SALES_STATE_LABELS: Record<TicketSalesState, string> = {
  DRAFT: 'Draft',
  ARCHIVED: 'Archived',
  PAUSED: 'Paused',
  READY: 'Ready',
  SCHEDULED: 'Scheduled',
  WAITING_FOR_RELEASE: 'Waiting',
  ON_SALE: 'On sale',
  SOLD_OUT: 'Sold out',
  ENDED: 'Ended',
};

export const TICKET_SALES_STATE_COLORS: Record<
  TicketSalesState,
  'default' | 'success' | 'warning' | 'danger'
> = {
  DRAFT: 'default',
  ARCHIVED: 'default',
  PAUSED: 'warning',
  READY: 'default',
  SCHEDULED: 'default',
  WAITING_FOR_RELEASE: 'default',
  ON_SALE: 'success',
  SOLD_OUT: 'danger',
  ENDED: 'default',
};

export const TICKET_VISIBILITY_LABELS: Record<TicketVisibility, string> = {
  PUBLIC: 'Always show it',
  HIDDEN_WHEN_UNAVAILABLE: 'Hide it unless it can be bought',
  UNLISTED: 'Only with a private link or code',
  STAFF_ONLY: 'Staff only, for guests and the box office',
};

/** Shown on a card only when the ticket isn't simply public. */
export const TICKET_VISIBILITY_BADGES: Record<TicketVisibility, string | null> = {
  PUBLIC: null,
  HIDDEN_WHEN_UNAVAILABLE: 'Hidden until on sale',
  UNLISTED: 'Private link',
  STAFF_ONLY: 'Staff only',
};

export const OPTION_TYPE_LABELS: Record<OptionGroupType, string> = {
  SINGLE_CHOICE: 'Buyers pick one',
  MULTIPLE_CHOICE: 'Buyers pick any',
  TEXT: 'Buyers type an answer',
};

export const OPTION_SCOPE_LABELS: Record<OptionGroupScope, string> = {
  PER_ITEM: 'Once for each ticket',
  PER_ORDER: 'Once for the whole order',
};

export const OPTION_TYPE_BADGES: Record<OptionGroupType, string> = {
  SINGLE_CHOICE: 'Pick one',
  MULTIPLE_CHOICE: 'Pick any',
  TEXT: 'Typed answer',
};

export const OPTION_SCOPE_BADGES: Record<OptionGroupScope, string> = {
  PER_ITEM: 'Per ticket',
  PER_ORDER: 'Per order',
};

export { ArrowShapeTurnUpRight as AddOnIcon };
