import { Heading, Paragraph } from '@heroui/react';
import { getApiClient, getSignInMethods } from '@mela/api-client';
import { Problem } from '@mela/ui';
import type { Metadata, Route } from 'next';
import { getTranslations } from 'next-intl/server';

import { SignUpForm } from '../../../components/auth/sign-up-form';
import { nextPage, nextQuery, type AuthParams } from '../../../lib/auth-params';
import { providerErrorMessage } from '../../../lib/labels/auth-messages';
import { SocialSignIn } from '../../../shared/social-sign-in';
import { TextLink } from '../../../shared/text-link';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('auth.signUp');

  return { title: `${t('metaTitle')} · Mela` };
}

export type SignUpPageProps = { searchParams: Promise<AuthParams> };

export default async function SignUpPage({ searchParams }: SignUpPageProps) {
  const params = await searchParams;
  const t = await getTranslations('auth.signUp');
  const next = nextPage(params);
  const providerError = providerErrorMessage(params.error, await getTranslations('auth.provider'));
  const methods = await getSignInMethods(getApiClient());

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <Heading level={1} className="text-2xl">
          {t('heading')}
        </Heading>
        <Paragraph>{t('lead')}</Paragraph>
      </div>

      {providerError && <Problem message={providerError} />}
      <SocialSignIn action="signUp" methods={methods} next={next} />
      <SignUpForm next={next} />

      <Paragraph size="sm">
        {t.rich('haveAccount', {
          link: (chunks) => (
            <TextLink href={`/sign-in${nextQuery(next)}` as Route}>{chunks}</TextLink>
          ),
        })}
      </Paragraph>
    </div>
  );
}
