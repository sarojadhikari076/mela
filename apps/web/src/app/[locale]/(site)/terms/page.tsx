import { Paragraph } from '@heroui/react';
import { languageOf } from '@mela/contracts';
import type { Metadata } from 'next';
import { getLocale } from 'next-intl/server';

import {
  LegalDocument,
  LegalLink,
  text,
  type LegalContent,
  type LegalSection,
} from '../../../../components/legal/legal-document';
import { TERMS_NE } from '../../../../components/legal/terms-ne';
import { LEGAL } from '../../../../lib/legal';
import { pageAddresses } from '../../../../lib/page-alternates';

const SECTIONS: readonly LegalSection[] = [
  {
    heading: 'Who you are buying from',
    clauses: [
      text(
        'Your ticket is sold to you by the event organiser, not by Mela. The organiser decides the event, the prices, the entry conditions and the refund policy, and they are the one you have a contract with. Their name is on the event page, on your order and on your ticket.',
      ),
      text(
        `Mela is the platform they use. ${LEGAL.entityName} acts as the organiser's agent for taking your payment, issuing your ticket and emailing it to you. Our booking fee, where there is one, is what we charge for that service.`,
      ),
      text(
        'This matters when something goes wrong: the organiser is responsible for the event, and we are responsible for the ticketing.',
      ),
    ],
  },
  {
    heading: 'What you pay',
    clauses: [
      text(
        'Every price we show you includes all compulsory fees. There is no fee added at the last step. Where an organiser chooses to absorb our booking fee, the price you see is simply the price you pay.',
      ),
      text(
        'Prices include VAT where the organiser is registered for it. Your order shows the VAT inside the price.',
      ),
      text('We take payment through Stripe. We never see or store your full card details.'),
    ],
  },
  {
    heading: 'When your order is complete',
    clauses: [
      text(
        'Your order is complete, and your contract with the organiser is made, when your payment succeeds and we send your ticket. Until then nothing is reserved for you beyond the short hold we place while you are paying.',
      ),
      text(
        'Very occasionally we may have to cancel an order after taking payment, for example if a fault let more tickets be sold than exist, or if the payment is later reversed. If we cancel your order we refund everything you paid.',
      ),
    ],
  },
  {
    heading: 'Refunds and cancelling',
    clauses: [
      text(
        'Because an event happens on a set date, the law does not give you a 14-day cooling-off period on a ticket. This is the exemption in regulation 28(1)(h) of the Consumer Contracts (Information, Cancellation and Additional Charges) Regulations 2013. So you cannot change your mind and return a ticket as you could with most online purchases.',
      ),
      text(
        "Instead, the organiser's refund policy applies, and it is shown to you on the event page before you pay. Some organisers allow refunds up to a number of days before the event, and some allow none at all.",
      ),
      text(
        'If the organiser cancels the event, you are entitled to a refund of everything you paid, including our booking fee.',
      ),
      text(
        'If the organiser moves the event to another date or venue, or changes it in a way that makes it substantially different from what you bought, you can ask them for a refund.',
      ),
      text(
        'Refunds go back to the card you paid with. They are made by the organiser, from the money they received, and can take a few working days to appear.',
      ),
      text(
        'None of this affects your statutory rights, including your rights if the event is not provided with reasonable care and skill.',
      ),
    ],
  },
  {
    heading: 'Your ticket',
    clauses: [
      text(
        'Each ticket carries a QR code that admits one person once. The first scan is the one that gets in, so do not post your ticket publicly or send the same one to more than one person. If a code is presented twice, the second person can be refused entry, and we cannot tell which of them is the rightful holder.',
      ),
      text(
        'If your ticket has a name on it, the organiser may ask that person for identification at the door.',
      ),
      text(
        <>
          Keep your ticket email. You can always find your tickets again at{' '}
          <LegalLink href="/find-tickets">Find my tickets</LegalLink>, using the email address you
          bought with.
        </>,
      ),
      text(
        'Anyone with the link in your order email can see that order, so treat it like the ticket itself.',
      ),
    ],
  },
  {
    heading: 'Getting in',
    clauses: [
      text(
        "Entry is on the organiser's conditions, which can include a minimum age, searches, and what you may bring. They are shown on the event page where the organiser has given them.",
      ),
      text(
        'The organiser can refuse entry, or ask someone to leave, for example for behaviour that puts other people at risk. Where that happens because their conditions were broken, there is normally no refund.',
      ),
    ],
  },
  {
    heading: 'Reselling',
    clauses: [
      text(
        'Tickets are for you and the people you bought them for. They may not be resold for more than you paid, offered as a prize, or used for advertising without the organiser agreeing first.',
      ),
      text(
        'We can void a ticket we have good reason to believe was resold commercially, and where we do, we will tell the person who bought it.',
      ),
    ],
  },
  {
    heading: 'Your information',
    clauses: [
      text(
        <>
          What we do with your information, and who we share it with, is set out in our{' '}
          <LegalLink href="/privacy">privacy notice</LegalLink>.
        </>,
      ),
      text(
        'If you buy for other people and give us their name or email address, please tell them. We will email them their own ticket, and that email says who gave us their address.',
      ),
    ],
  },
  {
    heading: 'If something goes wrong',
    clauses: [
      text(
        'For anything about the event itself — what happened on the day, a refund under the policy, a lost item — contact the organiser. The event page and your order email say how.',
      ),
      text(
        'For anything about ticketing — an order that did not arrive, a payment taken twice, a ticket that will not scan — contact us and we will sort it out.',
      ),
      text(
        <>
          To make a complaint to Mela, use our{' '}
          <LegalLink href="/complaints">complaints page</LegalLink>. We answer every complaint
          within 15 days.
          {LEGAL.grievanceOfficerName &&
            ` Our grievance officer is ${LEGAL.grievanceOfficerName}, at ${LEGAL.grievanceOfficerEmail}.`}
        </>,
      ),
      text(
        `Our responsibility is for the ticketing service we provide. We are not responsible for the event or for what the organiser does, and our liability to you for our own service is limited to the amount of our booking fee on your order. Nothing in these terms limits our liability for death or personal injury caused by our negligence, for fraud, or for anything else that cannot be limited by law.`,
      ),
    ],
  },
  {
    heading: 'Buying for an event in Nepal (draft)',
    clauses: [
      text(
        'This section is a draft. A lawyer in Nepal has not yet reviewed it, and it does not apply until one has.',
      ),
      text(
        'Tickets for events in Nepal can’t yet be bought in rupees through Mela. When they can, this section will say who sells to you, how you pay, and how a refund goes back to your wallet.',
      ),
      text('Nothing in these terms takes away a right you have under the law of Nepal.'),
    ],
  },
  {
    heading: 'Changes to these terms, and the law that applies',
    clauses: [
      text(
        'We may change these terms. The terms that apply to your order are the ones published when you bought, and the date at the top says when this version was published.',
      ),
      text(
        'These terms are governed by the law of England and Wales, and the courts of England and Wales have jurisdiction. If you live in Scotland or Northern Ireland, you can also bring proceedings in your own courts.',
      ),
    ],
  },
];

const ENGLISH: LegalContent = {
  title: 'Ticket terms',
  description:
    'The terms you agree to when you buy a ticket through Mela: who you are buying from, what you pay, and when you can get a refund.',
  summary:
    'These are the terms you agree to when you buy a ticket through Mela. They are written to be read, so please do.',
  sections: SECTIONS,
};

const contentIn = (locale: string) => (languageOf(locale) === 'ne' ? TERMS_NE : ENGLISH);

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const { title, description } = contentIn(locale);

  return { title, description, ...pageAddresses('/terms', locale) };
}

export default async function TermsPage() {
  const { title, summary, sections } = contentIn(await getLocale());

  return (
    <LegalDocument path="/terms" sections={sections} summary={summary} title={title}>
      {LEGAL.entityDetails && (
        <Paragraph size="sm" className="text-muted">
          {LEGAL.entityDetails}
        </Paragraph>
      )}
    </LegalDocument>
  );
}
