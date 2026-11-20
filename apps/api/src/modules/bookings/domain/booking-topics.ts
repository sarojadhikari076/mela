/**
 * Written to the outbox by every step that can change a family's function: its status, its day,
 * hall or shift, or its name. `hosts` makes the function's event and passes follow the booking
 * (decision 934); `bookings` knows nothing of them.
 */
export const BOOKING_CHANGED_TOPIC = 'booking.changed';
