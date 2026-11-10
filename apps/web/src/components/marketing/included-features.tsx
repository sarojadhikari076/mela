import {
  ArrowDownToLine,
  ArrowUturnCcwLeft,
  Calendar,
  Envelope,
  Layers,
  ListCheck,
  Lock,
  Persons,
  Receipt,
  ShieldCheck,
  Tag,
  Ticket,
} from '@gravity-ui/icons';
import { Heading, Paragraph } from '@heroui/react';
import type { ComponentType, SVGProps } from 'react';

import { Container, SectionHeading } from './layout';

type Icon = ComponentType<SVGProps<SVGSVGElement>>;

const INCLUDED: readonly { icon: Icon; title: string; text: string }[] = [
  {
    icon: Tag,
    title: 'Promo codes',
    text: 'Single codes or 2,000 at a time, with limits per buyer.',
  },
  {
    icon: Layers,
    title: 'Add-ons and options',
    text: 'Parking, camping and T-shirt sizes, each with its own stock.',
  },
  {
    icon: Ticket,
    title: 'Releases',
    text: 'Early bird sells out, and the next price goes on sale by itself.',
  },
  {
    icon: ArrowUturnCcwLeft,
    title: 'Refunds',
    text: 'Part, whole or by amount. A cancelled event refunds everyone in one go.',
  },
  {
    icon: Envelope,
    title: 'Tickets by email',
    text: 'QR codes in the email, a PDF, and a ticket for each named guest.',
  },
  {
    icon: Persons,
    title: 'Team roles',
    text: 'Owners, admins, event managers, finance and door staff, each seeing what they need.',
  },
  {
    icon: ListCheck,
    title: 'Audit log',
    text: 'Who refunded, who published, who changed a role, in plain sentences.',
  },
  {
    icon: Calendar,
    title: 'Scheduled on-sales',
    text: 'Pick the minute tickets go live, and it publishes itself.',
  },
  {
    icon: ArrowDownToLine,
    title: 'Exports',
    text: 'Orders and attendees as spreadsheets, whenever you like.',
  },
  {
    icon: Receipt,
    title: 'Paid by Stripe',
    text: 'Money lands in your own Stripe account, not ours.',
  },
  {
    icon: Lock,
    title: 'Private by default',
    text: 'Health and access answers stay hidden from finance and door staff, and out of exports.',
  },
  {
    icon: ShieldCheck,
    title: 'No feature gates',
    text: 'Every feature on every event. The fee is the only price.',
  },
];

export function IncludedFeatures() {
  return (
    <section aria-labelledby="included-title" className="border-t border-separator">
      <Container className="flex flex-col gap-12 py-16 sm:py-24">
        <SectionHeading
          eyebrow="Everything included"
          id="included-title"
          title="No add-on fees, no plans to upgrade"
        >
          Every event gets every feature. Here&apos;s some of what comes with your first one.
        </SectionHeading>
        <ul className="grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
          {INCLUDED.map(({ icon: ItemIcon, title, text }) => (
            <li key={title} className="reveal flex gap-4">
              <ItemIcon aria-hidden className="mt-1 size-5 shrink-0 text-accent" />
              <div className="flex flex-col gap-1">
                <Heading level={3} className="font-semibold">
                  {title}
                </Heading>
                <Paragraph size="sm" className="text-pretty text-muted">
                  {text}
                </Paragraph>
              </div>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
