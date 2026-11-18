import { z } from 'zod';

import { SUPPORTED_CURRENCIES } from './currency.js';
import { PAYMENT_PROVIDERS } from './payments.js';
import { SMS_COUNTRY_CODES } from './phone.js';

/**
 * What production can actually do today, which every public claim is gated by (decision 780). A
 * wallet on its sandbox is set up for testing but not live, so the site never promises it.
 */
export const publicCapabilitiesSchema = z.object({
  providers: z.array(
    z.object({
      id: z.enum(PAYMENT_PROVIDERS),
      currencies: z.array(z.enum(SUPPORTED_CURRENCIES)),
      live: z.boolean(),
    }),
  ),
  /** Mela collects in rupees and pays organisers out (decision 427). */
  payoutsInNpr: z.boolean(),
  /** Where SMS tickets and codes can be sent from this server. */
  smsCountries: z.array(z.enum(SMS_COUNTRY_CODES)),
  palaces: z.object({ live: z.boolean() }),
});

export type PublicCapabilities = z.infer<typeof publicCapabilitiesSchema>;

/** What a page assumes when it can't ask: cards only, so the site can only under-claim. */
export const LAUNCH_CAPABILITIES: PublicCapabilities = {
  providers: [
    { id: 'STRIPE', currencies: ['GBP', 'AUD', 'USD', 'CAD', 'EUR', 'NZD'], live: true },
    { id: 'KHALTI', currencies: ['NPR'], live: false },
    { id: 'ESEWA', currencies: ['NPR'], live: false },
  ],
  payoutsInNpr: false,
  smsCountries: [],
  palaces: { live: true },
};
