import { render, toPlainText } from 'react-email';

import type { RenderedEmail } from './render-welcome-email.js';
import { AttendeeEmail, type AttendeeEmailProps } from './templates/attendee-email.js';

export async function renderAttendeeEmail(props: AttendeeEmailProps): Promise<RenderedEmail> {
  const html = await render(<AttendeeEmail {...props} />);

  return {
    subject: `${props.buyerName} sent you a ticket for ${props.eventName}`,
    html,
    text: toPlainText(html),
  };
}
