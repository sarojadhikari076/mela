import { render, toPlainText } from 'react-email';

import { WelcomeEmail } from './templates/welcome-email.js';

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

export async function renderWelcomeEmail(props: { name: string }): Promise<RenderedEmail> {
  const html = await render(<WelcomeEmail {...props} />);

  return { subject: 'Welcome to TicketPulse', html, text: toPlainText(html) };
}
