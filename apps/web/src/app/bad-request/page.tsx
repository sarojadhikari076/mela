import { buttonVariants } from '@heroui/react';
import { StatusScreen } from '@ticketpulse/ui';
import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'That link is broken · TicketPulse' };

/** Where an address that can't be right lands, such as a cut-off checkout link. */
export default function BadRequest() {
  return (
    <StatusScreen
      actions={
        <Link className={buttonVariants()} href="/">
          See what&apos;s on
        </Link>
      }
      code="400"
      isFullPage={false}
      title="That link doesn't look right"
    >
      Part of the address may have been cut off. If it came from an email, try opening it from there
      again.
    </StatusScreen>
  );
}
