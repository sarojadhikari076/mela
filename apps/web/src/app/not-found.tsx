import { buttonVariants } from '@heroui/react';
import type { Metadata } from 'next';
import NextLink from 'next/link';

export const metadata: Metadata = { title: 'Page not found · TicketPulse' };

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-4 px-4 py-16">
      <h1 className="text-3xl">We can&apos;t find that page</h1>
      <p className="text-muted">The event may have ended, or its address may have changed.</p>
      <NextLink className={`${buttonVariants()} self-start`} href="/">
        Go to TicketPulse
      </NextLink>
    </main>
  );
}
