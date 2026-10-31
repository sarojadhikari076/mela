import { Heading, Paragraph } from '@heroui/react';
import type { Metadata } from 'next';

import { SignUpForm } from '../../../components/sign-up-form';
import { TextLink } from '../../../components/text-link';

export const metadata: Metadata = { title: 'Create your account · TicketPulse' };

export default function SignUpPage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <Heading level={1} className="text-2xl">
          Create your account
        </Heading>
        <Paragraph>Set up events and start selling tickets.</Paragraph>
      </div>

      <SignUpForm />

      <Paragraph size="sm">
        Already have an account? <TextLink href="/sign-in">Sign in</TextLink>
      </Paragraph>
    </div>
  );
}
