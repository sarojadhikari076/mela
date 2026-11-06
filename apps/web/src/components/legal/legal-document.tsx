import type { Route } from 'next';
import NextLink from 'next/link';
import type { ReactNode } from 'react';

import { LEGAL_UPDATED } from '../../lib/legal';
import { Container } from '../marketing/layout';

export type LegalBlock =
  | { readonly kind: 'text'; readonly node: ReactNode }
  | { readonly kind: 'list'; readonly items: readonly ReactNode[] };

/** A paragraph. Written as a function so the pages below hold words and nothing else. */
export function text(node: ReactNode): LegalBlock {
  return { kind: 'text', node };
}

/** A bulleted list, for the clauses that are really a set of cases. */
export function bullets(items: readonly ReactNode[]): LegalBlock {
  return { kind: 'list', items };
}

export type LegalSection = {
  readonly heading: string;
  readonly clauses: readonly LegalBlock[];
};

export type LegalLinkProps = { href: Route; children: ReactNode };

/** An inline link in prose, styled as the event pages style theirs. */
export function LegalLink({ href, children }: LegalLinkProps) {
  return (
    <NextLink className="underline underline-offset-4 hover:no-underline" href={href}>
      {children}
    </NextLink>
  );
}

export type LegalDocumentProps = {
  title: string;
  summary: string;
  sections: readonly LegalSection[];
  children?: ReactNode;
};

/**
 * Every legal page renders from this, so the plain prose tags live in one file and the pages
 * themselves hold nothing but their words. Sections are numbered, so a clause can be quoted.
 *
 * This is the one file doc 18's native-JSX rule is off for, which decision 303 anticipated. It is
 * not a bypass of `Paragraph` and `Heading`: a legal document has its own type scale — a numbered
 * `h2` whose number is a monospace span, clause paragraphs set in muted text, and tight bulleted
 * lists — and every tag here is part of it. HeroUI's `Prose` was the other candidate and would
 * fight it, since it sets `p` to `leading-7` and `ul` to `my-4 ps-6`, undoing the rhythm these
 * pages were written to.
 */
/* eslint-disable no-restricted-syntax -- the prose tags are this component's whole job; see above */
export function LegalDocument({ title, summary, sections, children }: LegalDocumentProps) {
  return (
    <Container className="flex max-w-3xl flex-col gap-10 py-16 sm:py-24">
      <header className="flex flex-col gap-4">
        <h1 className="text-4xl leading-[1.05] text-balance sm:text-5xl">{title}</h1>
        <p className="text-lg text-pretty text-muted">{summary}</p>
        <p className="text-sm text-muted">Last updated {LEGAL_UPDATED}.</p>
      </header>
      {children}
      <div className="flex flex-col gap-10">
        {sections.map(({ heading, clauses }, index) => (
          <section key={heading} className="flex flex-col gap-3">
            <h2 className="flex gap-3 text-xl sm:text-2xl">
              <span aria-hidden className="font-mono text-accent tabular-nums">
                {index + 1}
              </span>
              {heading}
            </h2>
            {clauses.map((clause, clauseIndex) =>
              clause.kind === 'list' ? (
                <ul
                  key={clauseIndex}
                  className="flex list-disc flex-col gap-2 pl-5 text-pretty text-muted"
                >
                  {clause.items.map((item, itemIndex) => (
                    <li key={itemIndex}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p key={clauseIndex} className="text-pretty text-muted">
                  {clause.node}
                </p>
              ),
            )}
          </section>
        ))}
      </div>
    </Container>
  );
}
