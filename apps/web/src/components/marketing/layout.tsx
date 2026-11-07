import { ArrowRight } from '@gravity-ui/icons';
import { buttonVariants, Heading, Paragraph } from '@heroui/react';
import type { Route } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { toScriptJson } from '../../lib/event-structured-data';
import { dashboardUrl } from '../../lib/site';
import { TicketField } from '../ticket-field';

export type ContainerProps = {
  children: ReactNode;
  className?: string;
};

/** The marketing pages' column. Wider than the event pages, because they lay things side by side. */
export function Container({ children, className = '' }: ContainerProps) {
  return <div className={`mx-auto w-full max-w-site px-4 sm:px-8 ${className}`}>{children}</div>;
}

export type EyebrowProps = { children: ReactNode; index?: string };

/** A small label above a heading, numbered where a page reads as a sequence. */
export function Eyebrow({ children, index }: EyebrowProps) {
  return (
    <Paragraph
      size="xs"
      className="flex items-center gap-2 font-semibold tracking-[0.14em] text-muted uppercase"
    >
      {index && <span className="font-mono text-accent tabular-nums">{index}</span>}
      {children}
    </Paragraph>
  );
}

export type SectionHeadingProps = {
  eyebrow: string;
  index?: string;
  title: ReactNode;
  children?: ReactNode;
  id?: string;
};

/**
 * Every heading on every marketing page, which is why `reveal` lives here: one class, and each
 * section arrives as it is scrolled to, on the browser's own scroll timeline. No observer, no
 * state and nothing to hydrate, and a browser without scroll timelines simply shows the page.
 */
export function SectionHeading({ eyebrow, index, title, children, id }: SectionHeadingProps) {
  return (
    <header className="reveal flex max-w-2xl flex-col gap-4">
      <Eyebrow index={index}>{eyebrow}</Eyebrow>
      <Heading
        level={2}
        className="text-3xl leading-[1.05] text-balance hyphens-auto sm:text-4xl"
        id={id}
      >
        {title}
      </Heading>
      {children && <Paragraph className="text-lg text-pretty text-muted">{children}</Paragraph>}
    </header>
  );
}

export type StartLinkProps = { children?: ReactNode };

/**
 * Sign-up lives on the dashboard, so this is a plain link, not a client-side route.
 *
 * It carries the same field of stubs as the Pay button (decision 345): a floor receding into the
 * dark with tickets lying on it, which lift when a pointer crosses them. There is no pending
 * state here — pressing it is a full page load — so the field only ever rests and answers the
 * pointer, and the arrow still leans where the link goes.
 */
export function StartLink({ children = 'Start selling, free' }: StartLinkProps) {
  return (
    <a
      className={buttonVariants({
        size: 'lg',
        className: 'press ticket-floor min-w-72',
      })}
      href={dashboardUrl()}
    >
      <TicketField state="ready" />
      <span className="relative flex items-center gap-2">
        {children}
        <span className="lean">
          <ArrowRight aria-hidden />
        </span>
      </span>
    </a>
  );
}

export type SecondaryLinkProps = { href: Route; children: ReactNode };

export function SecondaryLink({ href, children }: SecondaryLinkProps) {
  return (
    <Link className={buttonVariants({ size: 'lg', variant: 'tertiary' })} href={href}>
      {children}
    </Link>
  );
}

export type ClosingCallProps = { title: ReactNode; children: ReactNode };

/** Ends every marketing page, so the next step is always one click away. */
export function ClosingCall({ title, children }: ClosingCallProps) {
  return (
    <section aria-labelledby="closing-title" className="border-t border-separator">
      <Container className="reveal flex flex-col items-start gap-6 py-20 sm:py-28">
        <Heading
          level={2}
          className="max-w-3xl text-4xl leading-[1.02] text-balance sm:text-6xl"
          id="closing-title"
        >
          {title}
        </Heading>
        <Paragraph className="max-w-xl text-lg text-pretty text-muted">{children}</Paragraph>
        <div className="flex flex-wrap gap-3">
          <StartLink />
          <SecondaryLink href="/pricing">See pricing</SecondaryLink>
        </div>
      </Container>
    </section>
  );
}

export type FaqProps = { items: readonly { question: string; answer: string }[] };

/** Native `<details>`, so answers work with no JavaScript and are found by the browser's search. */
export function Faq({ items }: FaqProps) {
  return (
    <div className="divide-y divide-separator border-y border-separator">
      {items.map(({ question, answer }) => (
        <details key={question} className="group py-1">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-6 rounded-md py-4 text-lg font-medium outline-none focus-visible:ring-2 focus-visible:ring-focus [&::-webkit-details-marker]:hidden">
            {question}
            <span
              aria-hidden
              className="grid size-7 shrink-0 place-items-center rounded-full border border-separator text-muted transition-transform duration-(--duration-base) ease-move group-open:rotate-45 motion-reduce:transition-none"
            >
              +
            </span>
          </summary>
          <Paragraph className="max-w-3xl pb-5 text-pretty text-muted">{answer}</Paragraph>
        </details>
      ))}
    </div>
  );
}

export type FaqStructuredDataProps = {
  items: readonly { question: string; answer: string }[];
};

/** For search engines, from the same list the page shows, so they can't disagree. */
export function FaqStructuredData({ items }: FaqStructuredDataProps) {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map(({ question, answer }) => ({
      '@type': 'Question',
      name: question,
      acceptedAnswer: { '@type': 'Answer', text: answer },
    })),
  };

  return (
    <script
      dangerouslySetInnerHTML={{ __html: toScriptJson(data) }}
      id="faq-ld"
      type="application/ld+json"
    />
  );
}
