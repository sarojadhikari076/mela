import type { FeeSchedule } from '@mela/pricing';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';

import { FeeCalculator } from './fee-calculator';

/**
 * The calculator with the words it says. The layout leaves `marketing` out of the client's
 * messages (`client-messages.ts`), so this provider, whose messages replace its parent's rather
 * than adding to them, carries the calculator's own and nothing else.
 */
export type FeeCalculatorSectionProps = { schedule: FeeSchedule };

export async function FeeCalculatorSection({ schedule }: FeeCalculatorSectionProps) {
  const { marketing } = await getMessages();

  return (
    <NextIntlClientProvider messages={{ marketing: { calculator: marketing.calculator } }}>
      <FeeCalculator schedule={schedule} />
    </NextIntlClientProvider>
  );
}
