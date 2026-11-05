import { Heading, Paragraph } from '@heroui/react';
import type { Metadata } from 'next';

import { TwoFactorChallenge } from '../../../../components/auth/two-factor-challenge';
import { nextPage, type AuthParams } from '../../../../lib/auth-params';

export const metadata: Metadata = { title: 'Two-step verification · TicketPulse' };

export type VerifyPageProps = { searchParams: Promise<AuthParams> };

export default async function VerifyPage({ searchParams }: VerifyPageProps) {
  const next = nextPage(await searchParams);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <Heading level={1} className="text-2xl">
          Two-step verification
        </Heading>
        <Paragraph>Open your authenticator app and enter the code for TicketPulse.</Paragraph>
      </div>

      <TwoFactorChallenge next={next} />
    </div>
  );
}
