import type { PaymentProviderId, PublicCapabilities, SmsCountry } from '@mela/contracts';

/** What a page may say is live (decision 780). */
export type Claims = {
  /** Khalti or eSewa takes real rupees. */
  wallets: boolean;
  khalti: boolean;
  esewa: boolean;
  payoutsInNpr: boolean;
  /** Where SMS tickets and codes go. Empty hides every SMS choice from buyers. */
  smsCountries: readonly SmsCountry[];
};

const isLive = ({ providers }: PublicCapabilities, id: PaymentProviderId) =>
  providers.some((provider) => provider.id === id && provider.live);

export function claimsOf(capabilities: PublicCapabilities): Claims {
  const khalti = isLive(capabilities, 'KHALTI');
  const esewa = isLive(capabilities, 'ESEWA');

  return {
    wallets: khalti || esewa,
    khalti,
    esewa,
    payoutsInNpr: capabilities.payoutsInNpr,
    smsCountries: capabilities.smsCountries,
  };
}
