import { languageOf } from '@mela/contracts';
import type { Metadata } from 'next';
import { getLocale } from 'next-intl/server';

import {
  bullets,
  LegalDocument,
  LegalLink,
  text,
  type LegalContent,
  type LegalSection,
} from '../../../../components/legal/legal-document';
import { PRIVACY_NE } from '../../../../components/legal/privacy-ne';
import { LEGAL } from '../../../../lib/legal';
import { pageAddresses } from '../../../../lib/page-alternates';

const SECTIONS: readonly LegalSection[] = [
  {
    heading: 'Who is responsible for your information',
    clauses: [
      text(
        `${LEGAL.entityName} runs Mela. There are two different roles here, and which one applies changes who answers to you.`,
      ),
      bullets([
        'For your Mela account, if you are an organiser, and for running the platform itself, we are the data controller. We decide what we hold and why.',
        'For the people who buy tickets to an event, the organiser is the controller and we are their processor. We hold buyer and attendee information on their behalf and under their instructions, and we only use it to run their ticketing.',
        'For a family booking a party palace or hall, the venue is the controller and we are its processor, in the same way.',
      ]),
      text(
        'So if you bought a ticket and want your information corrected or erased, the organiser is the one who decides. Ask us and we will pass it on, or ask them directly.',
      ),
    ],
  },
  {
    heading: 'What we hold',
    clauses: [
      bullets([
        'If you buy a ticket: your name, email address, phone number and billing address, what you bought and what you paid, the answers you gave to the organiser’s questions, and the names and email addresses of anyone you bought for.',
        'If you have an account: your name, the email addresses and mobiles you proved with a code, any Google or Apple account you connected, your two-step verification setup, which organisations you belong to and your role in each. There is no password: you sign in with a code each time.',
        'If you plan a function: the function, its guest list and the contacts you keep, which are the names, mobiles and email addresses you type in or pick from your phone. Only the people you pick leave your phone. We use them to send your invitations, they are in your copy of your data, and they are erased with your account.',
        'If you work a door: the scans you make, which gate you were on, and the device you used.',
        'Technical information whenever anyone uses the site: the IP address a request came from, the pages asked for, and the time. We use it for rate limits, for security, and to find faults.',
        'Records of actions taken in an organiser’s account, in an audit log, including who did it and from what IP address.',
      ]),
      text(
        'We never hold your card number. Card details go straight to Stripe, and we only ever see the last four digits and the result.',
      ),
      text(
        'Some of the organiser’s questions can ask about health, access needs or diet. That is special category information, and it gets extra protection: only some roles can read it, it is left out of exports unless asked for, it never appears on a ticket or in an email, and it is deleted 30 days after the event ends.',
      ),
    ],
  },
  {
    heading: 'Why we hold it, and what allows us to',
    clauses: [
      bullets([
        'To sell you a ticket, issue it, email it and let you in at the door: because it is necessary to perform the contract you entered into.',
        'To keep accounting and tax records of sales: because we have a legal obligation to.',
        'To stop fraud, abuse and oversold events, and to keep the service secure and working: because we have a legitimate interest in doing so, and so do you.',
        'To email a ticket to someone whose address a buyer gave us: because we have a legitimate interest in the person getting the ticket they are meant to have. That email says who gave us their address.',
        'To send an invitation to someone a family added to its guest list, by the Mela app, email or text: because the family and the guest have a legitimate interest in the guest getting the invitation they are meant to have. The invitation says whose function it is.',
        'To hold answers about health, access needs or diet: with explicit consent, given when the question is answered.',
      ]),
      text('We do not use your information to advertise to you, and we do not sell it to anybody.'),
    ],
  },
  {
    heading: 'Who else sees it',
    clauses: [
      text(
        'The organiser of the event you bought from sees your order, your contact details and your answers. That is the point of the service.',
      ),
      text('We use these companies to run Mela, and each one only gets what it needs:'),
      bullets([
        'Stripe (United States, with entities in the UK and EU) — taking card payments and refunds. Stripe is a controller in its own right for fraud prevention.',
        'Khalti and eSewa (Nepal) — taking payments in rupees, once they are live. Today they run only in test.',
        'Sparrow SMS (Nepal) and Twilio (United States) — sending tickets and codes by text, once SMS is live.',
        'Resend (United States) — sending email, including your tickets.',
        'Cloudflare (United States, serving from many countries) — the domain, protection against attacks, and storing images and ticket files.',
        'Railway (United States) — running the application and its background work.',
        'Neon (London, United Kingdom) — the database.',
        'Vercel (United States, serving from many countries) — serving the websites.',
        'Sentry (European Union) — telling us when something breaks. We do not send it your personal information.',
      ]),
      text(
        'We will also share information where the law requires it, or to establish or defend a legal claim.',
      ),
      text(
        'Some of these companies process information outside the UK. Where they do, the transfer is covered by the UK’s international data transfer agreement or addendum, or by adequacy regulations.',
      ),
    ],
  },
  {
    heading: 'How long we keep it',
    clauses: [
      bullets([
        'Orders, payments and refunds: six years after the end of the tax year they fall in, because tax law requires it.',
        'Answers about health, access needs or diet: 30 days after the event ends, then deleted automatically.',
        'A checkout you never finished: 30 days.',
        'Our internal record of events the system has published: 7 days.',
        'An account: while you have one. Ask us to close it and we will.',
      ]),
      text(
        'Retention for an organiser’s audit log and for reports people send about an event is still being settled with our solicitor, and we will update this notice when it is.',
      ),
    ],
  },
  {
    heading: 'Your rights',
    clauses: [
      text(
        'You can ask us for a copy of what we hold about you, ask us to correct it, ask us to delete it, ask us to restrict or stop using it, object to our using it, and ask for it in a portable form. Where we rely on consent, you can withdraw it at any time.',
      ),
      text(
        <>
          You can get your copy straight away, without asking anyone:{' '}
          <LegalLink href="/my-data">get a copy of your data</LegalLink>. We email a code to prove
          the address is yours, then the file downloads in your browser.
        </>,
      ),
      text('There is no charge, and we answer within one month.'),
      text(
        'Where the organiser is the controller, we pass your request to them and help them answer it.',
      ),
      text(
        'If you are not happy with how we have handled your information you can complain to the Information Commissioner’s Office at ico.org.uk, or call 0303 123 1113. We would rather you came to us first so we can put it right.',
      ),
    ],
  },
  {
    heading: 'Cookies',
    clauses: [
      text(
        <>
          We set no cookies on the ticket pages. Our{' '}
          <LegalLink href="/cookies">cookie notice</LegalLink> explains what little is stored, and
          why no banner asks you anything.
        </>,
      ),
    ],
  },
  {
    heading: 'Contacting us',
    clauses: [
      text(`Email ${LEGAL.privacyEmail} about anything on this page.`),
      text(
        LEGAL.entityDetails || 'Our registered details are published on this page once they exist.',
      ),
    ],
  },
];

const ENGLISH: LegalContent = {
  title: 'Privacy notice',
  description:
    'What Mela does with your personal information, who we share it with, how long we keep it, and the rights you have over it.',
  summary:
    'What we do with your personal information, who sees it, how long we keep it, and what you can ask us for.',
  sections: SECTIONS,
};

const contentIn = (locale: string) => (languageOf(locale) === 'ne' ? PRIVACY_NE : ENGLISH);

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const { title, description } = contentIn(locale);

  return { title, description, ...pageAddresses('/privacy', locale) };
}

export default async function PrivacyPage() {
  const { title, summary, sections } = contentIn(await getLocale());

  return <LegalDocument path="/privacy" sections={sections} summary={summary} title={title} />;
}
