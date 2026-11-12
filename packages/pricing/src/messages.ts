/**
 * What a buyer pays to get their tickets on a paid channel, once per order (decision 453), in the
 * event currency's minor units. A number in the currency's own country pays the home fee and any
 * other the fee abroad, because texting abroad costs Mela several times more. The figures stand in
 * for the gateways' written quotes (doc 20). A currency or channel missing here isn't offered.
 */
export const MESSAGE_FEES: Readonly<
  Record<string, Readonly<Record<string, { readonly home: number; readonly abroad: number }>>>
> = {
  NPR: { SMS: { home: 1_000, abroad: 5_000 } },
  GBP: { SMS: { home: 25, abroad: 40 } },
  AUD: { SMS: { home: 40, abroad: 70 } },
};

export type MessageDestination = 'HOME' | 'ABROAD';

/** Null where the channel isn't offered in that currency, so a caller can't mistake it for free. */
export function messageFeeFor(
  currency: string,
  channel: string,
  destination: MessageDestination,
): number | null {
  const fees = MESSAGE_FEES[currency]?.[channel];

  if (fees === undefined) {
    return null;
  }

  return destination === 'HOME' ? fees.home : fees.abroad;
}
