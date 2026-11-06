import { Heading, Paragraph } from '@heroui/react';
import type { Metadata } from 'next';

import {
  ClosingCall,
  Container,
  Eyebrow,
  Faq,
  FaqStructuredData,
  SecondaryLink,
  SectionHeading,
  StartLink,
} from '../../../components/marketing/layout';
import { DoorVisual } from '../../../components/marketing/product-visuals';

export const metadata: Metadata = {
  title: 'Door app: check-in that works with no signal | TicketPulse',
  description:
    'Scan tickets on any phone, with or without signal. Gates, door staff, live arrivals and conflicts flagged when signal returns. Included with every event.',
  alternates: { canonical: '/organisers/check-in' },
  openGraph: { url: '/organisers/check-in' },
};

const STEPS = [
  {
    title: 'Install it from the browser',
    text: 'Door staff open the door app on their own phone and add it to the home screen. Nothing to download from a store.',
  },
  {
    title: 'It packs the guest list',
    text: 'Before doors, each phone downloads names, door codes and admissions so far, sealed on the device. No emails, phone numbers or money.',
  },
  {
    title: 'Scan, with or without signal',
    text: 'Every ticket’s signature is checked on the phone. Online, the server decides in an instant. Offline, the phone decides and remembers.',
  },
  {
    title: 'It catches up by itself',
    text: 'When signal returns, scans sync. A ticket let in at two doors is flagged, with where it was first used.',
  },
];

const DETAILS = [
  [
    'Full-screen answers',
    'Green to let them in, amber when a ticket’s been used, with when, where and by whom.',
  ],
  [
    'Gates',
    'Limit a gate to some tickets. Show a Weekend Pass at the VIP entrance and it says where to send them.',
  ],
  [
    'Door staff',
    'Give each person only the events and gates they work. They never see sales or contact details.',
  ],
  [
    'Search',
    'Find a guest by name, order or door code when a phone has died, then let them in by hand.',
  ],
  ['Undo', 'Let someone in by mistake? Undo it, and the ticket works again.'],
  ['Live arrivals', 'Your dashboard counts arrivals by gate as they happen.'],
] as const;

const FAQ = [
  {
    question: 'How long does it work without signal?',
    answer:
      'Twelve hours from the last time the phone reached us. After that it asks for signal before scanning again, so a lost phone can’t keep letting people in.',
  },
  {
    question: 'Can someone get in twice while the phones are offline?',
    answer:
      'Each phone knows what it has scanned, so the same ticket at the same door is refused. A ticket shown at two offline doors gets in at both, and is flagged on both as soon as either syncs.',
  },
  {
    question: 'What happens if a phone is lost?',
    answer:
      'The guest list is encrypted on the phone with a key that can’t be copied off it. Signing out removes everything, and a removed staff member’s phone drops the event within 15 seconds of getting signal.',
  },
  {
    question: 'Does it cost extra?',
    answer: 'No. The door app comes with every event, free ones included.',
  },
] as const;

export default function CheckInPage() {
  return (
    <main className="flex flex-1 flex-col">
      <FaqStructuredData items={FAQ} />
      <section className="border-b border-separator">
        <Container className="grid items-center gap-14 py-16 sm:py-24 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <div className="flex flex-col items-start gap-7">
            <Eyebrow>The door app</Eyebrow>
            <Heading level={1} className="text-5xl leading-[0.95] text-balance sm:text-7xl">
              The door doesn&apos;t need signal
            </Heading>
            <Paragraph className="max-w-xl text-xl text-pretty text-muted">
              Festival fields, basements and packed streets all lose signal. The TicketPulse door
              app keeps scanning, keeps the queue moving, and sorts it out when the bars come back.
            </Paragraph>
            <div className="flex flex-wrap gap-3">
              <StartLink />
              <SecondaryLink href="/organisers">Everything TicketPulse does</SecondaryLink>
            </div>
          </div>
          <DoorVisual />
        </Container>
      </section>

      <section aria-labelledby="steps-title" className="border-b border-separator">
        <Container className="flex flex-col gap-12 py-16 sm:py-24">
          <SectionHeading
            eyebrow="How it works"
            id="steps-title"
            title="Four steps, no training day"
          />
          <ol className="grid gap-px overflow-hidden rounded-xl border border-separator bg-separator sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(({ title, text }, index) => (
              <li key={title} className="flex flex-col gap-3 bg-background p-6">
                <span className="font-mono text-sm text-accent tabular-nums">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <Heading level={3} className="text-lg font-semibold">
                  {title}
                </Heading>
                <Paragraph size="sm" className="text-pretty text-muted">
                  {text}
                </Paragraph>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      <section aria-labelledby="details-title" className="border-b border-separator">
        <Container className="grid gap-10 py-16 sm:py-24 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
          <SectionHeading eyebrow="At the gate" id="details-title" title="Made for a queue" />
          <dl className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
            {DETAILS.map(([term, text]) => (
              <div key={term} className="flex flex-col gap-1 border-t border-separator pt-4">
                <dt className="font-semibold">{term}</dt>
                <dd className="text-sm text-pretty text-muted">{text}</dd>
              </div>
            ))}
          </dl>
        </Container>
      </section>

      <section aria-labelledby="faq-title">
        <Container className="grid gap-10 py-16 sm:py-24 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
          <SectionHeading eyebrow="Questions" id="faq-title" title="Before your first door" />
          <Faq items={FAQ} />
        </Container>
      </section>

      <ClosingCall title="Doors open. Phones ready.">
        Every event comes with the door app. Set up gates and staff from your dashboard in a few
        minutes.
      </ClosingCall>
    </main>
  );
}
