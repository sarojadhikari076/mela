import type { BookingView } from '@mela/contracts';

/**
 * The one step a booking's header offers, by where the booking stands (decision 823): an enquiry
 * is held, and money is taken once the family has agreed. A held booking not yet agreed has its
 * step in the quote panel ("Make a quote"), and a completed or cancelled one has none. No
 * `'use client'`, because the server page decides it.
 */
export type HeaderStep = 'hold' | 'record' | null;

export type HeaderRights = { write: boolean; take: boolean };

export function headerStepOf(booking: BookingView, can: HeaderRights): HeaderStep {
  if (booking.status === 'ENQUIRY') {
    return can.write ? 'hold' : null;
  }

  const isAgreed = booking.advanceMinor !== null;
  const takesMoney = booking.status === 'CONFIRMED' || (booking.status === 'HELD' && isAgreed);

  return can.take && takesMoney ? 'record' : null;
}

/** A booking with a function to work from (decision 680): held, confirmed or completed. */
export const hasFunctionSheet = ({ status, slot }: BookingView) =>
  slot !== null && (status === 'HELD' || status === 'CONFIRMED' || status === 'COMPLETED');
