import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';

import { ComplaintForm } from '../../../../components/complaints/complaint-form';
import { PageShell } from '../../../../components/page-shell';
import { pageAddresses } from '../../../../lib/page-alternates';

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale] = await Promise.all([getTranslations('complaints'), getLocale()]);

  return { title: t('metaTitle'), ...pageAddresses('/complaints', locale) };
}

/** Where a buyer complains to Mela, as Nepal's E-commerce Act asks (decision 501). */
export default function ComplaintsPage() {
  return (
    <PageShell>
      <ComplaintForm />
    </PageShell>
  );
}
