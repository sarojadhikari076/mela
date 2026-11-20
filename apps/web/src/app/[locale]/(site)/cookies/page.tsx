import { languageOf } from '@mela/contracts';
import type { Metadata } from 'next';
import { getLocale } from 'next-intl/server';

import { COOKIES_NE } from '../../../../components/legal/cookies-ne';
import {
  bullets,
  LegalDocument,
  LegalLink,
  text,
  type LegalContent,
  type LegalSection,
} from '../../../../components/legal/legal-document';
import { pageAddresses } from '../../../../lib/page-alternates';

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
      text('These things, all kept in your own browser rather than sent to us as cookies:'),
      bullets([
        'While you are buying, the key to your own checkout, so that reloading the page does not lose it. It is held in session storage and disappears when you close the tab.',
        'If you open your family’s booking page, proof that you typed the code we texted to your mobile, so the page opens without another code for seven days. Signing out on the page removes it.',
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

const ENGLISH: LegalContent = {
  title: 'Cookies',
  description:
    'Mela sets no cookies on its ticket pages and uses no analytics or advertising cookies, which is why nothing asks you to accept any.',
  summary: 'The short version: we set none on the ticket pages, so nothing asks you to accept any.',
  sections: SECTIONS,
};

const contentIn = (locale: string) => (languageOf(locale) === 'ne' ? COOKIES_NE : ENGLISH);

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const { title, description } = contentIn(locale);

  return { title, description, ...pageAddresses('/cookies', locale) };
}

export default async function CookiesPage() {
  const { title, summary, sections } = contentIn(await getLocale());

  return <LegalDocument path="/cookies" sections={sections} summary={summary} title={title} />;
}
