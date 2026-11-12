import type { SmsSender } from '#core/sms/sms-sender.js';

import type { SmsOffer } from '../domain/checkout-contact.js';
import { payableOf, priceOf } from '../domain/checkout-price.js';
import type { CheckoutRecord } from '../infrastructure/checkouts.repository.js';

/**
 * Whether this checkout may get its tickets by SMS, as it stands: it must have something to pay,
 * and the number a gateway here texts (decision 453). Read afresh each time, so a promo code that
 * makes the order free takes SMS away with it.
 */
export function smsOfferFor(record: CheckoutRecord, sms: SmsSender): SmsOffer {
  return {
    payableMinor: payableOf(priceOf(record)),
    canText: (phone) => sms.canText(phone),
  };
}
