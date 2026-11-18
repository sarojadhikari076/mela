import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { MyData } from '../../../../components/my-data';
import { SmsCountriesProvider } from '../../../../components/sms-countries';
import { getClaims } from '../../../../lib/capabilities';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('myData');

  return { title: t('metaTitle'), robots: { index: false } };
}

export default async function MyDataPage() {
  const { smsCountries } = await getClaims();

  return (
    <main className="mx-auto w-full max-w-lg flex-1 px-4 py-6 sm:py-10">
      <SmsCountriesProvider countries={smsCountries}>
        <MyData />
      </SmsCountriesProvider>
    </main>
  );
}
