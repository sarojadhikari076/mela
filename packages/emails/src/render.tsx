import type { Language } from '@mela/contracts';
import type { ReactElement } from 'react';
import { render, toPlainText } from 'react-email';

import { InLanguage } from './i18n.js';

export type RenderedEmail = {
  subject: string;
  html: string;
  text: string;
};

/** HTML for the inbox and plain text from the same markup, so the two can never disagree. */
export async function renderEmail(subject: string, email: ReactElement): Promise<RenderedEmail> {
  const html = await render(email);

  return { subject, html, text: toPlainText(html) };
}

/** An email in its reader's language, from the frame's `lang` to the footer (decision 442). */
export function renderEmailIn(
  language: Language,
  subject: string,
  email: ReactElement,
): Promise<RenderedEmail> {
  return renderEmail(subject, <InLanguage language={language}>{email}</InLanguage>);
}
