import { Heading, Paragraph } from '@heroui/react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { TermsLine } from '../../../../components/auth/terms-line';
import { CreateOrganizationForm } from '../../../../components/organizations/create-organization-form';
import { getMemberships } from '../../../../lib/server/session';
import { TextLink } from '../../../../shared/text-link';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('organisation');

  return { title: `${t('metaTitle')} · Mela` };
}

export default async function NewOrganizationPage() {
  const t = await getTranslations('organisation');
  const memberships = await getMemberships();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <Heading level={1} className="text-2xl">
          {t('heading')}
        </Heading>
        <Paragraph>{t('lead')}</Paragraph>
      </div>

      <CreateOrganizationForm />
      <TermsLine kind="organization" />

      {memberships.length > 0 && (
        <Paragraph size="sm">
          <TextLink href="/">{t('backToDashboard')}</TextLink>
        </Paragraph>
      )}
    </div>
  );
}
