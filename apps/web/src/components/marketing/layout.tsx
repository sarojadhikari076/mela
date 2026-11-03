import { ArrowRight } from '@gravity-ui/icons';
import { buttonVariants } from '@heroui/react';
import type { Route } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { toScriptJson } from '../../lib/event-structured-data';
import { dashboardUrl } from '../../lib/site';

/** The marketing pages' column. Wider than the event pages, because they lay things side by side. */
export function Container({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={`mx-auto w-full max-w-5xl px-4 sm:px-8 ${className}`}>{children}</div>;
}

/** A small label above a heading, numbered where a page reads as a sequence. */
export function Eyebrow({ children, index }: { children: ReactNode; index?: string }) {
  return (
    <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-muted uppercase">
      {index && <span className="font-mono text-accent tabular-nums">{index}</span>}
      {children}
    </p>
  );
}

export function SectionHeading({
  eyebrow,
  index,
  title,
  children,
  id,
}: {
  eyebrow: string;
  index?: string;
  title: ReactNode;
  children?: ReactNode;
  id?: string;
}) {
  return (
    <header className="flex max-w-2xl flex-col gap-4">
      <Eyebrow index={index}>{eyebrow}</Eyebrow>
      <h2 className="text-3xl leading-[1.05] text-balance hyphens-auto sm:text-4xl" id={id}>
        {title}
      </h2>
      {children && <p className="text-lg text-pretty text-muted">{children}</p>}
    </header>
  );
}

/** Sign-up lives on the dashboard, so this is a plain link, not a client-side route. */
export function StartLink({ children = 'Start selling, free' }: { children?: ReactNode }) {
  return (
    <a className={buttonVariants({ size: 'lg' })} href={dashboardUrl()}>
      {children}
      <ArrowRight aria-hidden />
    </a>
  );
}

export function SecondaryLink({ href, children }: { href: Route; children: ReactNode }) {
  return (
    <Link className={buttonVariants({ size: 'lg', variant: 'tertiary' })} href={href}>
      {children}
    </Link>
  );
}

/** Ends every marketing page, so the next step is always one click away. */
export function ClosingCall({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby="closing-title" className="border-t border-separator">
      <Container className="flex flex-col items-start gap-6 py-20 sm:py-28">
        <h2
          className="max-w-3xl text-4xl leading-[1.02] text-balance sm:text-6xl"
          id="closing-title"
        >
          {title}
        </h2>
        <p className="max-w-xl text-lg text-pretty text-muted">{children}</p>
        <div className="flex flex-wrap gap-3">
          <StartLink />
          <SecondaryLink href="/pricing">See pricing</SecondaryLink>
        </div>
      </Container>
    </section>
  );
}

/** Native `<details>`, so answers work with no JavaScript and are found by the browser's search. */
export function Faq({ items }: { items: readonly { question: string; answer: string }[] }) {
  return (
    <div className="divide-y divide-separator border-y border-separator">
      {items.map(({ question, answer }) => (
        <details key={question} className="group py-1">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-6 rounded-md py-4 text-lg font-medium outline-none focus-visible:ring-2 focus-visible:ring-focus [&::-webkit-details-marker]:hidden">
            {question}
            <span
              aria-hidden
              className="grid size-7 shrink-0 place-items-center rounded-full border border-separator text-muted transition-transform duration-200 group-open:rotate-45 motion-reduce:transition-none"
            >
              +
            </span>
          </summary>
          <p className="max-w-3xl pb-5 text-pretty text-muted">{answer}</p>
        </details>
      ))}
    </div>
  );
}

/** For search engines, from the same list the page shows, so they can't disagree. */
export function FaqStructuredData({
  items,
}: {
  items: readonly { question: string; answer: string }[];
}) {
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
    <script dangerouslySetInnerHTML={{ __html: toScriptJson(data) }} type="application/ld+json" />
  );
}
