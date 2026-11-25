import {
  AlertContent,
  AlertDescription,
  AlertIndicator,
  AlertRoot,
  Paragraph,
} from '@heroui/react';
import { getApiClient, getSignInMethods } from '@mela/api-client';
import { Problem } from '@mela/ui';
import type { Metadata, Route } from 'next';
import { getTranslations } from 'next-intl/server';

import { SignInForm } from '../../../components/auth/sign-in-form';
import { TermsLine } from '../../../components/auth/terms-line';
import { nextPage, nextQuery, type AuthParams } from '../../../lib/auth-params';
import { providerErrorMessage } from '../../../lib/labels/auth-messages';
import { SocialSignIn } from '../../../shared/social-sign-in';
import { TextLink } from '../../../shared/text-link';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('auth.signIn');

  return { title: `${t('metaTitle')} · Mela` };
}

export type SignInPageProps = { searchParams: Promise<AuthParams> };

export default async function SignInPage({ searchParams }: SignInPageProps) {
  const params = await searchParams;
  const t = await getTranslations('auth.signIn');
  const next = nextPage(params);
  const providerError = providerErrorMessage(params.error, await getTranslations('auth.provider'));
  const isReset = params.reset === 'done';
  const methods = await getSignInMethods(getApiClient());

  return (
    <div className="flex flex-col gap-6">
      <SignInForm
        heading={t('heading')}
        lead={t('lead')}
        next={next}
        // A family's link opens Mine, and a family signs in by a code to its mobile (1125).
        startByCode={next.startsWith('/mine')}
        before={
          <>
            {isReset && (
              <AlertRoot status="success">
                <AlertIndicator />
                <AlertContent>
                  <AlertDescription>{t('resetDone')}</AlertDescription>
                </AlertContent>
              </AlertRoot>
            )}
            {providerError && <Problem message={providerError} />}
            <SocialSignIn methods={methods} next={next} />
          </>
        }
        after={
          <>
            {/* A first sign-in with Google makes an account, so the terms are said here too. */}
            <TermsLine />
            <Paragraph size="sm">
              {t.rich('newToMela', {
                link: (chunks) => (
                  // Wherever they were going, as the sign-up page's own link back here carries it.
                  <TextLink href={`/sign-up${nextQuery(next)}` as Route}>{chunks}</TextLink>
                ),
              })}
            </Paragraph>
          </>
        }
      />
    </div>
  );
}
