import { Heading, Paragraph } from '@heroui/react';
import { getApiClient, getSignInMethods } from '@mela/api-client';
import { Problem } from '@mela/ui';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { SignInForm } from '../../../components/auth/sign-in-form';
import type { AuthParams } from '../../../lib/auth-params';
import { providerErrorMessage } from '../../../lib/labels/auth-messages';
import { SocialSignIn } from '../../../shared/social-sign-in';
import { TextLink } from '../../../shared/text-link';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('auth.addAccount');

  return { title: `${t('metaTitle')} · Mela` };
}

export type AddAccountPageProps = { searchParams: Promise<AuthParams> };

/** Always back to the home page, whichever account ends up active. */
export default async function AddAccountPage({ searchParams }: AddAccountPageProps) {
  const params = await searchParams;
  const t = await getTranslations('auth.addAccount');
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
      <SocialSignIn methods={methods} next="/" errorPath="/add-account" />
      <SignInForm adding />

      <TextLink className="self-start text-sm" href="/">
        {t('back')}
      </TextLink>
    </div>
  );
}
