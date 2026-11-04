import type { ReactElement } from 'react';
import { render, toPlainText } from 'react-email';

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

/** HTML for the inbox and plain text from the same markup, so the two can never disagree. */
export async function renderEmail(subject: string, email: ReactElement): Promise<RenderedEmail> {
  const html = await render(email);

  return { subject, html, text: toPlainText(html) };
}
