import { Heading, Paragraph } from '@heroui/react';
import { getApiClient, getSignInMethods } from '@ticketpulse/api-client';
import type { Metadata, Route } from 'next';

import { SignUpForm } from '../../../components/auth/sign-up-form';
import { nextPage, nextQuery, type AuthParams } from '../../../lib/auth-params';
import { providerErrorMessage } from '../../../lib/labels/auth-messages';
import { FormError } from '../../../shared/forms/form-error';
import { SocialSignIn } from '../../../shared/social-sign-in';
import { TextLink } from '../../../shared/text-link';

export const metadata: Metadata = { title: 'Create your account · TicketPulse' };

export type SignUpPageProps = { searchParams: Promise<AuthParams> };

export default async function SignUpPage({ searchParams }: SignUpPageProps) {
  const params = await searchParams;
  const next = nextPage(params);
  const providerError = providerErrorMessage(params.error);
  const methods = await getSignInMethods(getApiClient());

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <Heading level={1} className="text-2xl">
          Create your account
        </Heading>
        <Paragraph>Set up events and start selling tickets.</Paragraph>
      </div>

      {providerError && <FormError message={providerError} />}
      <SocialSignIn methods={methods} next={next} verb="Sign up" />
      <SignUpForm next={next} />

      <Paragraph size="sm">
        Already have an account?{' '}
        <TextLink href={`/sign-in${nextQuery(next)}` as Route}>Sign in</TextLink>
      </Paragraph>
    </div>
  );
}
