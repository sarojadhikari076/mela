import { Paragraph } from '@heroui/react';
import { getApiClient, getSignInMethods } from '@mela/api-client';
import { Problem } from '@mela/ui';
import type { Metadata, Route } from 'next';
import { getTranslations } from 'next-intl/server';

import { TermsLine } from '../../../components/auth/terms-line';
import { nextPage, nextQuery, type AuthParams } from '../../../lib/auth-params';
import { providerErrorMessage } from '../../../lib/labels/auth-messages';
import { SignInForm } from '../../../shared/sign-in/sign-in-form';
import { SocialSignIn } from '../../../shared/social-sign-in';
import { TextLink } from '../../../shared/text-link';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('auth.signUp');

  return { title: `${t('metaTitle')} · Mela` };
}

export type SignUpPageProps = { searchParams: Promise<AuthParams> };

/**
 * Sign-in's own flow under a new account's words (ADR 0015): a code to a new address or mobile
 * makes the account, which then gives its name.
 */
export default async function SignUpPage({ searchParams }: SignUpPageProps) {
  const params = await searchParams;
  const t = await getTranslations('auth.signUp');
  const next = nextPage(params);
  const providerError = providerErrorMessage(params.error, await getTranslations('auth.provider'));
  const methods = await getSignInMethods(getApiClient());

  return (
    <div className="flex flex-col gap-6">
      <SignInForm
        heading={t('heading')}
        lead={t('lead')}
        next={next}
        before={
          <>
            {providerError && <Problem message={providerError} />}
            <SocialSignIn action="signUp" methods={methods} next={next} />
          </>
        }
        after={
          <>
            <TermsLine />
            <Paragraph size="sm">
              {t.rich('haveAccount', {
                link: (chunks) => (
                  <TextLink href={`/sign-in${nextQuery(next)}` as Route}>{chunks}</TextLink>
                ),
              })}
            </Paragraph>
          </>
        }
      />
    </div>
  );
}
