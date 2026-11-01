import { StatusScreen } from '@ticketpulse/ui';
import type { Metadata } from 'next';

import { ButtonLink } from '../../../components/button-link';

export const metadata: Metadata = { title: 'That link is broken · TicketPulse' };

/** Where an address that can't be right lands, such as a cut-off event link. */
export default function BadRequest() {
  return (
    <StatusScreen
      actions={<ButtonLink href="/events">Go to events</ButtonLink>}
      code="400"
      isFullPage={false}
      title="That link doesn't look right"
    >
      Part of the address may have been cut off. Check it and try again.
    </StatusScreen>
  );
}
