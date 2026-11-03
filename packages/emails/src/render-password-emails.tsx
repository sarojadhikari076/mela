import { render, toPlainText } from 'react-email';

import type { RenderedEmail } from './render-welcome-email.js';
import {
  PasswordChangedEmail,
  type PasswordChangedEmailProps,
} from './templates/password-changed-email.js';
import {
  PasswordResetEmail,
  type PasswordResetEmailProps,
} from './templates/password-reset-email.js';

export async function renderPasswordResetEmail(
  props: PasswordResetEmailProps,
): Promise<RenderedEmail> {
  const html = await render(<PasswordResetEmail {...props} />);

  return { subject: 'Reset your TicketPulse password', html, text: toPlainText(html) };
}

export async function renderPasswordChangedEmail(
  props: PasswordChangedEmailProps,
): Promise<RenderedEmail> {
  const html = await render(<PasswordChangedEmail {...props} />);

  return { subject: 'Your TicketPulse password was changed', html, text: toPlainText(html) };
}
