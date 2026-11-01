import { buttonVariants } from '@heroui/react';
import { StatusScreen } from '@ticketpulse/ui';
import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Page not found · TicketPulse' };

export default function NotFound() {
  return (
    <StatusScreen
      actions={
        <Link className={buttonVariants()} href="/">
          See what&apos;s on
        </Link>
      }
      code="404"
      isFullPage={false}
      title="We can't find that page"
    >
      The event may have moved, or the link may be old. If you bought a ticket, your email has the
      right link.
    </StatusScreen>
  );
}
