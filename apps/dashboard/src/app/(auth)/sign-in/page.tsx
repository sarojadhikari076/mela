import {
  AlertContent,
  AlertDescription,
  AlertIndicator,
  AlertRoot,
  Heading,
  Paragraph,
} from '@heroui/react';
import { getApiClient, getSignInMethods } from '@ticketpulse/api-client';
import type { Metadata } from 'next';

import { SignInForm } from '../../../components/auth/sign-in-form';
import { nextPage, type AuthParams } from '../../../lib/auth-params';
import { providerErrorMessage } from '../../../lib/labels/auth-messages';
import { FormError } from '../../../shared/forms/form-error';
import { SocialSignIn } from '../../../shared/social-sign-in';
import { TextLink } from '../../../shared/text-link';

export const metadata: Metadata = { title: 'Sign in · TicketPulse' };

export type SignInPageProps = { searchParams: Promise<AuthParams> };

export default async function SignInPage({ searchParams }: SignInPageProps) {
  const params = await searchParams;
  const next = nextPage(params);
  const providerError = providerErrorMessage(params.error);
  const isReset = params.reset === 'done';
  const methods = await getSignInMethods(getApiClient());

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <Heading level={1} className="text-2xl">
          Welcome back
        </Heading>
        <Paragraph>Sign in to manage your events and ticket sales.</Paragraph>
      </div>

      {isReset && (
        <AlertRoot status="success">
          <AlertIndicator />
          <AlertContent>
            <AlertDescription>
              Your password was changed, and every device was signed out. Sign in with the new one.
            </AlertDescription>
          </AlertContent>
        </AlertRoot>
      )}
      {providerError && <FormError message={providerError} />}
      <SocialSignIn methods={methods} next={next} />
      <SignInForm next={next} />

      <Paragraph size="sm">
        New to TicketPulse?{' '}
        <TextLink href={next === '/' ? '/sign-up' : '/sign-up?next=invite'}>
          Create an account
        </TextLink>
      </Paragraph>
    </div>
  );
}
