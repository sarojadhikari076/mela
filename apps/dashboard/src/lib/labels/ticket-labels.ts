import { Car, Cup, Layers, Person, Sparkles, Star, TShirt } from '@gravity-ui/icons';
import type { TicketItemType, TicketSalesState } from '@mela/contracts';
import type { useTranslations } from 'next-intl';
import type { ComponentType, SVGProps } from 'react';

/** The `ticketLabels` messages, from `useTranslations` or `getTranslations`, which type alike. */
export type TicketLabelWords = ReturnType<typeof useTranslations<'ticketLabels'>>;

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
