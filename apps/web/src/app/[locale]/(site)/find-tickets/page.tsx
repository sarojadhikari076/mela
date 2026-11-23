import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { FindTickets } from '../../../../components/find-tickets';
import { PageShell } from '../../../../components/page-shell';
import { SmsCountriesFromClaims } from '../../../../components/sms-countries-from-claims';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('tickets');

  return { title: t('findMetaTitle'), robots: { index: false } };
}

export default function FindTicketsPage() {
  return (
    <PageShell>
      <SmsCountriesFromClaims>
        <FindTickets />
      </SmsCountriesFromClaims>
    </PageShell>
  );
}
