import { render, toPlainText } from 'react-email';

import type { RenderedEmail } from './render-welcome-email.js';
import { InvitationEmail, type InvitationEmailProps } from './templates/invitation-email.js';

export async function renderInvitationEmail(props: InvitationEmailProps): Promise<RenderedEmail> {
  const html = await render(<InvitationEmail {...props} />);

  return {
    subject: `Join ${props.organizationName} on TicketPulse`,
    html,
    text: toPlainText(html),
  };
}
