import { Paragraph } from '@heroui/react';
import { languageOf, DEFAULT_CURRENCY } from '@mela/contracts';
import { quoteTicket, STANDARD_FEE_SCHEDULE } from '@mela/pricing';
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
import { ORGANISER_TERMS_NE } from '../../../../components/legal/organiser-terms-ne';
import { money } from '../../../../components/marketing/money';
import { LEGAL } from '../../../../lib/legal';
import { pageAddresses } from '../../../../lib/page-alternates';

const { percentBp, fixedMinor, capMinor } = STANDARD_FEE_SCHEDULE;
/** Taken from the code that charges it, so the terms can't quote a fee we don't take. */
/** The terms quote the UK's Standard plan, in pounds. */
const gbp = (amountMinor: number) => money(amountMinor, DEFAULT_CURRENCY);
const FEE = `${String(percentBp / 100)}% + ${String(fixedMinor)}p per paid ticket, capped at ${gbp(capMinor)}`;
const EXAMPLE = gbp(
  quoteTicket(2_000, 'PASS_ON', STANDARD_FEE_SCHEDULE).buyerPaysMinor -
    quoteTicket(2_000, 'PASS_ON', STANDARD_FEE_SCHEDULE).organiserReceivesMinor,
);

const SECTIONS: readonly LegalSection[] = [
  {
    heading: 'This agreement',
    clauses: [
      text(
        `These terms are the agreement between you and ${LEGAL.entityName} for selling tickets through Mela. They apply from the moment you create an organisation, and they are accepted by using the service.`,
      ),
      text(
        <>
          They are written for a business selling tickets. If you are buying a ticket, the{' '}
          <LegalLink href="/terms">ticket terms</LegalLink> apply to you instead.
        </>,
      ),
    ],
  },
  {
    heading: 'You are the seller',
    clauses: [
      text(
        'You sell the tickets. The contract for each ticket is between you and the buyer, and you are the one responsible for the event, for what is advertised, for what happens on the day, and for honouring the refund policy you set.',
      ),
      text(
        'We act as your agent for taking payment, issuing tickets and emailing them, and we provide the tools you use to run it. We are not a party to your contract with a buyer, and we are not an event organiser or a reseller.',
      ),
      text(
        'You must keep to the law that applies to you, including consumer law, licensing, safety, and advertising. If a buyer has a statutory right against you, having bought through us does not change it.',
      ),
    ],
  },
  {
    heading: 'Your account and your team',
    clauses: [
      text(
        'Keep the details on your account accurate, and keep your sign-in to yourself. You are responsible for everything the people you invite do in your organisation, and for taking their access away when they should no longer have it.',
      ),
      text(
        'Owners, administrators and finance roles must set up two-step verification. This is not optional: those roles can move money.',
      ),
    ],
  },
  {
    heading: 'Payments and Stripe',
    clauses: [
      text(
        'Money from your ticket sales is taken on your Stripe account, not ours. To sell a paid ticket you have to connect a Stripe account and accept Stripe’s own Connected Account Agreement, and Stripe decides whether to accept you.',
      ),
      text(
        'Payouts are between you and Stripe, on Stripe’s schedule. We never hold your money, which is deliberate: if Mela disappeared tomorrow, your takings would still be yours and still be with Stripe.',
      ),
      text(
        'Refunds are made from your balance. You need enough in it, or the refund fails and has to be retried.',
      ),
      text(
        'Chargebacks and disputes are yours. Stripe may take the disputed amount and its fee from your balance, and we will show you what happened.',
      ),
    ],
  },
  {
    heading: 'What we charge',
    clauses: [
      text(
        `Our fee is ${FEE}. A £20 ticket costs ${EXAMPLE}. Free tickets are free, with no limit on how many. There is no monthly charge and no contract length.`,
      ),
      text(
        'You choose, per event, whether to pass our fee on to the buyer or absorb it into your price. Either way the buyer sees one all-in price before they pay.',
      ),
      text(
        'We take our fee at the point of sale, as an application fee on the payment. Stripe’s own processing fees are separate and are charged to you by Stripe.',
      ),
      text(
        'Our fee is not returned on a refund you choose to make. Where you cancel an event and refund everyone, we return our fee too.',
      ),
      text(
        'We will give you at least 30 days’ notice by email before changing our fees. Events already on sale keep the fee they were sold under.',
      ),
    ],
  },
  {
    heading: 'Tax',
    clauses: [
      text(
        'Your tax is yours. If you are registered for VAT, set your rate in Settings and we will record the VAT inside each order for your records. We do not file anything for you, and we do not give tax advice.',
      ),
      text('Our own fee may carry VAT, and your invoice from us will show it.'),
    ],
  },
  {
    heading: 'What you may not sell',
    clauses: [
      text('You may not use Mela for anything illegal, or for:'),
      bullets([
        'an event you have no right to sell tickets for',
        'anything that promotes hatred, violence or discrimination',
        'gambling, weapons, drugs, or age-restricted goods dressed up as tickets',
        'raising money under a false description, or an event you do not intend to run',
        'collecting information from attendees that you have no lawful basis to collect',
      ]),
      text(
        'We can take an event down, or suspend an organisation, where we reasonably believe this clause has been broken, or where we are required to. We will tell you the reason. Where it is safe and lawful to, we will ask first.',
      ),
    ],
  },
  {
    heading: 'Attendee information',
    clauses: [
      text(
        'For the people who buy tickets to your events, you are the data controller and we are your processor. You decide what is collected and why; we hold it and act on your instructions.',
      ),
      text(
        'As your processor we will: only process attendee information to provide the service or as you instruct; keep it secure; keep our staff and our sub-processors bound to the same; help you answer a request from an attendee or the ICO; tell you without undue delay if there is a breach; and delete or return it when this agreement ends.',
      ),
      text(
        <>
          Our sub-processors are listed in the <LegalLink href="/privacy">privacy notice</LegalLink>
          . We will tell you before adding one, and you can object.
        </>,
      ),
      text(
        'If you collect answers about health, access needs or diet, you are responsible for having a lawful basis and for telling attendees. We restrict who can read them, leave them out of tickets and emails, and delete them 30 days after the event.',
      ),
    ],
  },
  {
    heading: 'The service itself',
    clauses: [
      text(
        'We will provide the service with reasonable care and skill, and we will keep it available as far as we reasonably can. We do not promise a particular uptime figure at this stage, and we would rather say so than promise one we have not yet measured.',
      ),
      text(
        'We will give you notice of planned maintenance where we expect it to interrupt selling, and we avoid deploying during an on-sale we know about.',
      ),
      text(
        'We may change the service, and we will not remove something you depend on without telling you first.',
      ),
    ],
  },
  {
    heading: 'Liability',
    clauses: [
      text(
        'Neither of us limits liability for death or personal injury caused by negligence, for fraud, or for anything else that cannot be limited by law.',
      ),
      text(
        'Otherwise, our total liability to you in any 12-month period is limited to the fees we charged you in that period. We are not liable for lost profit, lost sales, or losses that were not reasonably foreseeable.',
      ),
      text(
        'You are liable to us for claims that come from your event, from what you advertised, or from your breach of these terms.',
      ),
    ],
  },
  {
    heading: 'Ending it',
    clauses: [
      text(
        'You can stop using Mela at any time. If you have sold tickets to an event that has not happened yet, you have to see it through or refund the buyers: ending this agreement does not end your contracts with them.',
      ),
      text(
        'We can end this agreement with 30 days’ notice, or immediately if you break the clause on what you may not sell, or if we are required to.',
      ),
      text(
        'After it ends you keep access to your records for 30 days so you can export them, and we then delete what we are not required to keep.',
      ),
    ],
  },
  {
    heading: 'Changes, and the law that applies',
    clauses: [
      text(
        'We may change these terms with reasonable notice by email. The version that applies to an event is the one published when you put it on sale.',
      ),
      text(
        'This agreement is governed by the law of England and Wales, and the courts of England and Wales have exclusive jurisdiction.',
      ),
    ],
  },
];

const ENGLISH: LegalContent = {
  title: 'Organiser terms',
  description:
    'The agreement between Mela and an organiser selling tickets through it: what we each do, what we charge, and how it ends.',
  summary:
    'The agreement between Mela and an organiser selling tickets through it. You are the seller; we are the ticketing.',
  sections: SECTIONS,
};

const contentIn = (locale: string) => (languageOf(locale) === 'ne' ? ORGANISER_TERMS_NE : ENGLISH);

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const { title, description } = contentIn(locale);

  return { title, description, ...pageAddresses('/organiser-terms', locale) };
}

export default async function OrganiserTermsPage() {
  const { title, summary, sections } = contentIn(await getLocale());

  return (
    <LegalDocument path="/organiser-terms" sections={sections} summary={summary} title={title}>
      {LEGAL.entityDetails && (
        <Paragraph size="sm" className="text-muted">
          {LEGAL.entityDetails}
        </Paragraph>
      )}
    </LegalDocument>
  );
}
