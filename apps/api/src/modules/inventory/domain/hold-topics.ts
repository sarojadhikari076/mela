/**
 * A hold ran out before the buyer paid. Checkout marks the checkout expired, and promotions gives
 * back any code it was holding, so a topic with two consumers.
 */
export const HOLD_EXPIRED_TOPIC = 'hold.expired';
