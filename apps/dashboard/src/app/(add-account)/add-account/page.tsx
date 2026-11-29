import { getApiClient, getSignInMethods } from '@mela/api-client';
import { Problem } from '@mela/ui';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import type { AuthParams } from '../../../lib/auth-params';
import { providerErrorMessage } from '../../../lib/labels/auth-messages';
import { SignInForm } from '../../../shared/sign-in/sign-in-form';
import { SocialSignIn } from '../../../shared/social-sign-in';
import { TextLink } from '../../../shared/text-link';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('auth.addAccount');

  return { title: `${t('metaTitle')} · Mela` };
}

export type AddAccountPageProps = { searchParams: Promise<AuthParams> };

/** Sign-in's own flow for a second account (decision 615), always back to the home page. */
export default async function AddAccountPage({ searchParams }: AddAccountPageProps) {
  const params = await searchParams;
  const t = await getTranslations('auth.addAccount');
  const providerError = providerErrorMessage(params.error, await getTranslations('auth.provider'));
  const methods = await getSignInMethods(getApiClient());

  return (
    <div className="flex flex-col gap-6">
      <SignInForm
        adding
        heading={t('heading')}
        lead={t('lead')}
        before={
          <>
            {providerError && <Problem message={providerError} />}
            <SocialSignIn methods={methods} next="/" errorPath="/add-account" />
          </>
        }
        after={
          <TextLink className="self-start text-sm" href="/">
            {t('back')}
          </TextLink>
        }
      />
    </div>
  );
}
