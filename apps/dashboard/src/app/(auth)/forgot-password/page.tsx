import { Heading, Paragraph } from '@heroui/react';
import type { Metadata } from 'next';

import { ForgotPasswordForm } from '../../../components/auth/forgot-password-form';
import { TextLink } from '../../../components/text-link';

export const metadata: Metadata = { title: 'Forgot your password · TicketPulse' };

export default function ForgotPasswordPage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <Heading level={1} className="text-2xl">
          Forgot your password?
        </Heading>
        <Paragraph>Enter your email, and we’ll send you a link to choose a new one.</Paragraph>
      </div>

      <ForgotPasswordForm />

      <Paragraph size="sm">
        Remembered it? <TextLink href="/sign-in">Sign in</TextLink>
      </Paragraph>
    </div>
  );
}
