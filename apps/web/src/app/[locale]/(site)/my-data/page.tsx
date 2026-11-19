import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { MyData } from '../../../../components/my-data';
import { SmsCountriesFromClaims } from '../../../../components/sms-countries-from-claims';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('myData');

  return { title: t('metaTitle'), robots: { index: false } };
}

export default function MyDataPage() {
  return (
    <main className="mx-auto w-full max-w-lg flex-1 px-4 py-6 sm:py-10">
      <SmsCountriesFromClaims>
        <MyData />
      </SmsCountriesFromClaims>
    </main>
  );
}
