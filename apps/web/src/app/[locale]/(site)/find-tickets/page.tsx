import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { FindTickets } from '../../../../components/find-tickets';
import { SmsCountriesFromClaims } from '../../../../components/sms-countries-from-claims';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('tickets');

  return { title: t('findMetaTitle'), robots: { index: false } };
}

export default function FindTicketsPage() {
  return (
    <main className="mx-auto w-full max-w-lg flex-1 px-4 py-6 sm:py-10">
      <SmsCountriesFromClaims>
        <FindTickets />
      </SmsCountriesFromClaims>
    </main>
  );
}
