import type { BookingView } from '@mela/contracts';

/** Whether an agreed booking still stands: confirmed, or held with time left on its hold. */
function isLive(booking: BookingView, now: Date): boolean {
  return (
    booking.status === 'CONFIRMED' ||
    (booking.status === 'HELD' && booking.heldUntil !== null && new Date(booking.heldUntil) > now)
  );
}

/**
 * Which steps a booking offers (doc 22, P1d and P1g): holding for an enquiry; moving, releasing
 * and cancelling a hold the family hasn't agreed; and once they've agreed, while it still stands,
 * moving its date, changing its plates, releasing it or cancelling it by its terms. A hold past
 * its time is free for anyone, so it offers neither until held again.
 */
export function stepsFor(booking: BookingView, canWrite: boolean, now = new Date()) {
  const isAgreed = booking.advanceMinor !== null;
  const isHeld = booking.status === 'HELD' && !isAgreed;
  const isOpen = booking.status !== 'COMPLETED' && booking.status !== 'CANCELLED';

  return {
    canHold: canWrite && booking.status === 'ENQUIRY',
    canMove: canWrite && isHeld,
    canCancel: canWrite && (booking.status === 'ENQUIRY' || isHeld),
    canEdit: canWrite && isOpen,
    canChangeAgreed: canWrite && isAgreed && isLive(booking, now),
  };
}

export type Steps = ReturnType<typeof stepsFor>;
