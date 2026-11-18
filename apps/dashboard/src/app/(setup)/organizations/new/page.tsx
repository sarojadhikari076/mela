import { Paragraph } from '@heroui/react';
import { organizationOffersSchema } from '@mela/contracts';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { AuthHeader } from '../../../../components/auth/auth-header';
import { TermsLine } from '../../../../components/auth/terms-line';
import { CreateOrganizationForm } from '../../../../components/organizations/create-organization-form';
import { getMemberships } from '../../../../lib/server/session';
import { TextLink } from '../../../../shared/text-link';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('organisation');

  return { title: `${t('metaTitle')} · Mela` };
}

type NewOrganizationPageProps = { searchParams: Promise<{ offers?: string | string[] }> };

/** The storefront's host as a person types it, such as `melatickets.com`. */
function pageHost(): string {
  try {
    return new URL(process.env.WEB_URL ?? '').host;
  } catch {
    return 'melatickets.com';
  }
}

export default async function NewOrganizationPage({ searchParams }: NewOrganizationPageProps) {
  const t = await getTranslations('organisation');
  const memberships = await getMemberships();
  // The marketing site's palace page links with `?offers=VENUE`, so a palace starts on its card.
  const offers = organizationOffersSchema.safeParse((await searchParams).offers);

  return (
    <div className="flex flex-col gap-6">
      <AuthHeader heading={t('heading')} />

      <CreateOrganizationForm
        offers={offers.success ? offers.data : undefined}
        pageHost={pageHost()}
      />
      <TermsLine kind="organization" />

      {memberships.length > 0 && (
        <Paragraph size="sm">
          <TextLink href="/">{t('backToDashboard')}</TextLink>
        </Paragraph>
      )}
    </div>
  );
}
