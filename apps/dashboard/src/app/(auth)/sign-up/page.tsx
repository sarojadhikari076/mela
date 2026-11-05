import { Heading, Paragraph } from '@heroui/react';
import { getSignInMethods } from '@ticketpulse/api-client';
import type { Metadata, Route } from 'next';

import { SignUpForm } from '../../../components/sign-up-form';
import { FormError } from '../../../components/form-error';
import { SocialSignIn } from '../../../components/social-sign-in';
import { TextLink } from '../../../components/text-link';
import { getApiClient } from '../../../lib/api';
import { providerErrorMessage } from '../../../lib/auth-messages';
import { nextPage, nextQuery, type AuthParams } from '../../../lib/invitation-link';

export const metadata: Metadata = { title: 'Create your account · TicketPulse' };

export default async function SignUpPage({ searchParams }: { searchParams: Promise<AuthParams> }) {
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
