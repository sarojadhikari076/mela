import type { ErasureResult } from '@mela/contracts';

/** What one target's erasure changed, before it is added up or told to anyone. */
export type Erased = Omit<ErasureResult, 'erasedAt' | 'account'>;

export const NOTHING_ERASED: Erased = {
  orders: 0,
  tickets: 0,
  answers: 0,
  checkouts: 0,
  reports: 0,
  bookings: 0,
  gifts: 0,
};

export const added = (a: Erased, b: Erased): Erased => ({
  orders: a.orders + b.orders,
  tickets: a.tickets + b.tickets,
  answers: a.answers + b.answers,
  checkouts: a.checkouts + b.checkouts,
  reports: a.reports + b.reports,
  bookings: a.bookings + b.bookings,
  gifts: a.gifts + b.gifts,
});
