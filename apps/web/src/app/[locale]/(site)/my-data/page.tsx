import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { MyData } from '../../../../components/my-data';
import { PageShell } from '../../../../components/page-shell';
import { SmsCountriesFromClaims } from '../../../../components/sms-countries-from-claims';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('myData');

  return { title: t('metaTitle'), robots: { index: false } };
}

export default function MyDataPage() {
  return (
    <PageShell>
      <SmsCountriesFromClaims>
        <MyData />
      </SmsCountriesFromClaims>
    </PageShell>
  );
}
