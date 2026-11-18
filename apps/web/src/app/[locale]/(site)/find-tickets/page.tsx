import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { FindTickets } from '../../../../components/find-tickets';
import { SmsCountriesProvider } from '../../../../components/sms-countries';
import { getClaims } from '../../../../lib/capabilities';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('tickets');

  return { title: t('findMetaTitle'), robots: { index: false } };
}

export default async function FindTicketsPage() {
  const { smsCountries } = await getClaims();

  return (
    <main className="mx-auto w-full max-w-lg flex-1 px-4 py-6 sm:py-10">
      <SmsCountriesProvider countries={smsCountries}>
        <FindTickets />
      </SmsCountriesProvider>
    </main>
  );
}
