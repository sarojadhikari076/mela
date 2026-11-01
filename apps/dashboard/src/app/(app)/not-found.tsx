import { StatusScreen } from '@ticketpulse/ui';
import type { Metadata } from 'next';

import { ButtonLink } from '../../components/button-link';

export const metadata: Metadata = { title: 'Page not found · TicketPulse' };

export default function NotFound() {
  return (
    <StatusScreen
      actions={<ButtonLink href="/">Back to home</ButtonLink>}
      code="404"
      isFullPage={false}
      title="We can't find that page"
    >
      The link may be old, or the page may have moved.
    </StatusScreen>
  );
}
