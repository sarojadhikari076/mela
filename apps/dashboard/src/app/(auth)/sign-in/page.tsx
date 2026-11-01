import { Heading, Paragraph } from '@heroui/react';
import type { Metadata } from 'next';

import { SignInForm } from '../../../components/sign-in-form';
import { TextLink } from '../../../components/text-link';
import { nextPage, type AuthParams } from '../../../lib/invitation-link';

export const metadata: Metadata = { title: 'Sign in · TicketPulse' };

export default async function SignInPage({ searchParams }: { searchParams: Promise<AuthParams> }) {
  const next = nextPage(await searchParams);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <Heading level={1} className="text-2xl">
          Welcome back
        </Heading>
        <Paragraph>Sign in to manage your events and ticket sales.</Paragraph>
      </div>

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
