import { Heading, Paragraph } from '@heroui/react';
import type { Metadata } from 'next';

import { ResetPasswordForm } from '../../../components/auth/reset-password-form';

export const metadata: Metadata = { title: 'Choose a new password · TicketPulse' };

export default function ResetPasswordPage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <Heading level={1} className="text-2xl">
          Choose a new password
        </Heading>
        <Paragraph>
          This signs you out on every device, so anyone else using your account is out too.
        </Paragraph>
      </div>

      <ResetPasswordForm />
    </div>
  );
}
