import { render, toPlainText } from 'react-email';

import type { RenderedEmail } from './render-welcome-email.js';
import { TicketLookupEmail, type TicketLookupEmailProps } from './templates/ticket-lookup-email.js';

export async function renderTicketLookupEmail(
  props: TicketLookupEmailProps,
): Promise<RenderedEmail> {
  const html = await render(<TicketLookupEmail {...props} />);

  return { subject: `${props.code} is your TicketPulse code`, html, text: toPlainText(html) };
}
