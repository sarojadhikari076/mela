import { Heading, Paragraph } from '@heroui/react';
import { Logo } from '@ticketpulse/ui';
import Image from 'next/image';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';

import { getCurrentUser } from '../../lib/session';
import stage from './stage.jpg';

export default async function AuthLayout({ children }: { children: ReactNode }) {
  if (await getCurrentUser()) {
    redirect('/');
  }

  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      {/* The artwork stays dark in both themes, so its text is always white. */}
      <div className="relative hidden overflow-hidden bg-black lg:block">
        <Image
          fill
          priority
          alt=""
          className="object-cover object-center"
          placeholder="blur"
          sizes="50vw"
          src={stage}
        />
        <div className="absolute inset-x-0 bottom-0 flex flex-col gap-2 p-12">
          <Heading level={2} className="text-white">
            Your event, on sale in minutes.
          </Heading>
          <Paragraph className="text-white/80">
            Honest prices for fans. Real payment plans for festivals.
          </Paragraph>
        </div>
      </div>

      <div className="flex items-center justify-center px-4 py-12">
        <div className="flex w-full max-w-sm flex-col gap-8">
          <Logo />
          {children}
        </div>
      </div>
    </main>
  );
}
