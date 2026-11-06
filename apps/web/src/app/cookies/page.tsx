import type { Metadata } from 'next';

import {
  bullets,
  LegalDocument,
  LegalLink,
  text,
  type LegalSection,
} from '../../components/legal/legal-document';

export const metadata: Metadata = {
  title: 'Cookies | TicketPulse',
  description:
    'TicketPulse sets no cookies on its ticket pages and uses no analytics or advertising cookies, which is why nothing asks you to accept any.',
  alternates: { canonical: '/cookies' },
  openGraph: { url: '/cookies' },
};

const SECTIONS: readonly LegalSection[] = [
  {
    heading: 'Why nothing asks you to accept cookies',
    clauses: [
      text(
        'Because there is nothing to accept. We set no cookies on these pages, and we use no analytics, advertising or tracking cookies anywhere on them.',
      ),
      text(
        'The law only requires your consent for storage that is not strictly necessary. We have none, so a banner would be asking you a question with one answer, and we would rather not waste your time.',
      ),
    ],
  },
  {
    heading: 'What is stored on your device',
    clauses: [
      text('Two things, both kept in your own browser rather than sent to us as cookies:'),
      bullets([
        'While you are buying, the key to your own checkout, so that reloading the page does not lose it. It is held in session storage and disappears when you close the tab.',
        'Whether you prefer the light or dark theme, so the site looks the same next time. It never leaves your browser.',
      ]),
    ],
  },
  {
    heading: 'The payment form',
    clauses: [
      text(
        'When you reach the payment step, the form is Stripe’s. Stripe sets its own cookies there to take the payment and to detect fraud, which is a legal obligation it has. Those are strictly necessary for paying, and they are covered by Stripe’s own privacy policy.',
      ),
    ],
  },
  {
    heading: 'If this changes',
    clauses: [
      text(
        'If we ever add something that is not strictly necessary — measuring how the site is used, for example — we will ask you first, and nothing will be set until you say yes. This page will say so before it happens.',
      ),
      text(
        <>
          Everything else we do with your information is in the{' '}
          <LegalLink href="/privacy">privacy notice</LegalLink>.
        </>,
      ),
    ],
  },
];

export default function CookiesPage() {
  return (
    <LegalDocument
      sections={SECTIONS}
      summary="The short version: we set none on the ticket pages, so nothing asks you to accept any."
      title="Cookies"
    />
  );
}
